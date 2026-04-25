// dashboard.js
const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function auth(req, res, next) {
  try { req.user = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ success: false, message: 'Unauthorized' }); }
}

router.get('/', auth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.userId }, include: { org: true } });
    if (!user?.orgId) return res.json({ success: true, data: {} });
    const orgId = user.orgId;

    const [totalSKUs, inventories, recentShipments, vendors, latestAudit, latestCost] = await Promise.all([
      prisma.sKU.count({ where: { orgId, isActive: true } }),
      prisma.inventory.findMany({ where: { orgId }, include: { sku: true } }),
      prisma.shipment.findMany({ where: { orgId, createdAt: { gte: new Date(Date.now()-30*24*60*60*1000) } } }),
      prisma.vendor.findMany({ where: { orgId, isActive: true }, include: { scores: { orderBy: { scoredAt: 'desc' }, take: 1 } } }),
      prisma.auditReport.findFirst({ where: { orgId, status: 'COMPLETED' }, orderBy: { completedAt: 'desc' } }),
      prisma.costReport.findFirst({ where: { orgId }, orderBy: [{ year: 'desc' }, { month: 'desc' }] }),
    ]);

    const delivered = recentShipments.filter(s => s.status === 'DELIVERED');
    const onTime = delivered.filter(s => s.isOnTime === true);
    const onTimeRate = delivered.length ? (onTime.length / delivered.length * 100) : 0;
    const avgFillRate = inventories.length ? inventories.reduce((s, i) => s + (i.fillRate || 0), 0) / inventories.length : 0;
    const avgVendorScore = vendors.length ? vendors.reduce((s, v) => s + (v.scores[0]?.overallScore || 0), 0) / vendors.length : 0;
    const scmScore = Math.round(avgFillRate * .3 + onTimeRate * .3 + avgVendorScore * .25 + (latestAudit?.overallScore || 50) * .15);

    res.json({ success: true, data: {
      scmHealthScore: scmScore,
      inventory: { totalSKUs, avgFillRate: +avgFillRate.toFixed(1), atReorderPoint: inventories.filter(i => i.quantity <= (i.sku?.reorderPoint || 50)).length },
      fulfillment: { totalShipments: recentShipments.length, onTimeRate: +onTimeRate.toFixed(1) },
      vendors: { total: vendors.length, avgScore: +avgVendorScore.toFixed(1), atRisk: vendors.filter(v => (v.scores[0]?.overallScore || 100) < 65).length },
      cost: latestCost,
      audit: latestAudit ? { score: latestAudit.overallScore, completedAt: latestAudit.completedAt } : null,
    }});
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;
