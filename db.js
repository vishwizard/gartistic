const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { MongoClient, GridFSBucket, ObjectId } = require('mongodb');
const { Readable } = require('node:stream');

const DATA_DIR = process.env.VERCEL ? path.join(os.tmpdir(), 'gartistic-data') : path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const LOCAL_DB_PATH = path.join(DATA_DIR, 'studio-db.json');

function normalizeCategory(cat) {
  if (cat === 'sketch') return 'sketch';
  if (cat === 'digital') return 'digital';
  return 'oil';
}

const DEFAULT_ARTWORKS = [
  {
    title: 'Tandav of Devotion',
    category: 'oil',
    mediumShort: 'Acrylic on Canvas',
    mediumFull: 'Acrylic & Gold Glaze on Canvas',
    dimensions: '90 × 120 cm',
    year: '2025',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Signed canvas capturing Shiva and Shakti suspended inside sunlit golden ochre washes and midnight cobalt rhythm.',
    imageUrl: 'assets/art/works/shiva-shakti-tandav.jpg',
    mediaId: null,
    featuredHero: true,
    visible: true,
    sortOrder: 1
  },
  {
    title: 'Prismatic Stallion',
    category: 'oil',
    mediumShort: 'Impasto on Canvas',
    mediumFull: 'Acrylic Impasto on Obsidian Canvas',
    dimensions: '80 × 100 cm',
    year: '2025',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Electric magenta, turquoise, and cadmium palette-knife strokes breaking forward out of pure obsidian blackness.',
    imageUrl: 'assets/art/works/prismatic-stallion.jpg',
    mediaId: null,
    featuredHero: true,
    visible: true,
    sortOrder: 2
  },
  {
    title: 'Cobalt Awakening',
    category: 'oil',
    mediumShort: 'Oil & Acrylic',
    mediumFull: 'Textured Acrylic & Oil on Canvas',
    dimensions: '85 × 125 cm',
    year: '2025',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Serene indigo and ultramarine meditation warmed by saffron bursts and a golden lotus resting across closed eyes.',
    imageUrl: 'assets/art/works/cobalt-buddha.jpg',
    mediaId: null,
    featuredHero: true,
    visible: true,
    sortOrder: 3
  },
  {
    title: 'Raas & Lotus',
    category: 'oil',
    mediumShort: 'Acrylic on Canvas',
    mediumFull: 'Acrylic & Gold Detail on Canvas',
    dimensions: '110 × 85 cm',
    year: '2025',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Radha drawing melody from the bamboo flute beside Krishna amidst unfolding pink lotuses and an iridescent peacock feather.',
    imageUrl: 'assets/art/works/radha-krishna-lotus.jpg',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 4
  },
  {
    title: 'Flute of Vrindavan',
    category: 'sketch',
    mediumShort: 'Graphite & Charcoal',
    mediumFull: 'Graphite & Charcoal on Heavy Grain Canvas',
    dimensions: '90 × 90 cm',
    year: '2024',
    status: 'Prints Available',
    badgeShort: 'Print Run',
    price: '',
    story: 'High-contrast monochrome portrait balancing velvet charcoal shadows with finely shaded silver ornaments and peacock crown.',
    imageUrl: 'assets/art/works/krishna-flute-graphite.jpg',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 5
  },
  {
    title: 'Sanctum Mandala',
    category: 'oil',
    mediumShort: 'Folk Acrylic',
    mediumFull: 'Traditional Folk Acrylic on Canvas',
    dimensions: '80 × 120 cm',
    year: '2024',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Symmetrical celestial medallion framed in emerald flora and saffron twin swans inspired by classical Indian mural craft.',
    imageUrl: 'assets/art/works/sanctum-mandala.jpg',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 6
  },
  {
    title: 'Amber Current',
    category: 'oil',
    mediumShort: 'Acrylic on Canvas',
    mediumFull: 'Modernist Acrylic on Stretched Canvas',
    dimensions: '80 × 120 cm',
    year: '2024',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Sculptural ribboned contours of ochre, burnt sienna, and sky blue sweeping through quiet velocity.',
    imageUrl: 'assets/art/works/amber-current-horse.jpg',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 7
  },
  {
    title: 'Cobblestone Archway',
    category: 'sketch',
    mediumShort: 'Pen & Ink',
    mediumFull: 'Archival Fineliner Pen & Ink on Canvas',
    dimensions: '85 × 125 cm',
    year: '2024',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Dense architectural cross-hatching tracing arched ironwork, stone bridges, and bare winter branches in stark black and ivory.',
    imageUrl: 'assets/art/works/cobblestone-archway-ink.jpg',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 8
  },
  {
    title: 'Cumberland Skyline',
    category: 'sketch',
    mediumShort: 'Architectural Ink',
    mediumFull: 'Architectural Pen & Ink on Wide Canvas',
    dimensions: '120 × 80 cm',
    year: '2024',
    status: 'Prints Available',
    badgeShort: 'Print Run',
    price: '',
    story: 'Precision linework study of geometric glass towers and riverfront ripples rendered stroke-by-stroke without colour.',
    imageUrl: 'assets/art/works/cumberland-skyline-ink.jpg',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 9
  },
  {
    title: 'Saffron Sanctity',
    category: 'oil',
    mediumShort: 'Oil & Gold Accent',
    mediumFull: 'Figurative Oil & Acrylic on Canvas',
    dimensions: '95 × 140 cm',
    year: '2024',
    status: 'Original Study',
    badgeShort: 'Studio Study',
    price: '',
    story: 'Enthroned figurative portrait studying heavy luminous saffron folds, carved gilt relief, and deep carmine velvet drapery.',
    imageUrl: 'assets/art/works/saffron-sanctity.jpg',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 10
  },
  {
    title: 'Solar Magnolia',
    category: 'oil',
    mediumShort: 'Botanical Acrylic',
    mediumFull: 'Acrylic Colour-Field & Ink on Canvas',
    dimensions: '80 × 120 cm',
    year: '2025',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Crisp botanical ink petals floating across geometric planes of turquoise sky, sun yellow, and coral.',
    imageUrl: 'assets/art/works/solar-magnolia.jpg',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 11
  }
];

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(plain, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(String(plain), salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function formatMeta(doc) {
  return [doc.mediumFull || doc.mediumShort, doc.dimensions, doc.year].filter(Boolean).join(' · ');
}

function normalizeArtwork(doc) {
  const id = String(doc._id || doc.id);
  const category = normalizeCategory(doc.category);
  const fallbackMedium = category === 'sketch' ? 'Pen & Ink / Graphite' : (category === 'digital' ? 'Digital Pigment' : 'Acrylic & Oil on Canvas');
  return {
    id,
    title: doc.title || '',
    category,
    mediumShort: doc.mediumShort || fallbackMedium,
    mediumFull: doc.mediumFull || doc.mediumShort || '',
    dimensions: doc.dimensions || '',
    year: doc.year || '',
    status: doc.status || 'Original Available',
    badgeShort: doc.badgeShort || doc.status || 'Original',
    price: doc.price || '',
    story: doc.story || '',
    imageUrl: doc.imageUrl || '',
    mediaId: doc.mediaId || null,
    featuredHero: Boolean(doc.featuredHero),
    visible: doc.visible !== false,
    sortOrder: Number.isFinite(doc.sortOrder) ? doc.sortOrder : 100,
    metaLine: formatMeta(doc),
    createdAt: doc.createdAt || new Date().toISOString(),
    updatedAt: doc.updatedAt || new Date().toISOString()
  };
}

function normalizeInquiry(doc) {
  return {
    id: String(doc._id || doc.id),
    inquiryType: doc.inquiryType || 'Custom Commission',
    name: doc.name || '',
    email: doc.email || '',
    subject: doc.subject || '',
    message: doc.message || '',
    status: doc.status || 'new',
    emailSent: Boolean(doc.emailSent),
    createdAt: doc.createdAt || new Date().toISOString()
  };
}

let mode = 'local';
let client = null;
let mongoDb = null;
let bucket = null;
let lastDbError = null;

function ensureLocalStorage() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    const initial = { users: [], artworks: [], inquiries: [] };
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
  }
}

