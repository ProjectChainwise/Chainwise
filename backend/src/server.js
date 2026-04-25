require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 4000;

// ─── SECURITY ────────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: [
    'https://chainwisesolutions.in',
    'https://www.chainwisesolutions.in',
    process.env.FRONTEND_URL || 'http://localhost:3000',
  ],
  credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
}));

// Raw body for Razorpay webhooks
app.use('/api/v1/payments/webhook', express.raw({ type: 'application/json' }));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Rate limiting
const limiter = rateLimit({ windowMs: 15*60*1000, max: 200, standardHeaders: true });
const authLimiter = rateLimit({ windowMs: 15*60*1000, max: 20 });
app.use('/api/', limiter);
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);

// ─── HEALTH ──────────────────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({
  status: 'ok', service: 'ChainWise API', version: '1.0.0',
  timestamp: new Date().toISOString(), env: process.env.NODE_ENV,
}));

// ─── ROUTES ──────────────────────────────────────────────────────────────────
app.use('/api/v1/auth',         require('./routes/auth'));
app.use('/api/v1/dashboard',    require('./routes/dashboard'));
app.use('/api/v1/audit',        require('./routes/audit'));
app.use('/api/v1/inventory',    require('./routes/inventory'));
app.use('/api/v1/vendors',      require('./routes/vendors'));
app.use('/api/v1/cost',         require('./routes/cost'));
app.use('/api/v1/payments',     require('./routes/payments'));
app.use('/api/v1/integrations', require('./routes/integrations'));
app.use('/api/v1/leads',        require('./routes/leads'));

// ─── 404 + ERROR ─────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found` }));
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  if (process.env.NODE_ENV !== 'production') console.error('[ERR]', err);
  if (err.code === 'P2002') return res.status(409).json({ success: false, message: 'Record already exists' });
  if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Record not found' });
  res.status(status).json({ success: false, message: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`🚀 ChainWise API → http://localhost:${PORT}`);
  console.log(`📊 Env: ${process.env.NODE_ENV}`);
});

module.exports = app;
