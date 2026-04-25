const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function auth(req, res, next) {
  try { req.user = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ success: false, message: 'Unauthorized' }); }
}

async function getOrgId(userId) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  return u?.orgId;
}

// GET /api/v1/inventory
router.get('/', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    if (!orgId) return res.json({ success: true, data: [] });
    const items = await prisma.inventory.findMany({
      where: { orgId },
      include: { sku: true },
      orderBy: { fillRate: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/v1/inventory
router.post('/', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    const { skuId, quantity, warehouseName } = req.body;
    const sku = await prisma.sKU.findUnique({ where: { id: skuId } });
    const daysOfCover = sku ? quantity / Math.max(1, sku.reorderPoint / 7) : null;
    const fillRate = sku ? Math.min(100, (quantity / sku.reorderPoint) * 100) : null;
    const item = await prisma.inventory.create({
      data: { skuId, quantity, warehouseName, orgId, daysOfCover, fillRate },
      include: { sku: true },
    });
    res.status(201).json({ success: true, data: item });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// PATCH /api/v1/inventory/:id
router.patch('/:id', auth, async (req, res) => {
  try {
    const item = await prisma.inventory.update({ where: { id: req.params.id }, data: req.body, include: { sku: true } });
    res.json({ success: true, data: item });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// GET /api/v1/inventory/summary
router.get('/summary', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    const items = await prisma.inventory.findMany({ where: { orgId }, include: { sku: true } });
    const totalSKUs = items.length;
    const avgFillRate = totalSKUs ? items.reduce((s, i) => s + (i.fillRate || 0), 0) / totalSKUs : 0;
    const deadStock = items.filter(i => (i.daysOfCover || 0) > 90);
    const atReorder = items.filter(i => i.quantity <= (i.sku?.reorderPoint || 50));
    res.json({ success: true, data: { totalSKUs, avgFillRate: +avgFillRate.toFixed(1), deadStockUnits: deadStock.reduce((s,i) => s+i.quantity,0), atReorderPoint: atReorder.length } });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;