function readLocalDb() {
  ensureLocalStorage();
  try {
    const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      artworks: Array.isArray(parsed.artworks) ? parsed.artworks : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : []
    };
  } catch {
    return { users: [], artworks: [], inquiries: [] };
  }
}

function writeLocalDb(data) {
  ensureLocalStorage();
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

async function seedAdminUser(envLogin, envPassword) {
  const loginId = (envLogin || 'garima').trim().toLowerCase();
  const password = envPassword || 'StudioGarima@2026';

  if (mode === 'mongodb') {
    const users = mongoDb.collection('users');
    const count = await users.countDocuments();
    if (count === 0) {
      await users.insertOne({
        loginId,
        displayName: 'Garima Gupta',
        passwordHash: hashPassword(password),
        credentialsSource: 'env',
        createdAt: new Date()
      });
    } else {
      const envUser = await users.findOne({ credentialsSource: 'env' });
      if (envUser && (envUser.loginId !== loginId || (process.env.ADMIN_PASSWORD && !verifyPassword(password, envUser.passwordHash)))) {
        await users.updateOne(
          { _id: envUser._id },
          { $set: { loginId, passwordHash: hashPassword(password), updatedAt: new Date() } }
        );
      }
    }
    return;
  }

  const db = readLocalDb();
  if (db.users.length === 0) {
    db.users.push({
      id: crypto.randomBytes(8).toString('hex'),
      loginId,
      displayName: 'Garima Gupta',
      passwordHash: hashPassword(password),
      credentialsSource: 'env',
      createdAt: new Date().toISOString()
    });
    writeLocalDb(db);
  } else {
    const idx = db.users.findIndex((u) => u.credentialsSource === 'env');
    if (idx !== -1 && (db.users[idx].loginId !== loginId || (process.env.ADMIN_PASSWORD && !verifyPassword(password, db.users[idx].passwordHash)))) {
      db.users[idx].loginId = loginId;
      db.users[idx].passwordHash = hashPassword(password);
      db.users[idx].updatedAt = new Date().toISOString();
      writeLocalDb(db);
    }
  }
}

async function seedInitialArtworks() {
  const now = new Date();
  if (mode === 'mongodb') {
    const col = mongoDb.collection('artworks');
    const docs = await col.find({}, { projection: { imageUrl: 1, mediaId: 1 } }).toArray();
    const onlyStockUnsplash = docs.length > 0 && docs.every((d) => !d.mediaId && String(d.imageUrl || '').includes('images.unsplash.com'));
    if (docs.length === 0 || onlyStockUnsplash) {
      if (onlyStockUnsplash) await col.deleteMany({});
      await col.insertMany(DEFAULT_ARTWORKS.map((a) => ({ ...a, createdAt: now, updatedAt: now })));
    }
    return;
  }

  const db = readLocalDb();
  const onlyStockLocal = db.artworks.length > 0 && db.artworks.every((d) => !d.mediaId && String(d.imageUrl || '').includes('images.unsplash.com'));
  if (db.artworks.length === 0 || onlyStockLocal) {
    db.artworks = DEFAULT_ARTWORKS.map((a, i) => ({
      ...a,
      id: `seed-${i + 1}-${crypto.randomBytes(4).toString('hex')}`,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    }));
    writeLocalDb(db);
  }
}

let initPromise = null;

async function initDb() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const uri = (process.env.MONGODB_URI || '').trim();
    const dbName = (process.env.MONGODB_DB_NAME || 'garima_art_studio').trim();

    if (uri) {
      try {
        client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 });
        await client.connect();
        mongoDb = client.db(dbName);
        bucket = new GridFSBucket(mongoDb, { bucketName: 'artwork_images' });
        await mongoDb.collection('users').createIndex({ loginId: 1 }, { unique: true });
        await mongoDb.collection('artworks').createIndex({ sortOrder: 1, createdAt: -1 });
        await mongoDb.collection('inquiries').createIndex({ createdAt: -1 });
        mode = 'mongodb';
        lastDbError = null;
        console.log(`[db] Connected to MongoDB (${dbName}) with GridFS bucket "artwork_images"`);
      } catch (err) {
        lastDbError = err.message;
        mode = 'local';
        console.warn(`[db] MongoDB connection failed (${err.message}). Using local JSON store in ./data/studio-db.json`);
      }
    } else {
      mode = 'local';
      console.log('[db] MONGODB_URI not set — running with local JSON store in ./data/studio-db.json');
    }

    await seedAdminUser(process.env.ADMIN_LOGIN_ID, process.env.ADMIN_PASSWORD);
    await seedInitialArtworks();
  })();
  return initPromise;
}

