require('dotenv').config();
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const multer = require('multer');
const nodemailer = require('nodemailer');
const db = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 5500;
const ARTIST_NAME = process.env.ARTIST_NAME || 'Garima Gupta';
const ARTIST_EMAIL = process.env.ARTIST_EMAIL || 'Garima03835@gmail.com';
const SESSION_COOKIE = 'garima_studio_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_SECRET = (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

if (!process.env.SESSION_SECRET) {
  console.warn('[auth] SESSION_SECRET not set in .env — sessions will reset when the server restarts.');
}

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Simple per-IP sliding rate limiter for login and inquiry forms
function createRateLimiter(windowMs, maxHits) {
  const hits = new Map();
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const list = (hits.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxHits) {
      return res.status(429).json({ error: 'Too many requests. Please wait a few minutes and try again.' });
    }
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 2000) hits.clear();
    next();
  };
}

const loginLimiter = createRateLimiter(15 * 60 * 1000, 12);
const inquiryLimiter = createRateLimiter(60 * 60 * 1000, 15);

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed || !parsed.loginId || Date.now() > Number(parsed.exp || 0)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getSessionUser(req) {
  const cookies = parseCookies(req.headers.cookie);
  return verifyToken(cookies[SESSION_COOKIE]);
}

function setSessionCookie(req, res, payload) {
  const token = signToken(payload);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  ];
  if (process.env.NODE_ENV === 'production' && (req.secure || req.headers['x-forwarded-proto'] === 'https')) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function requireAuth(req, res, next) {
  const session = getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required. Please log in to the studio dashboard.' });
  }
  req.user = session;
  next();
}

function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 4).toString('ascii') === 'GIF8') return 'image/gif';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // 15 MB per artwork image
});

function buildBadgeShort(status, category) {
  const s = String(status || '').trim();
  const editionMatch = s.match(/edition\s*([0-9]+\s*\/\s*[0-9]+)/i);
  if (editionMatch) return `Edition ${editionMatch[1].replace(/\s+/g, '')}`;
  if (/original/i.test(s)) return 'Original';
  if (/print/i.test(s)) return 'Print Run';
  if (/sold/i.test(s)) return 'Sold';
  return s.slice(0, 20) || (category === 'digital' ? 'Digital Edition' : 'Original');
}

function sanitizeHttpOrRelativeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('/api/media/') || s.startsWith('assets/')) return s;
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
  } catch {}
  return '';
}

function createMailer() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    host: (process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
    port: Number(process.env.SMTP_PORT || 465),
    secure: Number(process.env.SMTP_PORT || 465) === 465,
    auth: { user, pass }
  });
}

// ---------- Health ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, artist: ARTIST_NAME, email: ARTIST_EMAIL, storage: db.getStatus() });
});

