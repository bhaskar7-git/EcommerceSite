/* ═══════════════════════════════════════════════════════
   SHOPWISE — COMPLETE FRONTEND SPA
   ═══════════════════════════════════════════════════════ */

const socket = io();

// ── State ─────────────────────────────────────────────────────────────────────
let S = {
  user: null, token: null,
  products: [], orders: [], cart: [],
  page: 'login', selProd: null,
  search: '', cat: 'All',
  cartOpen: false, prodFormOpen: false, editingProd: null,
  adminStats: null, regMode: false, modalQty: 1,
};

// ── Auth persistence ──────────────────────────────────────────────────────────
function loadAuth() {
  try {
    const d = localStorage.getItem('sw_auth');
    if (d) { const p = JSON.parse(d); S.user = p.user; S.token = p.token; return true; }
  } catch {}
  return false;
}
function saveAuth(user, token) {
  S.user = user; S.token = token;
  localStorage.setItem('sw_auth', JSON.stringify({ user, token }));
}
function clearAuth() {
  S.user = null; S.token = null;
  localStorage.removeItem('sw_auth');
  S.cart = [];
}
function loadCart() {
  if (!S.user) return;
  try { S.cart = JSON.parse(localStorage.getItem('sw_cart_' + S.user.id) || '[]'); } catch { S.cart = []; }
}
function saveCart() {
  if (S.user) localStorage.setItem('sw_cart_' + S.user.id, JSON.stringify(S.cart));
}

// ── API helper ────────────────────────────────────────────────────────────────
async function api(path, method = 'GET', body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...(S.token ? { Authorization: 'Bearer ' + S.token } : {}) },
  };
  if (body) opts.body = JSON.stringify(body);
  const res  = await fetch(path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ── Notifications ─────────────────────────────────────────────────────────────
function notify(msg, type = 'ok') {
  const old = document.getElementById('notif');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'notif';
  el.className = 'notification' + (type === 'err' ? ' error' : '');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el && el.remove(), 3200);
}

// ── Cart helpers ──────────────────────────────────────────────────────────────
function addToCart(product, qty = 1) {
  const ex = S.cart.find(i => i.product_id === product.id);
  if (ex) S.cart = S.cart.map(i => i.product_id === product.id ? { ...i, qty: i.qty + qty } : i);
  else     S.cart.push({ product_id: product.id, name: product.name, price: product.price, emoji: product.emoji, qty });
  saveCart(); render(); notify(product.name + ' added to cart!');
}
function updQty(pid, qty) {
  if (qty <= 0) S.cart = S.cart.filter(i => i.product_id !== pid);
  else           S.cart = S.cart.map(i => i.product_id === pid ? { ...i, qty } : i);
  saveCart(); render();
}
function cartTotal()  { return S.cart.reduce((s, i) => s + i.price * i.qty, 0); }
function cartCount()  { return S.cart.reduce((s, i) => s + i.qty, 0); }

// ── Format helpers ────────────────────────────────────────────────────────────
const $f    = n => '$' + Number(n).toFixed(2);
const fdate = d => new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
function statusBadge(s) {
  const map = {
    Pending:    ['⏳','s-pending'],    Processing: ['📦','s-processing'],
    Shipped:    ['🚚','s-shipped'],    Delivered:  ['✅','s-delivered'],
    Cancelled:  ['❌','s-cancelled'],
  };
  const [icon, cls] = map[s] || ['•','s-pending'];
  return `<span class="status-badge ${cls}">${icon} ${s}</span>`;
}

// ═══════════════════════════════════════════════════════
//  PAGE BUILDERS
// ═══════════════════════════════════════════════════════