function getStatus() {
  return {
    mode,
    mongodbConfigured: Boolean((process.env.MONGODB_URI || '').trim()),
    dbName: (process.env.MONGODB_DB_NAME || 'garima_art_studio').trim(),
    dbError: lastDbError,
    smtpConfigured: Boolean((process.env.SMTP_USER || '').trim() && (process.env.SMTP_PASS || '').trim())
  };
}

async function getUserByLoginId(loginId) {
  const id = String(loginId || '').trim().toLowerCase();
  if (mode === 'mongodb') {
    return mongoDb.collection('users').findOne({ loginId: id });
  }
  const db = readLocalDb();
  return db.users.find((u) => u.loginId === id) || null;
}

async function updateUserCredentials(currentLoginId, { newLoginId, newPassword }) {
  const currentId = String(currentLoginId || '').trim().toLowerCase();
  const nextId = String(newLoginId || currentId).trim().toLowerCase();
  const patch = { loginId: nextId, credentialsSource: 'dashboard', updatedAt: new Date() };
  if (newPassword) {
    patch.passwordHash = hashPassword(newPassword);
  }

  if (mode === 'mongodb') {
    await mongoDb.collection('users').updateOne({ loginId: currentId }, { $set: patch });
    return getUserByLoginId(nextId);
  }

  const db = readLocalDb();
  const user = db.users.find((u) => u.loginId === currentId);
  if (!user) return null;
  Object.assign(user, patch, { updatedAt: new Date().toISOString() });
  writeLocalDb(db);
  return user;
}

