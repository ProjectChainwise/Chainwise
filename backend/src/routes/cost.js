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

const BENCHMARKS = {
  lastMilePerShipment: 69,
  warehousingPerSqft: 22,
  packagingWeightGrams: 350,
  rtoRatePercent: 12,
};

// GET latest cost report
router.get('/latest', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    const report = await prisma.costReport.findFirst({ where: { orgId }, orderBy: [{ year: 'desc' }, { month: 'desc' }] });
    res.json({ success: true, data: report, benchmarks: BENCHMARKS });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// GET all cost reports
router.get('/', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    const reports = await prisma.costReport.findMany({ where: { orgId }, orderBy: [{ year: 'desc' }, { month: 'desc' }] });
    res.json({ success: true, data: reports });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST create/update monthly cost report
router.post('/', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    const { month, year, lastMileCost, warehousingCost, returnsCost, packagingCost, otherCost } = req.body;
    const totalCost = (lastMileCost || 0) + (warehousingCost || 0) + (returnsCost || 0) + (packagingCost || 0) + (otherCost || 0);

    // Simple leakage detection
    const leakageItems = [];
    if (lastMileCost > 0 && req.body.shipmentsCount) {
      const rate = lastMileCost / req.body.shipmentsCount;
      if (rate > BENCHMARKS.lastMilePerShipment * 1.1) {
        leakageItems.push({ name: 'Last-mile rate above benchmark', overspend: Math.round((rate - BENCHMARKS.lastMilePerShipment) * req.body.shipmentsCount) });
      }
    }

    const report = await prisma.costReport.upsert({
      where: { orgId_month_year: { orgId, month: +month, year: +year } },
      create: { orgId, month: +month, year: +year, lastMileCost: +lastMileCost||0, warehousingCost: +warehousingCost||0, returnsCost: +returnsCost||0, packagingCost: +packagingCost||0, totalCost, leakageItems },
      update: { lastMileCost: +lastMileCost||0, warehousingCost: +warehousingCost||0, returnsCost: +returnsCost||0, packagingCost: +packagingCost||0, totalCost, leakageItems },
    });
    res.status(201).json({ success: true, data: report });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;