// ---------- Authentication ----------
app.get('/api/auth/me', (req, res) => {
  const session = getSessionUser(req);
  if (!session) {
    return res.json({ authenticated: false, status: db.getStatus() });
  }
  res.json({
    authenticated: true,
    user: { loginId: session.loginId, displayName: session.displayName || ARTIST_NAME },
    status: db.getStatus()
  });
});

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  try {
    const loginId = String(req.body?.loginId || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!loginId || !password) {
      return res.status(400).json({ error: 'Please enter both Login ID and Password.' });
    }
    const user = await db.getUserByLoginId(loginId);
    if (!user || !db.verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid Login ID or Password.' });
    }
    setSessionCookie(req, res, {
      loginId: user.loginId,
      displayName: user.displayName || ARTIST_NAME,
      exp: Date.now() + SESSION_TTL_MS
    });
    res.json({
      ok: true,
      user: { loginId: user.loginId, displayName: user.displayName || ARTIST_NAME }
    });
  } catch (err) {
    res.status(500).json({ error: 'Unable to verify credentials right now.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.post('/api/auth/credentials', requireAuth, async (req, res) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newLoginId = String(req.body?.newLoginId || '').trim().toLowerCase();
    const newPassword = String(req.body?.newPassword || '');

    const user = await db.getUserByLoginId(req.user.loginId);
    if (!user || !db.verifyPassword(currentPassword, user.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    if (newPassword && newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    if (newLoginId && !/^[a-z0-9._@-]{3,48}$/.test(newLoginId)) {
      return res.status(400).json({ error: 'Login ID must be 3-48 characters (letters, numbers, . _ @ -).' });
    }

    const updated = await db.updateUserCredentials(req.user.loginId, {
      newLoginId: newLoginId || req.user.loginId,
      newPassword: newPassword || undefined
    });

    setSessionCookie(req, res, {
      loginId: updated.loginId,
      displayName: updated.displayName || ARTIST_NAME,
      exp: Date.now() + SESSION_TTL_MS
    });

    res.json({ ok: true, loginId: updated.loginId });
  } catch (err) {
    res.status(500).json({ error: 'Could not update credentials.' });
  }
});

// ---------- Public Artworks & Uploaded Media ----------
app.get('/api/artworks', async (_req, res) => {
  try {
    const artworks = await db.listArtworks({ includeHidden: false });
    res.json({ artworks });
  } catch {
    res.status(500).json({ error: 'Could not load catalogue.' });
  }
});

app.get('/api/media/:id', async (req, res) => {
  try {
    const media = await db.getMediaStream(req.params.id);
    if (!media) return res.status(404).end();
    res.setHeader('Content-Type', media.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    media.stream.on('error', () => {
      if (!res.headersSent) res.status(404).end();
    });
    media.stream.pipe(res);
  } catch {
    res.status(404).end();
  }
});

// ---------- Protected Dashboard Artworks CRUD ----------
app.get('/api/admin/artworks', requireAuth, async (_req, res) => {
  try {
    const artworks = await db.listArtworks({ includeHidden: true });
    res.json({ artworks });
  } catch {
    res.status(500).json({ error: 'Failed to load studio catalogue.' });
  }
});

function parseCategory(raw) {
  if (raw === 'sketch') return 'sketch';
  if (raw === 'digital') return 'digital';
  return 'oil';
}

app.post('/api/admin/artworks', requireAuth, upload.single('image'), async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Artwork title is required.' });

    const category = parseCategory(req.body?.category);
    const defaultMedium = category === 'sketch' ? 'Pen & Ink / Graphite' : (category === 'digital' ? 'Digital Pigment' : 'Acrylic & Oil on Canvas');
    const mediumFull = String(req.body?.mediumFull || '').trim() || defaultMedium;
    const mediumShort = String(req.body?.mediumShort || '').trim() || mediumFull;
    const dimensions = String(req.body?.dimensions || '').trim() || '100 × 125 cm';
    const year = String(req.body?.year || new Date().getFullYear()).trim().slice(0, 12);
    const status = String(req.body?.status || 'Original Available').trim();
    const badgeShort = String(req.body?.badgeShort || '').trim() || buildBadgeShort(status, category);
    const price = String(req.body?.price || '').trim();
    const story = String(req.body?.story || '').trim() || 'Original studio artwork by Garima Gupta.';
    const featuredHero = req.body?.featuredHero === 'true' || req.body?.featuredHero === true;
    const visible = req.body?.visible !== 'false' && req.body?.visible !== false;

    let imageUrl = '';
    let mediaId = null;

    if (req.file) {
      const realMime = detectImageMime(req.file.buffer);
      if (!realMime) {
        return res.status(400).json({ error: 'Uploaded file must be a valid PNG, JPG, WEBP, or GIF image.' });
      }
      const saved = await db.saveMediaFile(req.file.buffer, req.file.originalname, realMime);
      imageUrl = saved.imageUrl;
      mediaId = saved.mediaId;
    } else {
      imageUrl = sanitizeHttpOrRelativeUrl(req.body?.imageUrl);
      if (!imageUrl) {
        return res.status(400).json({ error: 'Please upload an artwork image file (or provide a valid image URL).' });
      }
    }

    const existing = await db.listArtworks({ includeHidden: true });
    const minOrder = existing.reduce((m, a) => Math.min(m, a.sortOrder ?? 0), 1);

    const created = await db.createArtwork({
      title,
      category,
      mediumShort,
      mediumFull,
      dimensions,
      year,
      status,
      badgeShort,
      price,
      story,
      imageUrl,
      mediaId,
      featuredHero,
      visible,
      sortOrder: minOrder - 1
    });

    res.status(201).json({ artwork: created });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not upload artwork.' });
  }
});

app.put('/api/admin/artworks/:id', requireAuth, upload.single('image'), async (req, res) => {
  try {
    const existing = await db.getArtworkById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Artwork not found.' });

    const patch = {};
    if (req.body?.title !== undefined) {
      const t = String(req.body.title).trim();
      if (!t) return res.status(400).json({ error: 'Title cannot be empty.' });
      patch.title = t;
    }
    if (req.body?.category !== undefined) patch.category = parseCategory(req.body.category);
    if (req.body?.mediumFull !== undefined) {
      patch.mediumFull = String(req.body.mediumFull).trim();
      patch.mediumShort = String(req.body.mediumShort || patch.mediumFull).trim();
    }
    if (req.body?.dimensions !== undefined) patch.dimensions = String(req.body.dimensions).trim();
    if (req.body?.year !== undefined) patch.year = String(req.body.year).trim().slice(0, 12);
    if (req.body?.status !== undefined) {
      patch.status = String(req.body.status).trim();
      patch.badgeShort = String(req.body.badgeShort || '').trim() || buildBadgeShort(patch.status, patch.category || existing.category);
    }
    if (req.body?.price !== undefined) patch.price = String(req.body.price).trim();
    if (req.body?.story !== undefined) patch.story = String(req.body.story).trim();
    if (req.body?.featuredHero !== undefined) patch.featuredHero = req.body.featuredHero === 'true' || req.body.featuredHero === true;
    if (req.body?.visible !== undefined) patch.visible = req.body.visible !== 'false' && req.body.visible !== false;

    if (req.file) {
      const realMime = detectImageMime(req.file.buffer);
      if (!realMime) return res.status(400).json({ error: 'Invalid image file format.' });
      const saved = await db.saveMediaFile(req.file.buffer, req.file.originalname, realMime);
      patch.imageUrl = saved.imageUrl;
      patch.mediaId = saved.mediaId;
      if (existing.mediaId) await db.deleteMediaFile(existing.mediaId);
    } else if (req.body?.imageUrl && req.body.imageUrl !== existing.imageUrl) {
      const safe = sanitizeHttpOrRelativeUrl(req.body.imageUrl);
      if (!safe) return res.status(400).json({ error: 'Invalid image URL.' });
      patch.imageUrl = safe;
    }

    const updated = await db.updateArtwork(req.params.id, patch);
    res.json({ artwork: updated });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not update artwork.' });
  }
});

app.delete('/api/admin/artworks/:id', requireAuth, async (req, res) => {
  try {
    const ok = await db.deleteArtwork(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Artwork not found.' });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not delete artwork.' });
  }
});

// ---------- Public Inquiry Submission + Protected Inbox ----------
app.post('/api/inquiries', inquiryLimiter, async (req, res) => {
  try {
    const inquiryType = String(req.body?.inquiryType || 'Custom Commission').trim().slice(0, 80);
    const name = String(req.body?.name || '').trim().slice(0, 120);
    const email = String(req.body?.email || '').trim().slice(0, 160);
    const subject = String(req.body?.subject || '').trim().slice(0, 180);
    const message = String(req.body?.message || '').trim().slice(0, 4000);

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !subject || !message) {
      return res.status(400).json({ error: 'Please complete all inquiry fields with a valid email.' });
    }

    let emailSent = false;
    const transporter = createMailer();
    if (transporter) {
      try {
        await transporter.sendMail({
          from: `"${ARTIST_NAME} Portfolio" <${process.env.SMTP_USER}>`,
          to: ARTIST_EMAIL,
          replyTo: `${name} <${email}>`,
          subject: `[Studio Inquiry · ${inquiryType}] ${subject}`,
          text: `From: ${name} (${email})\nFocus: ${inquiryType}\nSubject: ${subject}\n\n${message}`
        });
        emailSent = true;
      } catch (mailErr) {
        console.warn('[mail] SMTP delivery failed (saved to DB inbox):', mailErr.message);
      }
    }

    const saved = await db.createInquiry({ inquiryType, name, email, subject, message, emailSent });
    res.status(201).json({
      ok: true,
      emailSent,
      inquiryId: saved.id,
      message: emailSent
        ? `Inquiry emailed to ${ARTIST_EMAIL} and saved to your studio record.`
        : `Inquiry received and saved directly to Garima's studio dashboard.`
    });
  } catch {
    res.status(500).json({ error: 'Could not submit inquiry right now.' });
  }
});

