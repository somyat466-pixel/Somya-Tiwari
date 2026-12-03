require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const app = express();
const PORT = process.env.PORT || 3000;
const DATA = path.join(__dirname, 'data');
const USERS = path.join(DATA, 'users.csv');
fs.mkdirSync(DATA, { recursive: true });
if (!fs.existsSync(USERS)) fs.writeFileSync(USERS, 'name,email,password_hash,created_at\n');
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({ secret: process.env.SESSION_SECRET || 'change-this-before-deployment', resave: false, saveUninitialized: false, cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 86400000 } }));
app.use(express.static(path.join(__dirname, 'public')));
function csv(v) { return '"' + String(v ?? '').replace(/"/g, '""') + '"'; }
function readUsers() { return fs.readFileSync(USERS, 'utf8').trim().split(/\r?\n/).slice(1).filter(Boolean).map(line => { const m = line.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g) || []; return line; }); }
function findUser(email) {
  const lines = fs.readFileSync(USERS, 'utf8').split(/\r?\n/).slice(1).filter(Boolean);
  for (const line of lines) { const match = line.match(/^"((?:[^"]|"")*)","((?:[^"]|"")*)","((?:[^"]|"")*)","((?:[^"]|"")*)"$/); if (match && match[2].replace(/""/g,'"').toLowerCase() === email.toLowerCase()) return { name: match[1].replace(/""/g,'"'), email: match[2].replace(/""/g,'"'), hash: match[3].replace(/""/g,'"') }; }
  return null;
}
app.post('/api/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !/^\S+@\S+\.\S+$/.test(email) || !password || password.length < 8) return res.status(400).json({ error: 'Enter a valid name, email and password (at least 8 characters).' });
    if (findUser(email)) return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
    const hash = await bcrypt.hash(password, 12);
    fs.appendFileSync(USERS, [name, email, hash, new Date().toISOString()].map(csv).join(',') + '\n');
    req.session.user = { name, email };
    res.json({ message: 'Account created successfully.', user: req.session.user });
  } catch { res.status(500).json({ error: 'Could not create account. Please try again.' }); }
});
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body; const user = findUser(email || '');
  if (!user || !await bcrypt.compare(password || '', user.hash)) return res.status(401).json({ error: 'Incorrect email or password.' });
  req.session.user = { name: user.name, email: user.email }; res.json({ message: 'Welcome back!', user: req.session.user });
});
app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ message: 'Logged out.' })));
app.get('/api/me', (req, res) => res.json({ user: req.session.user || null }));
app.get('/api/users-export', (req, res) => {
  if (!req.session.user || req.session.user.email !== process.env.ADMIN_EMAIL) return res.status(403).send('Admin access only.');
  res.download(USERS, 'glowup-signups.csv');
});
const razorpay = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET }) : null;
app.post('/api/payment/order', async (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Please log in before making a payment.' });
  if (!razorpay) return res.status(503).json({ error: 'Payments are not configured yet. Add Razorpay test/live keys to the deployment environment.' });
  const rupees = Math.max(1, Math.round(Number(req.body.amount) || 1));
  try { const order = await razorpay.orders.create({ amount: rupees * 100, currency: 'INR', receipt: 'glowup_' + Date.now() }); res.json({ orderId: order.id, amount: order.amount, currency: order.currency, key: process.env.RAZORPAY_KEY_ID, name: req.session.user.name, email: req.session.user.email }); }
  catch { res.status(500).json({ error: 'Unable to create payment order.' }); }
});
app.post('/api/payment/verify', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay || !req.session.user) return res.status(400).json({ error: 'Payment verification unavailable.' });
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(razorpay_order_id + '|' + razorpay_payment_id).digest('hex');
  if (expected !== razorpay_signature) return res.status(400).json({ error: 'Payment verification failed.' });
  res.json({ message: 'Payment verified successfully.', paymentId: razorpay_payment_id });
});
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(PORT, () => console.log(`GlowUp running on port ${PORT}`));