// ── Login ─────────────────────────────────────────────
function buildLogin() {
  const { regMode, loginErr } = S;
  return `
  <div class="login-page">
    <div class="login-brand">
      <div>
        <div class="brand-logo"><span class="icon">🛍️</span>Shop<span>Wise</span></div>
        <p class="brand-quote">"Discover curated products from the world's best brands."</p>
        <p class="brand-sub">A full-stack real-time e-commerce platform with live order tracking, admin panel, and role-based access control.</p>
      </div>
      <dl class="brand-stats">
        <div><dt>12K+</dt><dd>Products</dd></div>
        <div><dt>85K+</dt><dd>Customers</dd></div>
        <div><dt>100%</dt><dd>Real-time</dd></div>
      </dl>
    </div>
    <div class="login-form-panel">
      <div class="login-form-box fadein">
        <h2>${regMode ? 'Join ShopWise' : 'Welcome back'}</h2>
        <p class="sub">${regMode ? 'Create your account in seconds' : 'Sign in to continue shopping'}</p>
        <div class="demo-btns">
          <button class="demo-btn" onclick="fillDemo('admin@store.com','admin123')">🔑 Admin Demo</button>
          <button class="demo-btn" onclick="fillDemo('user@store.com','user123')">👤 User Demo</button>
        </div>
        <div class="mode-toggle">
          <button class="mode-btn ${!regMode?'active':''}" onclick="setS({regMode:false,loginErr:''});render()">Sign In</button>
          <button class="mode-btn ${regMode?'active':''}"  onclick="setS({regMode:true,loginErr:''});render()">Register</button>
        </div>
        ${loginErr ? `<div class="form-err">⚠️ ${loginErr}</div>` : ''}
        ${regMode ? `<div class="form-group"><label>Full Name</label><input id="r-name" placeholder="John Doe" /></div>` : ''}
        <div class="form-group"><label>Email Address</label><input id="r-email" type="email" placeholder="you@example.com" /></div>
        <div class="form-group"><label>Password</label>
          <div class="pw-wrap">
            <input id="r-pw" type="password" placeholder="••••••••" />
            <button class="pw-toggle" onclick="togglePw()">👁</button>
          </div>
        </div>
        <button class="submit-btn" id="auth-btn" onclick="doAuth()">${regMode ? 'Create Account →' : 'Sign In →'}</button>
      </div>
    </div>
  </div>`;
}

// ── Header ────────────────────────────────────────────
function buildHeader() {
  const isAdmin = S.user.role === 'admin';
  const navItems = isAdmin
    ? [['admin-dash','📊 Dashboard'],['admin-products','📦 Products'],['admin-orders','🛒 Orders'],['store','🏪 Store']]
    : [['store','🏪 Shop'],['orders','📋 My Orders']];
  const cc = cartCount();
  return `
  <header class="header">
    <div class="header-inner">
      <button class="logo" onclick="goPage(${isAdmin?`'admin-dash'`:`'store'`})">
        <span class="logo-icon">🛍️</span>Shop<span>Wise</span>
        <span class="live-badge"><span class="live-dot"></span>LIVE</span>
      </button>
      <nav class="header-nav">
        ${navItems.map(([p,l])=>`<button class="nav-btn ${S.page===p?'active':''}" onclick="goPage('${p}')">${l}</button>`).join('')}
      </nav>
      ${!isAdmin ? `
      <div class="header-search">
        <span class="search-icon">🔍</span>
        <input value="${S.search}" oninput="doSearch(this.value)" placeholder="Search products…" />
      </div>
      <button class="cart-btn" onclick="setS({cartOpen:true});render()">
        🛒 Cart
        ${cc > 0 ? `<span class="cart-badge">${cc}</span>` : ''}
      </button>` : ''}
      <div class="user-info">
        <div class="avatar">${S.user.name[0].toUpperCase()}</div>
        <div class="user-meta">
          <p>${S.user.name}</p>
          <p>${S.user.role}</p>
        </div>
        <button class="logout-btn" onclick="doLogout()" title="Logout">🚪</button>
      </div>
    </div>
  </header>`;
}

// ── Store ─────────────────────────────────────────────
const CATS = ['All','Electronics','Accessories','Footwear','Home','Sports','Beauty'];
function buildStore() {
  const prods = S.products.filter(p =>
    (S.cat === 'All' || p.category === S.cat) &&
    (!S.search || p.name.toLowerCase().includes(S.search.toLowerCase()) || p.category.toLowerCase().includes(S.search.toLowerCase()))
  );
  return `
  <div class="page-wrap fadein">
    <div class="cat-filters">
      ${CATS.map(c=>`<button class="cat-btn ${S.cat===c?'active':''}" onclick="setS({cat:'${c}'});render()">${c}</button>`).join('')}
    </div>
    ${prods.length === 0 ? `
    <div class="empty-state"><div class="icon">🔍</div><h3>No products found</h3><p>Try a different search or category</p></div>` : `
    <div class="products-grid">
      ${prods.map(p => `
      <div class="product-card">
        <div class="product-thumb" onclick="openProd(${p.id})">${p.emoji}</div>
        <div class="product-body">
          <div class="product-cat">${p.category}</div>
          <div class="product-name" onclick="openProd(${p.id})">${p.name}</div>
          <div class="product-desc">${p.description}</div>
          <div class="product-footer">
            <span class="product-price">${$f(p.price)}</span>
            <button class="add-btn" onclick="addToCart(${JSON.stringify(p).replace(/"/g,'&quot;')})" ${p.stock===0?'disabled':''}>
              ${p.stock===0 ? 'Out of Stock' : '+ Cart'}
            </button>
          </div>
          <div class="stock-tag ${p.stock>0?'in':'out'}">${p.stock>0?'✓ '+p.stock+' in stock':'✗ Out of stock'}</div>
        </div>
      </div>`).join('')}
    </div>`}
  </div>`;
}

