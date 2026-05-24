const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new Database(path.join(__dirname, 'shopwise.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ── Create Tables ─────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    price REAL NOT NULL,
    stock INTEGER DEFAULT 0,
    category TEXT DEFAULT 'Other',
    emoji TEXT DEFAULT '📦',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    items TEXT NOT NULL,
    total REAL NOT NULL,
    status TEXT DEFAULT 'Pending',
    address TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

// ── Seed Data ─────────────────────────────────────────────────────────────────
const userCount = db.prepare('SELECT COUNT(*) as cnt FROM users').get().cnt;

if (userCount === 0) {
  const adminPw = bcrypt.hashSync('admin123', 10);
  const userPw  = bcrypt.hashSync('user123', 10);

  db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)').run('Admin','admin@store.com',adminPw,'admin');
  db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)').run('Jane Doe','user@store.com',userPw,'user');

  const ins = db.prepare('INSERT INTO products (name,description,price,stock,category,emoji) VALUES (?,?,?,?,?,?)');
  [
    ['Wireless Headphones Pro','Premium noise-cancelling headphones with 30hr battery life and studio-quality audio.',299.99,45,'Electronics','🎧'],
    ['Leather Bifold Wallet','Slim genuine leather bifold wallet with RFID blocking and 8 card slots.',79.99,120,'Accessories','👛'],
    ['Trail Running Shoes','Lightweight trail runners with responsive cushioning and multi-surface grip.',149.99,30,'Footwear','👟'],
    ['Smart Coffee Maker','Programmable 12-cup coffee maker with thermal carafe and app control.',189.99,25,'Home','☕'],
    ['Premium Yoga Mat','Eco-friendly non-slip yoga mat, 6mm thick with alignment lines and carry strap.',59.99,80,'Sports','🧘'],
    ['Minimalist Steel Watch','Swiss-inspired dress watch with sapphire crystal and 5ATM water resistance.',399.99,15,'Accessories','⌚'],
    ['Portable BT Speaker','360° surround sound, 20hr battery, IPX7 waterproof — perfect for outdoors.',129.99,60,'Electronics','🔊'],
    ['Daily Skincare Set','Complete 4-step skincare routine: cleanser, toner, serum, and moisturizer.',89.99,40,'Beauty','🧴'],
    ['Urban Backpack 30L','Durable 30L backpack with padded laptop sleeve and USB charging port.',119.99,35,'Accessories','🎒'],
    ['Digital Drawing Tablet','10-inch pressure-sensitive drawing tablet with 8192 levels and tilt support.',249.99,20,'Electronics','🖥️'],
    ['Weighted Blanket','15lb premium weighted blanket with cooling cotton cover for better sleep.',89.99,50,'Home','🛏️'],
    ['Resistance Band Set','5-level resistance bands with door anchor, handles, and ankle straps.',34.99,100,'Sports','💪'],
  ].forEach(p => ins.run(...p));

  console.log('✅ Database seeded with demo users and products');
}

// ── Helper ────────────────────────────────────────────────────────────────────
function parseOrder(o) {
  if (!o) return null;
  return {
    ...o,
    items:   typeof o.items   === 'string' ? JSON.parse(o.items)   : o.items,
    address: typeof o.address === 'string' ? JSON.parse(o.address) : o.address,
  };
}

module.exports = { db, parseOrder };
