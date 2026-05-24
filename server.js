require('dotenv').config();
const express   = require('express');
const http      = require('http');
const { Server } = require('socket.io');
const jwt       = require('jsonwebtoken');
const bcrypt    = require('bcryptjs');
const cors      = require('cors');
const path      = require('path');
const { db, parseOrder } = require('./db');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, { cors: { origin: '*' } });

const JWT_SECRET = process.env.JWT_SECRET || 'shopwise-super-secret-2024';
const PORT       = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Middleware ────────────────────────────────────────────────────────────────
function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid or expired token' }); }
}

function adminOnly(req, res, next) {
  auth(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    next();
  });
}

function uid() {
  return 'ORD-' + Math.random().toString(36).slice(2, 9).toUpperCase();
}

// ════════════════════════════════════════════════════════════════════════════════
// AUTH ROUTES
// ════════════════════════════════════════════════════════════════════════════════

// Register
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: 'Name, email and password are required' });
  if (password.length < 6)
    return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) return res.status(400).json({ error: 'Email already registered' });

  const hashed = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)').run(name, email, hashed, 'user');
  const user   = { id: result.lastInsertRowid, name, email, role: 'user' };
  const token  = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ user, token });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!row || !bcrypt.compareSync(password, row.password))
    return res.status(401).json({ error: 'Invalid email or password' });

  const user  = { id: row.id, name: row.name, email: row.email, role: row.role };
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
  res.json({ user, token });
});

// Get profile
app.get('/api/auth/me', auth, (req, res) => {
  const row = db.prepare('SELECT id,name,email,role,created_at FROM users WHERE id = ?').get(req.user.id);
  res.json(row);
});

// ════════════════════════════════════════════════════════════════════════════════
// PRODUCT ROUTES
// ════════════════════════════════════════════════════════════════════════════════

// List / search products
app.get('/api/products', (req, res) => {
  const { category, search } = req.query;
  let sql = 'SELECT * FROM products';
  const params = [];
  const conds  = [];

  if (category && category !== 'All') { conds.push('category = ?'); params.push(category); }
  if (search) { conds.push('(name LIKE ? OR description LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
  if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
  sql += ' ORDER BY created_at DESC';

  res.json(db.prepare(sql).all(...params));
});

// Get single product
app.get('/api/products/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  res.json(p);
});

// Create product (admin)
app.post('/api/products', adminOnly, (req, res) => {
  const { name, description, price, stock, category, emoji } = req.body;
  if (!name || price === undefined) return res.status(400).json({ error: 'Name and price are required' });

  const result = db.prepare(
    'INSERT INTO products (name,description,price,stock,category,emoji) VALUES (?,?,?,?,?,?)'
  ).run(name, description || '', parseFloat(price), parseInt(stock) || 0, category || 'Other', emoji || '📦');

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
  io.emit('product:created', product);
  res.status(201).json(product);
});

// Update product (admin)
app.put('/api/products/:id', adminOnly, (req, res) => {
  const { name, description, price, stock, category, emoji } = req.body;
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found' });

  db.prepare(`
    UPDATE products SET name=?,description=?,price=?,stock=?,category=?,emoji=?,
    updated_at=CURRENT_TIMESTAMP WHERE id=?
  `).run(name, description, parseFloat(price), parseInt(stock), category, emoji, req.params.id);

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  io.emit('product:updated', product);
  res.json(product);
});

// Delete product (admin)
app.delete('/api/products/:id', adminOnly, (req, res) => {
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found' });
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  io.emit('product:deleted', { id: parseInt(req.params.id) });
  res.json({ success: true, message: 'Product deleted' });
});

// ════════════════════════════════════════════════════════════════════════════════
// ORDER ROUTES
// ════════════════════════════════════════════════════════════════════════════════

// Place order
app.post('/api/orders', auth, (req, res) => {
  const { items, address } = req.body;
  if (!items || items.length === 0) return res.status(400).json({ error: 'Cart is empty' });
  if (!address || !address.street) return res.status(400).json({ error: 'Shipping address required' });

  // Validate stock
  for (const item of items) {
    const p = db.prepare('SELECT stock,name FROM products WHERE id = ?').get(item.product_id);
    if (!p) return res.status(400).json({ error: `Product not found: ${item.product_id}` });
    if (p.stock < item.qty) return res.status(400).json({ error: `Insufficient stock for "${p.name}"` });
  }

  const total   = items.reduce((s, i) => s + i.price * i.qty, 0);
  const orderId = uid();

  db.prepare('INSERT INTO orders (id,user_id,items,total,status,address) VALUES (?,?,?,?,?,?)').run(
    orderId, req.user.id, JSON.stringify(items), total, 'Pending', JSON.stringify(address)
  );

  // Deduct stock
  const deductStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
  for (const item of items) deductStock.run(item.qty, item.product_id);

  const order = parseOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId));
  io.emit('order:new', { ...order, user_name: req.user.name, user_email: req.user.email });
  res.status(201).json(order);
});