// ── Product Modal ─────────────────────────────────────
function buildProdModal(p) {
  const qty = S.modalQty;
  return `
  <div class="modal-overlay" onclick="closeProdModal(event)">
    <div class="modal" id="prod-modal">
      <div class="modal-content">
        <div class="modal-thumb">${p.emoji}</div>
        <div class="modal-body">
          <div class="modal-cat">${p.category} <button class="modal-close" onclick="setS({selProd:null,modalQty:1});render()">✕</button></div>
          <div class="modal-name">${p.name}</div>
          <div class="modal-desc">${p.description}</div>
          <div class="modal-price">${$f(p.price)}</div>
          <p class="stock-tag ${p.stock>0?'in':'out'}" style="margin-bottom:16px">${p.stock>0?'✓ '+p.stock+' in stock':'✗ Out of stock'}</p>
          <div class="qty-ctrl">
            <label>Quantity:</label>
            <div class="qty-box">
              <button onclick="adjQty(-1)">−</button>
              <span id="modal-qty">${qty}</span>
              <button onclick="adjQty(1)">+</button>
            </div>
          </div>
          <button class="submit-btn" onclick="addFromModal(${p.id})" ${p.stock===0?'disabled':''}>
            Add to Cart — ${$f(p.price * qty)}
          </button>
        </div>
      </div>
    </div>
  </div>`;
}

// ── Cart Drawer ───────────────────────────────────────
function buildCart() {
  const cart = S.cart; const total = cartTotal();
  return `
  <div class="cart-overlay" onclick="closeCartOverlay(event)"></div>
  <div class="cart-drawer">
    <div class="cart-head">
      <h2>🛒 Your Cart (${cart.length})</h2>
      <button class="cart-close" onclick="setS({cartOpen:false});render()">✕</button>
    </div>
    <div class="cart-items">
      ${cart.length === 0 ? `<div class="empty-state" style="padding:60px 0"><div class="icon">🛒</div><h3>Cart is empty</h3></div>` :
        cart.map(i => `
        <div class="cart-item">
          <div class="cart-item-emoji">${i.emoji}</div>
          <div class="cart-item-info"><p>${i.name}</p><p>${$f(i.price)}</p></div>
          <div class="cart-qty-ctrl">
            <button class="cart-qty-btn" onclick="updQty(${i.product_id},${i.qty-1})">−</button>
            <span class="cart-qty-val">${i.qty}</span>
            <button class="cart-qty-btn" onclick="updQty(${i.product_id},${i.qty+1})">+</button>
          </div>
          <button class="cart-remove" onclick="updQty(${i.product_id},0)">🗑</button>
        </div>`).join('')}
    </div>
    ${cart.length > 0 ? `
    <div class="cart-footer">
      <div class="cart-total"><span>Total</span><span>${$f(total)}</span></div>
      <button class="checkout-btn" onclick="goCheckout()">Proceed to Checkout →</button>
    </div>` : ''}
  </div>`;
}

