const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const sign = (id) => jwt.sign({ userId: id }, process.env.JWT_SECRET, { expiresIn: '15m' });
const signRefresh = (id) => jwt.sign({ userId: id, jti: uuidv4() }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: '7d' });

// POST /api/v1/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, orgName, industry } = req.body;
    if (!name || !email || !password || !orgName) return res.status(400).json({ success: false, message: 'All fields required' });
    if (password.length < 8) return res.status(400).json({ success: false, message: 'Password must be 8+ characters' });
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return res.status(409).json({ success: false, message: 'Email already registered' });

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({ data: { name: orgName, industry, plan: 'FREE' } });
      const user = await tx.user.create({ data: { name, email, passwordHash, role: 'OWNER', orgId: org.id } });
      return { user, org };
    });

    const accessToken = sign(result.user.id);
    const refreshToken = signRefresh(result.user.id);
    await prisma.refreshToken.create({ data: { token: refreshToken, userId: result.user.id, expiresAt: new Date(Date.now() + 7*24*60*60*1000) } });

    res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7*24*60*60*1000 });
    res.status(201).json({ success: true, accessToken, user: { id: result.user.id, name: result.user.name, email: result.user.email, role: result.user.role, organization: { id: result.org.id, name: result.org.name, plan: result.org.plan } } });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/v1/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });

    const user = await prisma.user.findUnique({ where: { email }, include: { org: { select: { id: true, name: true, plan: true, planExpiry: true } } } });
    if (!user || !user.isActive) return res.status(401).json({ success: false, message: 'Invalid credentials' });
    if (!await bcrypt.compare(password, user.passwordHash)) return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const accessToken = sign(user.id);
    const refreshToken = signRefresh(user.id);
    await prisma.refreshToken.create({ data: { token: refreshToken, userId: user.id, expiresAt: new Date(Date.now() + 7*24*60*60*1000) } });

    res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7*24*60*60*1000 });
    res.json({ success: true, accessToken, user: { id: user.id, name: user.name, email: user.email, role: user.role, organization: user.org } });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// POST /api/v1/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) return res.status(401).json({ success: false, message: 'Refresh token required' });
    const decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
    const stored = await prisma.refreshToken.findUnique({ where: { token } });
    if (!stored || new Date() > stored.expiresAt) return res.status(401).json({ success: false, message: 'Token expired' });
    await prisma.refreshToken.delete({ where: { token } });
    const accessToken = sign(decoded.userId);
    const newRefresh = signRefresh(decoded.userId);
    await prisma.refreshToken.create({ data: { token: newRefresh, userId: decoded.userId, expiresAt: new Date(Date.now() + 7*24*60*60*1000) } });
    res.cookie('refreshToken', newRefresh, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7*24*60*60*1000 });
    res.json({ success: true, accessToken });
  } catch (e) { res.status(401).json({ success: false, message: 'Invalid token' }); }
});

// POST /api/v1/auth/logout
router.post('/logout', async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (token) await prisma.refreshToken.deleteMany({ where: { token } }).catch(() => {});
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Logged out' });
});

// GET /api/v1/auth/me
router.get('/me', async (req, res) => {
  try {
    const auth = req.headers.authorization?.split(' ')[1];
    if (!auth) return res.status(401).json({ success: false, message: 'Token required' });
    const { userId } = jwt.verify(auth, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { org: true } });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user: { id: user.id, name: user.name, email: user.email, role: user.role, organization: user.org } });
  } catch (e) { res.status(401).json({ success: false, message: 'Invalid token' }); }
});

module.exports = router;
