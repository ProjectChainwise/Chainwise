# ChainWise Solutions — Complete Deployment Guide
## Go Live on chainwisesolutions.in in ~45 Minutes

---

## What's In This Package

```
chainwise-deploy/
├── website/index.html          ← Marketing website (chainwisesolutions.in)
├── platform/index.html         ← SCM Platform app (/platform)
├── backend/                    ← Node.js + Express API
│   ├── src/server.js
│   ├── src/routes/             ← auth, dashboard, audit, inventory, vendors, cost, payments, leads
│   ├── prisma/schema.prisma    ← Full PostgreSQL database schema
│   └── prisma/seed.js          ← Demo data (demo@chainwise.in / demo1234)
├── netlify.toml                ← Netlify auto-config
├── vercel.json                 ← Vercel alternative config
└── .github/workflows/          ← Auto-deploy on every git push
```

---

## STEP 1 — Deploy the Backend (Railway) — 10 minutes

Railway gives you free PostgreSQL + Node hosting.

1. Go to **https://railway.app** → Sign up with GitHub
2. Click **New Project → Deploy from GitHub repo**
3. Upload this backend folder or push to GitHub first
4. Railway auto-detects Node.js
5. Add these **Environment Variables** in Railway dashboard:

```
DATABASE_URL        = (Railway auto-creates this when you add PostgreSQL)
JWT_SECRET          = (run: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
REFRESH_TOKEN_SECRET= (same as above, different value)
NODE_ENV            = production
FRONTEND_URL        = https://chainwisesolutions.in
RAZORPAY_KEY_ID     = rzp_live_xxxxxxxx
RAZORPAY_KEY_SECRET = xxxxxxxxxxxxxxxx
SMTP_USER           = hello@chainwisesolutions.in
SMTP_PASS           = your_gmail_app_password
TEAM_EMAIL          = hello@chainwisesolutions.in
```

6. In Railway → Add PostgreSQL service → it auto-sets DATABASE_URL
7. In Railway terminal run:
   ```
   npm install
   npx prisma db push
   node prisma/seed.js
   ```
8. Note your API URL: `https://chainwise-api.up.railway.app`

---

## STEP 2 — Deploy the Frontend (Netlify) — 5 minutes

1. Go to **https://netlify.com** → Sign up
2. Drag & drop the entire **chainwise-deploy** folder onto netlify.com/drop
3. Your site is instantly live at a random URL like `https://amazing-name-123.netlify.app`

**Update the API URL:**
- Open `website/index.html` → find `/api/v1/leads` → it already works via netlify.toml proxy
- Open `netlify.toml` → replace `chainwise-api.railway.app` with your actual Railway URL

---

## STEP 3 — Connect Your Domain chainwisesolutions.in — 10 minutes

### In Netlify:
1. Site Settings → Domain Management → Add custom domain
2. Type: `chainwisesolutions.in`
3. Netlify shows you DNS records to add

### In your Domain Registrar (GoDaddy / BigRock / Namecheap):
Add these DNS records:

| Type  | Name | Value                        |
|-------|------|------------------------------|
| A     | @    | 75.2.60.5                    |
| CNAME | www  | your-site.netlify.app        |
| CNAME | api  | chainwise-api.up.railway.app |

4. Wait 5–30 minutes for DNS propagation
5. Netlify auto-provisions FREE SSL certificate (Let's Encrypt)

**Result:**
- `https://chainwisesolutions.in` → Marketing website
- `https://chainwisesolutions.in/platform` → SCM Platform
- `https://api.chainwisesolutions.in` → Backend API

---

## STEP 4 — Set Up Razorpay Payments — 10 minutes

1. Go to **https://razorpay.com** → Create account
2. Complete KYC (takes 1–2 business days)
3. Dashboard → Settings → API Keys → Generate
4. Add Key ID + Key Secret to Railway environment variables
5. In `platform/index.html` — already has payment flow wired up

**Plans to create in Razorpay:**
| Plan Name       | Amount     |
|----------------|-----------|
| Starter Audit  | ₹4,999    |
| Growth Monthly | ₹24,999/mo|

---

## STEP 5 — Set Up Email (Gmail App Password) — 5 minutes

1. Go to **https://myaccount.google.com** → Security → 2-Step Verification → App Passwords
2. Create app password for "Mail"
3. Copy the 16-character password
4. Add to Railway: `SMTP_PASS = abcd efgh ijkl mnop`

This enables:
- Lead notification emails to your team
- Auto-reply emails to prospects
- Report delivery emails

---

## STEP 6 — Auto-Deploy on Every Push (CI/CD) — 5 minutes

1. Push code to GitHub
2. In Netlify: Site Settings → Build & Deploy → Link to GitHub repo → branch: `main`
3. Add secrets to GitHub (Settings → Secrets):
   - `NETLIFY_AUTH_TOKEN` (from Netlify: User Settings → Applications)
   - `NETLIFY_SITE_ID` (from Netlify: Site Settings → General)
   - `RAILWAY_TOKEN` (from Railway: Account → Tokens)
   - `DATABASE_URL`

Now every `git push main` auto-deploys everything. ✅

---

## STEP 7 — Test Everything

Run this checklist:

```bash
# 1. Test API health
curl https://api.chainwisesolutions.in/health

# 2. Test lead capture
curl -X POST https://chainwisesolutions.in/api/v1/leads \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@test.com","phone":"9999999999","brand":"Test Brand"}'

# 3. Test login
curl -X POST https://chainwisesolutions.in/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@chainwise.in","password":"demo1234"}'
```

---

## Free Tier Summary

| Service  | Free Tier                          | Upgrade When         |
|----------|------------------------------------|---------------------|
| Netlify  | 100GB bandwidth, unlimited deploys | >100GB/month        |
| Railway  | $5 credit/month (~100hr runtime)   | >50 users/day       |
| Neon.tech| 512MB PostgreSQL (alternative)     | >10k records        |

**Total cost to launch: ₹0** (until you get real traffic)

---

## Support

- 📧 hello@chainwisesolutions.in  
- 💬 WhatsApp: +91 99999 99999
- 🌐 chainwisesolutions.in
