# 🛍️ ShopWise — Real-Time E-Commerce Platform

A full-stack e-commerce application built with **Node.js**, **Express**, **SQLite**, and **Socket.io** for real-time updates.

---

## ✨ Features

| Feature | Details |
|---|---|
| 🔐 Auth | JWT-based login/register with role-based access |
| 🏪 Store | Product catalog with search & category filtering |
| 🛒 Cart | Persistent cart with localStorage |
| 💳 Checkout | Address form + order placement |
| 📦 Orders | Real-time order status tracking |
| 👑 Admin Dashboard | Revenue stats, order breakdown charts |
| 📋 Product Management | Full CRUD — add, edit, delete products |
| 🗂️ Order Management | View all orders, update status |
| ⚡ Real-Time | Socket.io pushes live updates to all clients |
| 🗄️ Database | SQLite (file-based, zero config) |

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18+ ([nodejs.org](https://nodejs.org))

### 1. Install Dependencies
```bash
cd shopwise-ecommerce
npm install
```

### 2. Configure Environment (optional)
```bash
cp .env.example .env
# Edit .env to change PORT or JWT_SECRET
```

### 3. Start the Server
```bash
npm start
```

### 4. Open in Browser
```
http://localhost:3000
```

---

## 🔑 Demo Credentials

| Role  | Email               | Password   |
|-------|---------------------|------------|
| Admin | admin@store.com     | admin123   |
| User  | user@store.com      | user123    |

---

## 📁 Project Structure

```
shopwise-ecommerce/
├── server.js          ← Express server + all API routes + Socket.io
├── db.js              ← SQLite setup, schema, seed data
├── shopwise.db        ← Auto-created SQLite database
├── package.json
├── .env.example
└── public/
    ├── index.html     ← SPA shell
    ├── style.css      ← Complete stylesheet
    └── app.js         ← Full frontend SPA (vanilla JS)
```

---

## 🌐 API Endpoints

### Auth
| Method | Endpoint              | Access | Description       |
|--------|-----------------------|--------|-------------------|
| POST   | `/api/auth/register`  | Public | Create account    |
| POST   | `/api/auth/login`     | Public | Login             |
| GET    | `/api/auth/me`        | User   | Get profile       |

### Products
| Method | Endpoint                | Access | Description       |
|--------|-------------------------|--------|-------------------|
| GET    | `/api/products`         | Public | List / search     |
| GET    | `/api/products/:id`     | Public | Get one           |
| POST   | `/api/products`         | Admin  | Create            |
| PUT    | `/api/products/:id`     | Admin  | Update            |
| DELETE | `/api/products/:id`     | Admin  | Delete            |

### Orders
| Method | Endpoint                     | Access | Description       |
|--------|------------------------------|--------|-------------------|
| POST   | `/api/orders`                | User   | Place order       |
| GET    | `/api/orders`                | User   | My orders / all   |
| PATCH  | `/api/orders/:id/status`     | Admin  | Update status     |

### Admin
| Method | Endpoint          | Access | Description    |
|--------|-------------------|--------|----------------|
| GET    | `/api/admin/stats`| Admin  | Dashboard stats|

---

## ⚡ Real-Time Events (Socket.io)

| Event             | Direction   | Payload            |
|-------------------|-------------|--------------------|
| `product:created` | Server→All  | New product object |
| `product:updated` | Server→All  | Updated product    |
| `product:deleted` | Server→All  | `{ id }`           |
| `order:new`       | Server→All  | New order object   |
| `order:updated`   | Server→All  | Updated order      |

---

## 🔧 Development

```bash
npm run dev    # Uses nodemon for auto-restart on file changes
```

---

## 🗄️ Database

SQLite database (`shopwise.db`) is auto-created on first run with seed data.
Delete `shopwise.db` to reset to defaults.

---

## 🚢 Production Tips

1. Set a strong `JWT_SECRET` in `.env`
2. Use a reverse proxy (nginx) in front of Node
3. Consider migrating to PostgreSQL for scale
4. Add HTTPS/SSL certificate

---

*Built with ❤️ using Node.js, Express, SQLite & Socket.io*