async function listArtworks({ includeHidden = false } = {}) {
  const query = includeHidden ? {} : { visible: { $ne: false } };
  if (mode === 'mongodb') {
    const rows = await mongoDb.collection('artworks').find(query).sort({ sortOrder: 1, createdAt: -1 }).toArray();
    return rows.map(normalizeArtwork);
  }

  const db = readLocalDb();
  return db.artworks
    .filter((a) => includeHidden || a.visible !== false)
    .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100) || new Date(b.createdAt) - new Date(a.createdAt))
    .map(normalizeArtwork);
}

async function getArtworkById(id) {
  if (mode === 'mongodb') {
    if (!ObjectId.isValid(id)) return null;
    const doc = await mongoDb.collection('artworks').findOne({ _id: new ObjectId(id) });
    return doc ? normalizeArtwork(doc) : null;
  }
  const db = readLocalDb();
  const doc = db.artworks.find((a) => String(a.id) === String(id));
  return doc ? normalizeArtwork(doc) : null;
}

async function createArtwork(payload) {
  const now = new Date();
  const doc = {
    title: payload.title,
    category: normalizeCategory(payload.category),
    mediumShort: payload.mediumShort,
    mediumFull: payload.mediumFull,
    dimensions: payload.dimensions,
    year: payload.year,
    status: payload.status,
    badgeShort: payload.badgeShort,
    price: payload.price || '',
    story: payload.story,
    imageUrl: payload.imageUrl,
    mediaId: payload.mediaId || null,
    featuredHero: Boolean(payload.featuredHero),
    visible: payload.visible !== false,
    sortOrder: Number.isFinite(payload.sortOrder) ? payload.sortOrder : 0,
    createdAt: mode === 'mongodb' ? now : now.toISOString(),
    updatedAt: mode === 'mongodb' ? now : now.toISOString()
  };

  if (mode === 'mongodb') {
    const res = await mongoDb.collection('artworks').insertOne(doc);
    return normalizeArtwork({ ...doc, _id: res.insertedId });
  }

  const db = readLocalDb();
  const created = { ...doc, id: `art-${crypto.randomBytes(6).toString('hex')}` };
  db.artworks.unshift(created);
  writeLocalDb(db);
  return normalizeArtwork(created);
}

async function updateArtwork(id, patch) {
  const now = new Date();
  const updates = { ...patch, updatedAt: mode === 'mongodb' ? now : now.toISOString() };

  if (mode === 'mongodb') {
    if (!ObjectId.isValid(id)) return null;
    const res = await mongoDb.collection('artworks').findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updates },
      { returnDocument: 'after' }
    );
    return res ? normalizeArtwork(res) : null;
  }

  const db = readLocalDb();
  const idx = db.artworks.findIndex((a) => String(a.id) === String(id));
  if (idx === -1) return null;
  Object.assign(db.artworks[idx], updates);
  writeLocalDb(db);
  return normalizeArtwork(db.artworks[idx]);
}

async function deleteMediaFile(mediaId) {
  if (!mediaId) return;
  if (mode === 'mongodb') {
    if (ObjectId.isValid(mediaId)) {
      try { await bucket.delete(new ObjectId(mediaId)); } catch {}
    }
    return;
  }
  const safeName = path.basename(String(mediaId));
  const target = path.join(UPLOAD_DIR, safeName);
  if (target.startsWith(UPLOAD_DIR) && fs.existsSync(target)) {
    try { fs.unlinkSync(target); } catch {}
  }
}

async function deleteArtwork(id) {
  const existing = await getArtworkById(id);
  if (!existing) return false;

  if (mode === 'mongodb') {
    if (!ObjectId.isValid(id)) return false;
    await mongoDb.collection('artworks').deleteOne({ _id: new ObjectId(id) });
  } else {
    const db = readLocalDb();
    db.artworks = db.artworks.filter((a) => String(a.id) !== String(id));
    writeLocalDb(db);
  }

  if (existing.mediaId) {
    await deleteMediaFile(existing.mediaId);
  }
  return true;
}

