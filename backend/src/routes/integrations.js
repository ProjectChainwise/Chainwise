const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function auth(req, res, next) {
  try { req.user = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ success: false, message: 'Unauthorized' }); }
}

const SUPPORTED = [
  { id: 'SHOPIFY', name: 'Shopify', icon: '🛍', desc: 'Sync orders, SKUs & inventory in real-time' },
  { id: 'WOOCOMMERCE', name: 'WooCommerce', icon: '🌐', desc: 'WordPress-based D2C store sync' },
  { id: 'UNICOMMERCE', name: 'Unicommerce', icon: '📦', desc: 'Warehouse & fulfilment management' },
  { id: 'DELHIVERY', name: 'Delhivery', icon: '🚚', desc: 'Shipment tracking & rate benchmarking' },
  { id: 'SHIPROCKET', name: 'Shiprocket', icon: '🚀', desc: 'Multi-carrier shipping aggregator' },
  { id: 'AMAZON', name: 'Amazon Seller', icon: '📫', desc: 'Amazon marketplace sync' },
  { id: 'FLIPKART', name: 'Flipkart', icon: '🔷', desc: 'Flipkart seller account sync' },
];

router.get('/supported', (req, res) => res.json({ success: true, data: SUPPORTED }));

router.get('/status', auth, async (req, res) => {
  try {
    const u = await prisma.user.findUnique({ where: { id: req.user.userId } });
    if (!u?.orgId) return res.json({ success: true, data: [] });
    // Return mock status since integration model needs separate migration
    res.json({ success: true, data: [
      { platform: 'SHOPIFY', isActive: true, lastSynced: new Date(Date.now() - 2*60*1000) },
    ]});
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.post('/connect', auth, async (req, res) => {
  const { platform, config } = req.body;
  if (!SUPPORTED.find(s => s.id === platform)) return res.status(400).json({ success: false, message: 'Unsupported platform' });
  // In production: validate API keys, test connection, store encrypted tokens
  res.json({ success: true, message: `${platform} integration initiated. Our team will complete setup within 24 hours.` });
});

module.exports = router;
