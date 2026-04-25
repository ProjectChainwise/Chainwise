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

const DIMENSIONS = [
  { id:'inventory', label:'Inventory Management', weight:.18 },
  { id:'vendor', label:'Vendor Management', weight:.15 },
  { id:'fulfillment', label:'Order Fulfilment', weight:.18 },
  { id:'returns', label:'Returns Management', weight:.12 },
  { id:'cost', label:'Cost Management', weight:.15 },
  { id:'technology', label:'Technology & Visibility', weight:.10 },
  { id:'demand', label:'Demand Planning', weight:.07 },
  { id:'compliance', label:'Compliance & Risk', weight:.05 },
];

router.get('/dimensions', (req, res) => res.json({ success: true, data: DIMENSIONS }));

router.get('/', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    const audits = await prisma.auditReport.findMany({ where: { orgId }, orderBy: { createdAt: 'desc' }, include: { dimensionScores: true } });
    res.json({ success: true, data: audits });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.post('/', auth, async (req, res) => {
  try {
    const orgId = await getOrgId(req.user.userId);
    const audit = await prisma.auditReport.create({
      data: { title: req.body.title || `SCM Audit — ${new Date().toLocaleDateString('en-IN')}`, status: 'IN_PROGRESS', responses: {}, orgId, userId: req.user.userId },
    });
    res.status(201).json({ success: true, data: audit });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const audit = await prisma.auditReport.findUnique({ where: { id: req.params.id }, include: { dimensionScores: true } });
    if (!audit) return res.status(404).json({ success: false, message: 'Audit not found' });
    res.json({ success: true, data: audit });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/:id/responses', auth, async (req, res) => {
  try {
    const { responses } = req.body;
    const dimScores = DIMENSIONS.map(dim => {
      const keys = Object.keys(responses).filter(k => k.startsWith(dim.id.slice(0,3)));
      const vals = keys.map(k => parseFloat(responses[k]) || 0);
      const avg = vals.length ? vals.reduce((s,v)=>s+v,0)/vals.length : 5;
      return { dimension: dim.id, score: +(avg*10).toFixed(1), maxScore: 100 };
    });
    const overall = +DIMENSIONS.reduce((acc,dim,i) => acc + dimScores[i].score * dim.weight, 0).toFixed(1);
    const audit = await prisma.auditReport.update({
      where: { id: req.params.id },
      data: { responses, overallScore: overall, dimensionScores: { deleteMany: {}, create: dimScores } },
      include: { dimensionScores: true },
    });
    res.json({ success: true, data: audit });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.post('/:id/complete', auth, async (req, res) => {
  try {
    const audit = await prisma.auditReport.update({
      where: { id: req.params.id },
      data: { status: 'COMPLETED', completedAt: new Date() },
      include: { dimensionScores: true },
    });
    res.json({ success: true, data: audit });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;