// Get orders (user sees own; admin sees all)
app.get('/api/orders', auth, (req, res) => {
  let rows;
  if (req.user.role === 'admin') {
    rows = db.prepare(`
      SELECT o.*, u.name as user_name, u.email as user_email
      FROM orders o JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
    `).all();
  } else {
    rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  }
  res.json(rows.map(parseOrder));
});

// Update order status (admin)
app.patch('/api/orders/:id/status', adminOnly, (req, res) => {
  const { status } = req.body;
  const valid = ['Pending','Processing','Shipped','Delivered','Cancelled'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const exists = db.prepare('SELECT id FROM orders WHERE id = ?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Order not found' });

  db.prepare('UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(status, req.params.id);

  const order = parseOrder(db.prepare(`
    SELECT o.*, u.name as user_name, u.email as user_email
    FROM orders o JOIN users u ON o.user_id = u.id WHERE o.id = ?
  `).get(req.params.id));

  io.emit('order:updated', order);
  res.json(order);
});

// ════════════════════════════════════════════════════════════════════════════════
// ADMIN STATS
// ════════════════════════════════════════════════════════════════════════════════

app.get('/api/admin/stats', adminOnly, (req, res) => {
  const totalRevenue  = db.prepare("SELECT COALESCE(SUM(total),0) as v FROM orders WHERE status != 'Cancelled'").get().v;
  const totalOrders   = db.prepare('SELECT COUNT(*) as v FROM orders').get().v;
  const pendingOrders = db.prepare("SELECT COUNT(*) as v FROM orders WHERE status = 'Pending'").get().v;
  const totalProducts = db.prepare('SELECT COUNT(*) as v FROM products').get().v;
  const totalUsers    = db.prepare("SELECT COUNT(*) as v FROM users WHERE role = 'user'").get().v;
  const lowStock      = db.prepare('SELECT COUNT(*) as v FROM products WHERE stock < 10').get().v;
  const ordersByStatus = db.prepare(`
    SELECT status, COUNT(*) as count FROM orders GROUP BY status
  `).all();

  res.json({ totalRevenue, totalOrders, pendingOrders, totalProducts, totalUsers, lowStock, ordersByStatus });
});

// ════════════════════════════════════════════════════════════════════════════════
// SOCKET.IO
// ════════════════════════════════════════════════════════════════════════════════

io.on('connection', (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);
  socket.on('disconnect', () => console.log(`🔌 Client disconnected: ${socket.id}`));
});

// ── Catch-all → SPA ──────────────────────────────────────────────────────────
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// ── Start ─────────────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log('\n' + '═'.repeat(50));
  console.log('  🛍️  ShopWise E-Commerce Platform');
  console.log('═'.repeat(50));
  console.log(`  🌐  URL      : http://localhost:${PORT}`);
  console.log(`  👑  Admin    : admin@store.com  /  admin123`);
  console.log(`  👤  User     : user@store.com   /  user123`);
  console.log('═'.repeat(50) + '\n');
});
