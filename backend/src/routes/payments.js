const express = require('express');
const router = express.Router();
const Razorpay = require('razorpay');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const PLANS = {
  STARTER:    { amount: 499900,  name: 'ChainWise Starter',    interval: null },   // ₹4,999 one-time
  GROWTH:     { amount: 2499900, name: 'ChainWise Growth',     interval: 'monthly' }, // ₹24,999/mo
  ENTERPRISE: { amount: null,    name: 'ChainWise Enterprise', interval: 'monthly' }, // custom
};

// Middleware: authenticate
function auth(req, res, next) {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, message: 'Token required' });
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch { res.status(401).json({ success: false, message: 'Invalid token' }); }
}

// POST /api/v1/payments/create-order — create Razorpay order
router.post('/create-order', auth, async (req, res) => {
  try {
    const { plan } = req.body;
    if (!PLANS[plan]) return res.status(400).json({ success: false, message: 'Invalid plan' });
    const planConfig = PLANS[plan];

    const order = await razorpay.orders.create({
      amount: planConfig.amount,
      currency: 'INR',
      receipt: `cw_${plan.toLowerCase()}_${Date.now()}`,
      notes: { plan, userId: req.user.userId },
    });

    res.json({ success: true, data: { orderId: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID, plan, planName: planConfig.name } });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/v1/payments/verify — verify payment signature
router.post('/verify', auth, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan } = req.body;

    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');

    if (expected !== razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Payment verification failed' });
    }

    // Get user + org
    const user = await prisma.user.findUnique({ where: { id: req.user.userId }, include: { org: true } });
    if (!user?.orgId) return res.status(400).json({ success: false, message: 'Organization not found' });

    const planExpiry = plan === 'STARTER' ? null : new Date(Date.now() + 30*24*60*60*1000);

    // Update org plan + create records in transaction
    await prisma.$transaction([
      prisma.organization.update({ where: { id: user.orgId }, data: { plan, planExpiry } }),
      prisma.subscription.create({ data: { plan, status: 'ACTIVE', amount: PLANS[plan].amount / 100, startDate: new Date(), endDate: planExpiry, orgId: user.orgId } }),
      prisma.payment.create({ data: { amount: PLANS[plan].amount / 100, status: 'COMPLETED', razorpayOrderId: razorpay_order_id, razorpayPaymentId: razorpay_payment_id, razorpaySignature: razorpay_signature, paidAt: new Date() } }),
    ]);

    res.json({ success: true, message: `${plan} plan activated!`, plan });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/v1/payments/webhook — Razorpay webhook handler
router.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.headers['x-razorpay-signature'];
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(req.body).digest('hex');
  if (sig !== expected) return res.status(400).send('Invalid signature');
  const event = JSON.parse(req.body);
  console.log('[WEBHOOK]', event.event, event.payload?.payment?.entity?.id);
  res.json({ received: true });
});

module.exports = router;