// ── Checkout ──────────────────────────────────────────
function buildCheckout() {
  const total = cartTotal();
  return `
  <div class="page-wrap fadein">
    <button class="back-link" onclick="goPage('store')">← Back to Store</button>
    <h1 class="page-title">Checkout</h1>
    <div class="checkout-grid">
      <div class="card-box">
        <h3>Shipping Address</h3>
        <div class="form-group"><label>Street Address *</label><input id="co-street" placeholder="123 Main Street" /></div>
        <div class="form-grid-2">
          <div class="form-group"><label>City *</label><input id="co-city" placeholder="New York" /></div>
          <div class="form-group"><label>State *</label><input id="co-state" placeholder="NY" /></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label>ZIP Code *</label><input id="co-zip" placeholder="10001" /></div>
          <div class="form-group"><label>Country</label>
            <select id="co-country">
              <option>United States</option><option>India</option>
              <option>United Kingdom</option><option>Canada</option><option>Australia</option>
            </select>
          </div>
        </div>
        <h3 style="margin-top:22px;margin-bottom:14px">Payment</h3>
        <div class="form-group"><label>Card Number</label><input placeholder="4242 4242 4242 4242" maxlength="19" /></div>
        <div class="form-grid-2">
          <div class="form-group"><label>Expiry</label><input placeholder="MM/YY" maxlength="5" /></div>
          <div class="form-group"><label>CVV</label><input placeholder="123" maxlength="3" type="password" /></div>
        </div>
        <div class="demo-note">✅ Demo mode — no real payment is processed</div>
      </div>
      <div>
        <div class="card-box">
          <h3>Order Summary</h3>
          ${S.cart.map(i=>`
          <div class="order-summary-row">
            <span class="label">${i.emoji} ${i.name} <strong>×${i.qty}</strong></span>
            <span>${$f(i.price * i.qty)}</span>
          </div>`).join('')}
          <div class="divider"></div>
          <div class="order-summary-row"><span class="label">Subtotal</span><span>${$f(total)}</span></div>
          <div class="order-summary-row"><span class="label">Shipping</span><span style="color:var(--success)">Free</span></div>
          <div class="order-summary-row"><span class="label">Tax (8%)</span><span>${$f(total * 0.08)}</span></div>
          <div class="divider"></div>
          <div class="order-summary-row total"><span>Total</span><span>${$f(total * 1.08)}</span></div>
        </div>
        <button class="place-order-btn" onclick="placeOrder()">🔒 Place Order →</button>
      </div>
    </div>
  </div>`;
}

// ── Order Confirmed ───────────────────────────────────
function buildConfirmed(order) {
  return `
  <div class="page-wrap fadein">
    <div class="confirmed-wrap">
      <div class="confirmed-icon">✅</div>
      <h1>Order Confirmed!</h1>
      <p>Your order has been placed. You'll receive updates as it's processed.</p>
      <div class="card-box confirmed-detail">
        <div class="detail-row"><span class="k">Order ID</span><span style="font-family:monospace;font-weight:700;color:var(--gold)">${order.id}</span></div>
        <div class="detail-row"><span class="k">Date</span><span>${fdate(order.created_at || new Date())}</span></div>
        <div class="detail-row"><span class="k">Items</span><span>${order.items.reduce((s,i)=>s+i.qty,0)} item(s)</span></div>
        <div class="detail-row"><span class="k">Total (incl. tax)</span><strong>${$f(order.total * 1.08)}</strong></div>
        <div class="detail-row"><span class="k">Status</span>${statusBadge('Pending')}</div>
      </div>
      <div class="confirmed-btns">
        <button class="btn-outline" onclick="goPage('orders')">View My Orders</button>
        <button class="btn-dark" onclick="goPage('store')">Continue Shopping →</button>
      </div>
    </div>
  </div>`;
}

// ── My Orders ─────────────────────────────────────────
function buildOrders() {
  const ords = S.orders;
  return `
  <div class="page-wrap fadein">
    <h1 class="page-title">My Orders</h1>
    ${ords.length === 0 ? `
    <div class="empty-state"><div class="icon">📦</div><h3>No orders yet</h3><p>Start shopping to place your first order!</p></div>` : `
    <div class="orders-list">
      ${ords.map(o => `
      <div class="order-row">
        <div class="order-summary" onclick="toggleOrder('${o.id}')">
          <div style="flex:1">
            <div class="order-id">${o.id}</div>
            <div class="order-meta">${fdate(o.created_at)} · ${o.items.reduce((s,i)=>s+i.qty,0)} item(s)</div>
          </div>
          ${statusBadge(o.status)}
          <strong style="font-size:15px">${$f(o.total)}</strong>
          <span id="tog-${o.id}" style="color:var(--muted);font-size:13px">▼</span>
        </div>
        <div class="order-details" id="od-${o.id}">
          ${o.items.map(i=>`<div class="order-item-row"><span>${i.emoji} ${i.name} × ${i.qty}</span><span>${$f(i.price*i.qty)}</span></div>`).join('')}
          ${o.address ? `<div class="order-address">📍 ${o.address.street}, ${o.address.city}, ${o.address.state} ${o.address.zip}, ${o.address.country}</div>` : ''}
        </div>
      </div>`).join('')}
    </div>`}
  </div>`;
}