async function saveMediaFile(buffer, originalName, mimeType) {
  if (mode === 'mongodb') {
    const filename = `${Date.now()}-${path.basename(originalName || 'artwork').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const uploadStream = bucket.openUploadStream(filename, { metadata: { contentType: mimeType } });
    await new Promise((resolve, reject) => {
      Readable.from(buffer).pipe(uploadStream).on('error', reject).on('finish', resolve);
    });
    const mediaId = String(uploadStream.id);
    return { mediaId, imageUrl: `/api/media/${mediaId}` };
  }

  ensureLocalStorage();
  const extMap = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
  const ext = extMap[mimeType] || '.png';
  const mediaId = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, mediaId), buffer);
  return { mediaId, imageUrl: `/api/media/${mediaId}` };
}

async function getMediaStream(mediaId) {
  if (mode === 'mongodb') {
    if (!ObjectId.isValid(mediaId)) return null;
    const oid = new ObjectId(mediaId);
    const files = await mongoDb.collection('artwork_images.files').find({ _id: oid }).toArray();
    if (!files.length) return null;
    const contentType = files[0].metadata?.contentType || 'application/octet-stream';
    return { stream: bucket.openDownloadStream(oid), contentType };
  }

  const safeName = path.basename(String(mediaId));
  if (safeName !== mediaId || !/^[a-zA-Z0-9._-]+$/.test(safeName)) return null;
  const target = path.join(UPLOAD_DIR, safeName);
  if (!target.startsWith(UPLOAD_DIR) || !fs.existsSync(target)) return null;
  const ext = path.extname(safeName).toLowerCase();
  const mime = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' }[ext] || 'application/octet-stream';
  return { stream: fs.createReadStream(target), contentType: mime };
}

async function createInquiry(payload) {
  const now = new Date();
  const doc = {
    inquiryType: payload.inquiryType || 'Custom Commission',
    name: payload.name,
    email: payload.email,
    subject: payload.subject,
    message: payload.message,
    status: 'new',
    emailSent: Boolean(payload.emailSent),
    createdAt: mode === 'mongodb' ? now : now.toISOString()
  };

  if (mode === 'mongodb') {
    const res = await mongoDb.collection('inquiries').insertOne(doc);
    return normalizeInquiry({ ...doc, _id: res.insertedId });
  }

  const db = readLocalDb();
  const item = { ...doc, id: `inq-${crypto.randomBytes(6).toString('hex')}` };
  db.inquiries.unshift(item);
  writeLocalDb(db);
  return normalizeInquiry(item);
}

async function listInquiries() {
  if (mode === 'mongodb') {
    const rows = await mongoDb.collection('inquiries').find({}).sort({ createdAt: -1 }).toArray();
    return rows.map(normalizeInquiry);
  }
  const db = readLocalDb();
  return db.inquiries
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(normalizeInquiry);
}

async function updateInquiryStatus(id, status) {
  const valid = ['new', 'replied', 'archived'].includes(status) ? status : 'new';
  if (mode === 'mongodb') {
    if (!ObjectId.isValid(id)) return null;
    const res = await mongoDb.collection('inquiries').findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { status: valid } },
      { returnDocument: 'after' }
    );
    return res ? normalizeInquiry(res) : null;
  }
  const db = readLocalDb();
  const item = db.inquiries.find((i) => String(i.id) === String(id));
  if (!item) return null;
  item.status = valid;
  writeLocalDb(db);
  return normalizeInquiry(item);
}

async function deleteInquiry(id) {
  if (mode === 'mongodb') {
    if (!ObjectId.isValid(id)) return false;
    const res = await mongoDb.collection('inquiries').deleteOne({ _id: new ObjectId(id) });
    return res.deletedCount > 0;
  }
  const db = readLocalDb();
  const before = db.inquiries.length;
  db.inquiries = db.inquiries.filter((i) => String(i.id) !== String(id));
  writeLocalDb(db);
  return db.inquiries.length < before;
}

async function closeDb() {
  if (client) {
    try { await client.close(); } catch {}
    client = null;
  }
}

module.exports = {
  initDb,
  closeDb,
  getStatus,
  verifyPassword,
  getUserByLoginId,
  updateUserCredentials,
  listArtworks,
  getArtworkById,
  createArtwork,
  updateArtwork,
  deleteArtwork,
  saveMediaFile,
  deleteMediaFile,
  getMediaStream,
  createInquiry,
  listInquiries,
  updateInquiryStatus,
  deleteInquiry
};
