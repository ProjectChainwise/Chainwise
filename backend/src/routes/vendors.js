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

// GET all vendors
router.get('/', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    const vendors = await prisma.vendor.findMany({
      where: { orgId, isActive: true },
      include: { scores: { orderBy: { scoredAt: 'desc' }, take: 3 } },
    });
    res.json({ success: true, data: vendors });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST create vendor
router.post('/', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    const vendor = await prisma.vendor.create({ data: { ...req.body, orgId } });
    res.status(201).json({ success: true, data: vendor });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST score a vendor
router.post('/:id/score', auth, async (req, res) => {
  try {
    const { qualityScore, leadTimeScore, pricingScore, reliabilityScore, notes } = req.body;
    const overall = +(((qualityScore + leadTimeScore + pricingScore + reliabilityScore) / 4)).toFixed(1);
    const score = await prisma.vendorScore.create({
      data: { vendorId: req.params.id, qualityScore, leadTimeScore, pricingScore, reliabilityScore, overallScore: overall, notes },
    });
    res.status(201).json({ success: true, data: score });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// DELETE vendor
router.delete('/:id', auth, async (req, res) => {
  try {
    await prisma.vendor.update({ where: { id: req.params.id }, data: { isActive: false } });
    res.json({ success: true, message: 'Vendor deactivated' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;