// ── Admin Dashboard ───────────────────────────────────
function buildAdminDash() {
  const st = S.adminStats || {};
  const statusList = ['Pending','Processing','Shipped','Delivered','Cancelled'];
  const statusColors = { Pending:'var(--warn)', Processing:'var(--info)', Shipped:'var(--purple)', Delivered:'var(--success)', Cancelled:'var(--error)' };
  const obs = st.ordersByStatus || [];
  const total = obs.reduce((s,r)=>s+r.count,0) || 1;
  const recent = (S.orders || []).slice(0, 6);
  const cards = [
    { label:'Total Revenue',  val:$f(st.totalRevenue||0),    sub:`${st.totalOrders||0} orders`,        icon:'💰', bg:'var(--success-l)' },
    { label:'Pending Orders', val:st.pendingOrders||0,        sub:'Awaiting action',                    icon:'⏳', bg:'var(--warn-l)' },
    { label:'Total Products', val:st.totalProducts||0,        sub:`${st.lowStock||0} low stock`,        icon:'📦', bg:'var(--info-l)' },
    { label:'Customers',      val:st.totalUsers||0,           sub:'Registered users',                   icon:'👥', bg:'var(--purple-l)' },
  ];
  return `
  <div class="page-wrap fadein">
    <h1 class="page-title">Dashboard</h1>
    <div class="stats-grid">
      ${cards.map(c=>`
      <div class="stat-card">
        <div class="stat-icon" style="background:${c.bg}">${c.icon}</div>
        <div class="stat-value">${c.val}</div>
        <div class="stat-label">${c.label}</div>
        <div class="stat-sub">${c.sub}</div>
      </div>`).join('')}
    </div>
    <div class="admin-grid">
      <div class="card-box">
        <div class="panel-title"><h3>Orders by Status</h3></div>
        ${statusList.map(s => {
          const cnt = (obs.find(r=>r.status===s)||{}).count || 0;
          const pct = Math.round(cnt/total*100);
          return `
          <div class="status-bar-wrap">
            <div class="status-bar-top">${statusBadge(s)}<span style="font-weight:600;font-size:13px">${cnt}</span></div>
            <div class="status-bar"><div class="status-bar-fill" style="width:${pct}%;background:${statusColors[s]}"></div></div>
          </div>`;
        }).join('')}
      </div>
      <div class="card-box">
        <div class="panel-title">
          <h3>Recent Orders</h3>
          <button class="view-all-btn" onclick="goPage('admin-orders')">View all →</button>
        </div>
        ${recent.length === 0 ? `<p style="color:var(--muted);font-size:14px">No orders yet</p>` :
          recent.map(o=>`
          <div class="recent-order">
            <div><div class="ro-id">${o.id}</div><div class="ro-name">${o.user_name||S.user.name}</div></div>
            <div style="text-align:right">${statusBadge(o.status)}<div class="ro-total">${$f(o.total)}</div></div>
          </div>`).join('')}
      </div>
    </div>
  </div>`;
}

// ── Admin Products ────────────────────────────────────
function buildAdminProducts() {
  return `
  <div class="page-wrap fadein">
    <div class="table-header">
      <h1 class="page-title" style="margin:0">Products</h1>
      <button class="add-btn-lg" onclick="openProdForm(null)">+ Add Product</button>
    </div>
    <div class="data-table">
      <table>
        <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead>
        <tbody>
          ${S.products.map((p,i)=>`
          <tr>
            <td><div class="product-cell"><span class="emoji">${p.emoji}</span><div><div class="pname">${p.name}</div><div class="pdesc">${(p.description||'').slice(0,48)}…</div></div></div></td>
            <td><span class="cat-pill">${p.category}</span></td>
            <td><span class="price-cell">${$f(p.price)}</span></td>
            <td><span class="stock-cell ${p.stock>=20?'stock-ok':p.stock>0?'stock-low':'stock-out'}">${p.stock}${p.stock<10&&p.stock>0?' ⚠️':''}</span></td>
            <td><div class="action-btns">
              <button class="edit-btn" onclick="openProdForm(${p.id})">✏️ Edit</button>
              <button class="del-btn"  onclick="delProduct(${p.id},'${p.name.replace(/'/g,"\\'")}')">🗑 Del</button>
            </div></td>
          </tr>`).join('')}
        </tbody>
      </table>
      ${S.products.length === 0 ? `<div class="table-empty">No products yet. Click "Add Product" to start.</div>` : ''}
    </div>
  </div>
  ${S.prodFormOpen ? buildProdForm() : ''}`;
}