app.get('/api/admin/inquiries', requireAuth, async (_req, res) => {
  try {
    const inquiries = await db.listInquiries();
    res.json({ inquiries });
  } catch {
    res.status(500).json({ error: 'Could not load inquiries.' });
  }
});

app.patch('/api/admin/inquiries/:id', requireAuth, async (req, res) => {
  try {
    const updated = await db.updateInquiryStatus(req.params.id, req.body?.status);
    if (!updated) return res.status(404).json({ error: 'Inquiry not found.' });
    res.json({ inquiry: updated });
  } catch {
    res.status(500).json({ error: 'Could not update inquiry.' });
  }
});

app.delete('/api/admin/inquiries/:id', requireAuth, async (req, res) => {
  try {
    const ok = await db.deleteInquiry(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Inquiry not found.' });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not delete inquiry.' });
  }
});

// ---------- Safe Static Assets & Explicit HTML Pages ----------
app.use('/assets', express.static(path.join(__dirname, 'assets'), { maxAge: '1d' }));
app.use('/variants', express.static(path.join(__dirname, 'variants'), { maxAge: '1h' }));

app.get('/Garima.png', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(__dirname, 'Garima.png'));
});
app.get('/style.css', (_req, res) => res.sendFile(path.join(__dirname, 'style.css')));
app.get('/main.js', (_req, res) => res.sendFile(path.join(__dirname, 'main.js')));

