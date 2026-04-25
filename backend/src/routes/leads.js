const router = require('express').Router();
const { PrismaClient } = require('@prisma/client');
const nodemailer = require('nodemailer');
const prisma = new PrismaClient();

// POST /api/v1/leads — from website contact/audit booking form
router.post('/', async (req, res) => {
  try {
    const { name, email, phone, brand, revenue, challenge, source } = req.body;
    if (!name || !email || !phone || !brand) {
      return res.status(400).json({ success: false, message: 'name, email, phone, brand required' });
    }

    const lead = await prisma.lead.create({
      data: { name, email, phone, brand, revenue, challenge, source: source || 'website', status: 'NEW' },
    });

    // Send notification email to ChainWise team
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      const transporter = nodemailer.createTransporter({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: 587, secure: false,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });

      // Notify team
      await transporter.sendMail({
        from: `"ChainWise Leads" <${process.env.SMTP_USER}>`,
        to: process.env.TEAM_EMAIL || 'hello@chainwisesolutions.in',
        subject: `🔥 New Lead: ${brand} — ${name}`,
        html: `
          <h2>New SCM Audit Request</h2>
          <table style="border-collapse:collapse;width:100%">
            <tr><td style="padding:8px;border:1px solid #ddd"><strong>Name</strong></td><td style="padding:8px;border:1px solid #ddd">${name}</td></tr>
            <tr><td style="padding:8px;border:1px solid #ddd"><strong>Brand</strong></td><td style="padding:8px;border:1px solid #ddd">${brand}</td></tr>
            <tr><td style="padding:8px;border:1px solid #ddd"><strong>Email</strong></td><td style="padding:8px;border:1px solid #ddd">${email}</td></tr>
            <tr><td style="padding:8px;border:1px solid #ddd"><strong>Phone</strong></td><td style="padding:8px;border:1px solid #ddd">${phone}</td></tr>
            <tr><td style="padding:8px;border:1px solid #ddd"><strong>Revenue</strong></td><td style="padding:8px;border:1px solid #ddd">${revenue || 'Not specified'}</td></tr>
            <tr><td style="padding:8px;border:1px solid #ddd"><strong>Challenge</strong></td><td style="padding:8px;border:1px solid #ddd">${challenge || 'Not specified'}</td></tr>
            <tr><td style="padding:8px;border:1px solid #ddd"><strong>Source</strong></td><td style="padding:8px;border:1px solid #ddd">${source}</td></tr>
          </table>
          <p><a href="https://chainwisesolutions.in/admin/leads">View in Dashboard →</a></p>
        `,
      }).catch(console.error);

      // Auto-reply to prospect
      await transporter.sendMail({
        from: `"ChainWise Solutions" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `We've got your request, ${name.split(' ')[0]}!`,
        html: `
          <div style="font-family:sans-serif;max-width:540px;margin:0 auto;padding:32px">
            <div style="background:#0D5C3A;padding:24px;border-radius:12px;text-align:center;margin-bottom:24px">
              <h1 style="color:white;margin:0;font-size:24px">ChainWise Solutions</h1>
              <p style="color:rgba(255,255,255,.7);margin:8px 0 0">SCM Intelligence for D2C Brands</p>
            </div>
            <h2>Hi ${name.split(' ')[0]}, thanks for reaching out!</h2>
            <p>We've received your SCM audit request for <strong>${brand}</strong>. Our team will review your submission and reach out within <strong>4 business hours</strong>.</p>
            <p>In the meantime, you can explore our platform:</p>
            <a href="https://chainwisesolutions.in/platform" style="display:inline-block;background:#0D5C3A;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:500">Access Platform →</a>
            <hr style="margin:24px 0;border:none;border-top:1px solid #eee">
            <p style="color:#999;font-size:13px">ChainWise Solutions · Nagpur & Mumbai, India · hello@chainwisesolutions.in</p>
          </div>
        `,
      }).catch(console.error);
    }

    res.status(201).json({ success: true, message: 'Request received! We will reach out within 4 hours.', leadId: lead.id });
  } catch (e) {
    console.error('Lead creation error:', e);
    res.status(500).json({ success: false, message: 'Failed to submit. Please WhatsApp us directly.' });
  }
});

// GET /api/v1/leads — admin only
router.get('/', async (req, res) => {
  try {
    const leads = await prisma.lead.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: leads });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;