function buildProdForm() {
  const p = S.editingProd;
  const isNew = !p || !p.id;
  const cats = ['Electronics','Accessories','Footwear','Home','Sports','Beauty','Other'];
  return `
  <div class="pf-modal" onclick="closeProdForm(event)">
    <div class="pf-box" id="pf-inner">
      <div class="pf-head">
        <h2>${isNew ? 'Add New Product' : 'Edit Product'}</h2>
        <button class="pf-close" onclick="setS({prodFormOpen:false,editingProd:null});render()">✕</button>
      </div>
      <div class="form-grid-2" style="align-items:start">
        <div class="form-group"><label>Emoji</label><input id="pf-emoji" value="${p?.emoji||'📦'}" style="font-size:22px;text-align:center" /></div>
        <div class="form-group"><label>Product Name *</label><input id="pf-name" value="${p?.name||''}" placeholder="Product name" /></div>
      </div>
      <div class="form-group"><label>Category</label>
        <select id="pf-cat">${cats.map(c=>`<option ${p?.category===c?'selected':''}>${c}</option>`).join('')}</select>
      </div>
      <div class="form-grid-2">
        <div class="form-group"><label>Price ($) *</label><input id="pf-price" type="number" min="0" step="0.01" value="${p?.price||''}" /></div>
        <div class="form-group"><label>Stock *</label><input id="pf-stock" type="number" min="0" value="${p?.stock||''}" /></div>
      </div>
      <div class="form-group"><label>Description</label><textarea id="pf-desc" rows="3" placeholder="Product description…">${p?.description||''}</textarea></div>
      <div class="pf-btns">
        <button class="pf-btn-cancel" onclick="setS({prodFormOpen:false,editingProd:null});render()">Cancel</button>
        <button class="pf-btn-save"   onclick="submitProdForm(${isNew},'${p?.id||''}')">
          ${isNew ? '+ Add Product' : '✓ Save Changes'}
        </button>
      </div>
    </div>
  </div>`;
}

// ── Admin Orders ──────────────────────────────────────
function buildAdminOrders() {
  const ords = [...S.orders].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  return `
  <div class="page-wrap fadein">
    <h1 class="page-title">Order Management</h1>
    <div class="data-table" style="overflow-x:auto">
      <table>
        <thead><tr><th>Order ID</th><th>Customer</th><th>Items</th><th>Total</th><th>Date</th><th>Status</th><th>Update</th></tr></thead>
        <tbody>
          ${ords.map(o=>`
          <tr>
            <td style="font-family:monospace;font-weight:700;color:var(--gold);font-size:13px">${o.id}</td>
            <td><strong style="font-size:13px">${o.user_name||'—'}</strong><div style="font-size:11px;color:var(--muted)">${o.user_email||''}</div></td>
            <td style="font-size:13px">${(o.items||[]).reduce((s,i)=>s+i.qty,0)} item(s)</td>
            <td style="font-size:14px;font-weight:700">${$f(o.total)}</td>
            <td style="font-size:12px;color:var(--muted);white-space:nowrap">${fdate(o.created_at)}</td>
            <td>${statusBadge(o.status)}</td>
            <td><select class="status-select" onchange="updateStatus('${o.id}',this.value)">
              ${['Pending','Processing','Shipped','Delivered','Cancelled'].map(s=>`<option ${o.status===s?'selected':''}>${s}</option>`).join('')}
            </select></td>
          </tr>`).join('')}
        </tbody>
      </table>
      ${ords.length === 0 ? `<div class="table-empty">📦 No orders yet</div>` : ''}
    </div>
  </div>`;
}

// ═══════════════════════════════════════════════════════
//  MAIN RENDER
// ═══════════════════════════════════════════════════════
function render() {
  const app = document.getElementById('app');
  if (!S.user) { app.innerHTML = buildLogin(); return; }

  let pageHTML = '';
  if (S.page === 'store')          pageHTML = buildStore();
  else if (S.page === 'checkout')  pageHTML = buildCheckout();
  else if (S.page === 'confirmed') pageHTML = buildConfirmed(S._confirmedOrder || {id:'—',items:[],total:0,created_at:new Date()});
  else if (S.page === 'orders')    pageHTML = buildOrders();
  else if (S.page === 'admin-dash')     pageHTML = buildAdminDash();
  else if (S.page === 'admin-products') pageHTML = buildAdminProducts();
  else if (S.page === 'admin-orders')   pageHTML = buildAdminOrders();
  else pageHTML = buildStore();

  app.innerHTML = `
    <div>
      ${buildHeader()}
      <main>${pageHTML}</main>
      ${S.cartOpen ? buildCart() : ''}
      ${S.selProd  ? buildProdModal(S.selProd) : ''}
    </div>`;
}