app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'variant-4-obsidian-signature.html')));
app.get(['/dashboard', '/dashboard.html'], (_req, res) => res.sendFile(path.join(__dirname, 'dashboard.html')));

const PUBLIC_PAGES = [
  'index.html',
  'variant-1-gallery-obsidian.html',
  'variant-2-editorial-parchment.html',
  'variant-3-crimson-cinema.html',
  'variant-4-obsidian-signature.html'
];
for (const page of PUBLIC_PAGES) {
  app.get(`/${page}`, (_req, res) => res.sendFile(path.join(__dirname, page)));
}

// Handle Multer errors cleanly as JSON
app.use((err, _req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Artwork file exceeds the 15 MB limit.' });
  }
  if (err) {
    return res.status(400).json({ error: err.message || 'Upload failed.' });
  }
  next();
});

let httpServer = null;

db.initDb()
  .then(() => {
    httpServer = app.listen(PORT, () => {
      console.log(`[studio] Garima Gupta Studio running at http://localhost:${PORT}`);
      console.log(`[studio] Dashboard available at http://localhost:${PORT}/dashboard.html`);
    });
  })
  .catch((err) => {
    console.error('[fatal] Startup error:', err);
    process.exit(1);
  });

async function shutdown() {
  if (httpServer) httpServer.close();
  await db.closeDb();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