// ═══════════════════════════════════════════════════════
//  EVENT HANDLERS
// ═══════════════════════════════════════════════════════
function setS(updates) { Object.assign(S, updates); }
function goPage(p) { setS({ page: p, cartOpen: false, selProd: null }); loadPageData(p); render(); }

function fillDemo(e, p) {
  setS({ regMode: false, loginErr: '' });
  render();
  setTimeout(() => {
    const ei = document.getElementById('r-email');
    const pi = document.getElementById('r-pw');
    if (ei) ei.value = e;
    if (pi) pi.value = p;
  }, 50);
}

function togglePw() {
  const el = document.getElementById('r-pw');
  if (el) el.type = el.type === 'password' ? 'text' : 'password';
}

async function doAuth() {
  const btn = document.getElementById('auth-btn');
  if (btn) btn.disabled = true;
  const email = (document.getElementById('r-email')||{}).value || '';
  const pw    = (document.getElementById('r-pw')||{}).value   || '';
  try {
    if (S.regMode) {
      const name = (document.getElementById('r-name')||{}).value || '';
      if (!name || !email || !pw) { setS({ loginErr: 'All fields are required.' }); render(); return; }
      if (pw.length < 6)          { setS({ loginErr: 'Password must be at least 6 characters.' }); render(); return; }
      const { user, token } = await api('/api/auth/register', 'POST', { name, email, password: pw });
      saveAuth(user, token); loadCart(); await loadProducts(); goPage('store');
    } else {
      if (!email || !pw) { setS({ loginErr: 'Email and password are required.' }); render(); return; }
      const { user, token } = await api('/api/auth/login', 'POST', { email, password: pw });
      saveAuth(user, token); loadCart();
      await loadProducts();
      if (user.role === 'admin') { await loadAdminData(); goPage('admin-dash'); }
      else                       { goPage('store'); }
    }
  } catch (e) {
    setS({ loginErr: e.message });
    render();
  } finally {
    const b = document.getElementById('auth-btn');
    if (b) b.disabled = false;
  }
}

function doLogout() { clearAuth(); setS({ page:'login', products:[], orders:[], adminStats:null, cart:[], regMode:false, loginErr:'' }); render(); }

function doSearch(v) { setS({ search: v, page: 'store' }); render(); }

function openProd(id) {
  const p = S.products.find(x => x.id === id);
  if (p) { setS({ selProd: p, modalQty: 1 }); render(); }
}
function closeProdModal(e) { if (e.target === e.currentTarget) { setS({ selProd: null, modalQty: 1 }); render(); } }
function adjQty(d) {
  S.modalQty = Math.max(1, Math.min(S.selProd?.stock || 99, S.modalQty + d));
  const el = document.getElementById('modal-qty');
  if (el) el.textContent = S.modalQty;
  const tot = document.querySelector('.submit-btn');
  // update button text safely
  if (S.selProd && tot) tot.textContent = `Add to Cart — ${$f(S.selProd.price * S.modalQty)}`;
}
function addFromModal(pid) {
  const p = S.products.find(x => x.id === pid);
  if (p) { addToCart(p, S.modalQty); setS({ selProd: null, modalQty: 1 }); render(); }
}

function closeCartOverlay(e) { if (e.target.classList.contains('cart-overlay')) { setS({ cartOpen: false }); render(); } }
function goCheckout() { if (S.cart.length > 0) { setS({ cartOpen: false }); goPage('checkout'); } }

async function placeOrder() {
  const street  = (document.getElementById('co-street')||{}).value  || '';
  const city    = (document.getElementById('co-city')||{}).value    || '';
  const state   = (document.getElementById('co-state')||{}).value   || '';
  const zip     = (document.getElementById('co-zip')||{}).value     || '';
  const country = (document.getElementById('co-country')||{}).value || 'United States';
  if (!street || !city || !state || !zip) { notify('Please fill in all address fields.', 'err'); return; }
  try {
    const order = await api('/api/orders', 'POST', {
      items: S.cart.map(i => ({ product_id: i.product_id, name: i.name, price: i.price, emoji: i.emoji, qty: i.qty })),
      address: { street, city, state, zip, country },
    });
    S.cart = []; saveCart();
    S._confirmedOrder = order;
    await loadProducts();
    goPage('confirmed');
  } catch (e) { notify(e.message, 'err'); }
}

function toggleOrder(id) {
  const el  = document.getElementById('od-' + id);
  const tog = document.getElementById('tog-' + id);
  if (el) {
    const open = el.classList.toggle('open');
    if (tog) tog.textContent = open ? '▲' : '▼';
  }
}

async function updateStatus(orderId, status) {
  try {
    await api('/api/orders/' + orderId + '/status', 'PATCH', { status });
    await loadAdminData();
    notify('Order status updated.');
  } catch (e) { notify(e.message, 'err'); }
}

function openProdForm(id) {
  const p = id ? S.products.find(x => x.id === id) : null;
  setS({ prodFormOpen: true, editingProd: p ? { ...p } : {} });
  render();
}
function closeProdForm(e) {
  if (e.target === e.currentTarget) { setS({ prodFormOpen: false, editingProd: null }); render(); }
}

async function submitProdForm(isNew, existingId) {
  const name  = (document.getElementById('pf-name')||{}).value  || '';
  const price = (document.getElementById('pf-price')||{}).value || '';
  const stock = (document.getElementById('pf-stock')||{}).value || '';
  const cat   = (document.getElementById('pf-cat')||{}).value   || 'Other';
  const emoji = (document.getElementById('pf-emoji')||{}).value || '📦';
  const desc  = (document.getElementById('pf-desc')||{}).value  || '';
  if (!name || !price) { notify('Name and price are required.', 'err'); return; }
  try {
    if (isNew) await api('/api/products', 'POST', { name, price: parseFloat(price), stock: parseInt(stock)||0, category: cat, emoji, description: desc });
    else       await api('/api/products/' + existingId, 'PUT', { name, price: parseFloat(price), stock: parseInt(stock)||0, category: cat, emoji, description: desc });
    setS({ prodFormOpen: false, editingProd: null });
    await loadProducts();
    render();
  } catch (e) { notify(e.message, 'err'); }
}

async function delProduct(id, name) {
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
  try {
    await api('/api/products/' + id, 'DELETE');
    await loadProducts(); render();
  } catch (e) { notify(e.message, 'err'); }
}

// ═══════════════════════════════════════════════════════
//  DATA LOADERS
// ═══════════════════════════════════════════════════════
async function loadProducts() {
  try { S.products = await api('/api/products'); } catch {}
}
async function loadOrders() {
  try { S.orders = await api('/api/orders'); } catch {}
}
async function loadAdminData() {
  try {
    const [stats, orders] = await Promise.all([api('/api/admin/stats'), api('/api/orders')]);
    S.adminStats = stats; S.orders = orders;
  } catch {}
}
async function loadPageData(page) {
  if (page === 'store')          await loadProducts();
  else if (page === 'orders')    { await loadOrders(); }
  else if (page === 'admin-dash' || page === 'admin-orders') { await loadAdminData(); }
  else if (page === 'admin-products') { await loadProducts(); }
}

// ═══════════════════════════════════════════════════════
//  SOCKET.IO — REAL-TIME UPDATES
// ═══════════════════════════════════════════════════════
socket.on('product:created', p => {
  S.products = [p, ...S.products];
  if (S.page === 'store' || S.page === 'admin-products') render();
  notify(`🆕 New product: ${p.name}`);
});
socket.on('product:updated', p => {
  S.products = S.products.map(x => x.id === p.id ? p : x);
  if (S.selProd?.id === p.id) S.selProd = p;
  if (S.page === 'store' || S.page === 'admin-products') render();
});
socket.on('product:deleted', ({ id }) => {
  S.products = S.products.filter(x => x.id !== id);
  if (S.selProd?.id === id) { S.selProd = null; }
  if (S.page === 'store' || S.page === 'admin-products') render();
});
socket.on('order:new', o => {
  if (S.user?.role === 'admin') {
    S.orders = [o, ...S.orders.filter(x => x.id !== o.id)];
    loadAdminData().then(() => { if (S.page === 'admin-dash' || S.page === 'admin-orders') render(); });
    notify(`🛒 New order from ${o.user_name}`);
  }
});
socket.on('order:updated', o => {
  S.orders = S.orders.map(x => x.id === o.id ? o : x);
  if (S.page === 'orders' || S.page === 'admin-orders' || S.page === 'admin-dash') render();
  if (S.user?.role !== 'admin') notify(`📦 Order ${o.id} is now: ${o.status}`);
});

// ═══════════════════════════════════════════════════════
//  BOOTSTRAP
// ═══════════════════════════════════════════════════════
async function boot() {
  if (loadAuth()) {
    loadCart();
    await loadProducts();
    if (S.user.role === 'admin') { await loadAdminData(); S.page = 'admin-dash'; }
    else                         { S.page = 'store'; }
  }
  render();
}

boot();
