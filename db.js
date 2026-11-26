const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { MongoClient, GridFSBucket, ObjectId } = require('mongodb');
const { Readable } = require('node:stream');

const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const LOCAL_DB_PATH = path.join(DATA_DIR, 'studio-db.json');

const DEFAULT_ARTWORKS = [
  {
    title: 'Echoes of Ember',
    category: 'digital',
    mediumShort: 'Digital Pigment',
    mediumFull: 'Digital Synthesis',
    dimensions: '90 × 120 cm',
    year: '2024',
    status: 'Edition 4 / 15',
    badgeShort: 'Edition 4/15',
    price: '',
    story: 'Born during a late-night downpour overlooking empty streets. Electric amber and ochre cut through cold slate shadow.',
    imageUrl: 'https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=900&h=1120&fit=crop&auto=format&q=85',
    mediaId: null,
    featuredHero: true,
    visible: true,
    sortOrder: 1
  },
  {
    title: 'Midnight Cathedral',
    category: 'oil',
    mediumShort: 'Oil on Linen',
    mediumFull: 'Oil & Cold Wax on Linen',
    dimensions: '140 × 180 cm',
    year: '2024',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Fourteen translucent layers of Prussian blue and bone black built over seven weeks so the painting breathes as evening drops.',
    imageUrl: 'https://images.unsplash.com/photo-1549490349-8643362247b5?w=900&h=1120&fit=crop&auto=format&q=85',
    mediaId: null,
    featuredHero: true,
    visible: true,
    sortOrder: 2
  },
  {
    title: 'Neural Bloom',
    category: 'digital',
    mediumShort: 'Digital',
    mediumFull: 'Hand-Overpainted Digital',
    dimensions: '100 × 125 cm',
    year: '2024',
    status: 'Edition 2 / 10',
    badgeShort: 'Edition 2/10',
    price: '',
    story: 'Expressive charcoal and pigment gaze emerging over layered generative warm light textures.',
    imageUrl: 'https://images.unsplash.com/photo-1547891654-e66ed7ebb968?w=900&h=1120&fit=crop&auto=format&q=85',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 3
  },
  {
    title: 'Submerged Light',
    category: 'oil',
    mediumShort: 'Mixed Media',
    mediumFull: 'Mixed Media on Panel',
    dimensions: '110 × 140 cm',
    year: '2023',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Heavy textured paper collage scraped back to reveal warm gilded underpainting beneath gallery spotlights.',
    imageUrl: 'https://images.unsplash.com/photo-1482160549825-59d1b23cb208?w=900&h=1120&fit=crop&auto=format&q=85',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 4
  },
  {
    title: 'The Last Garden',
    category: 'oil',
    mediumShort: 'Oil on Canvas',
    mediumFull: 'Oil on Raw Canvas',
    dimensions: '150 × 190 cm',
    year: '2023',
    status: 'Prints Available',
    badgeShort: 'Print Run',
    price: '',
    story: 'Botanical forms emerging out of soot black and raw umber, sculpted entirely with wide palette knives.',
    imageUrl: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=900&h=1120&fit=crop&auto=format&q=85',
    mediaId: null,
    featuredHero: true,
    visible: true,
    sortOrder: 5
  },
  {
    title: 'Fractured Dusk',
    category: 'digital',
    mediumShort: 'Digital',
    mediumFull: 'Metallic Giclee Print',
    dimensions: '80 × 100 cm',
    year: '2023',
    status: 'Edition 7 / 20',
    badgeShort: 'Edition 7/20',
    price: '',
    story: 'Vertical sweeps of crimson, burnt sienna, and ultramarine sliding across stark archival cotton rag.',
    imageUrl: 'https://images.unsplash.com/photo-1543857778-c4a1a3e0b2eb?w=900&h=1120&fit=crop&auto=format&q=85',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 6
  },
  {
    title: 'Signal Decay',
    category: 'digital',
    mediumShort: 'Digital',
    mediumFull: 'Shader Study & Charcoal',
    dimensions: '95 × 120 cm',
    year: '2022',
    status: 'Edition 1 / 5',
    badgeShort: 'Edition 1/5',
    price: '',
    story: 'Deep woodland shadow trapped mid-transition between digital fluid simulation and classical pigment.',
    imageUrl: 'https://images.unsplash.com/photo-1515405295579-ba7b45403062?w=900&h=1120&fit=crop&auto=format&q=85',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 7
  },
  {
    title: 'Portrait of Rain',
    category: 'oil',
    mediumShort: 'Oil on Linen',
    mediumFull: 'Oil & Charcoal on Linen',
    dimensions: '120 × 150 cm',
    year: '2022',
    status: 'Original Available',
    badgeShort: 'Original',
    price: '',
    story: 'Turpentine washes and raw impasto strokes capturing warm amber light breaking across dark canvas.',
    imageUrl: 'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?w=900&h=1120&fit=crop&auto=format&q=85',
    mediaId: null,
    featuredHero: false,
    visible: true,
    sortOrder: 8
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
  return {
    id,
    title: doc.title || '',
    category: doc.category === 'digital' ? 'digital' : 'oil',
    mediumShort: doc.mediumShort || (doc.category === 'digital' ? 'Digital Pigment' : 'Oil on Linen'),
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
    const count = await col.countDocuments();
    if (count === 0) {
      await col.insertMany(DEFAULT_ARTWORKS.map((a) => ({ ...a, createdAt: now, updatedAt: now })));
    }
    return;
  }

  const db = readLocalDb();
  if (db.artworks.length === 0) {
    db.artworks = DEFAULT_ARTWORKS.map((a, i) => ({
      ...a,
      id: `seed-${i + 1}-${crypto.randomBytes(4).toString('hex')}`,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    }));
    writeLocalDb(db);
  }
}

async function initDb() {
  const uri = (process.env.MONGODB_URI || '').trim();
  const dbName = (process.env.MONGODB_DB_NAME || 'garima_art_studio').trim();

  if (uri) {
    try {
      client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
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
    category: payload.category === 'digital' ? 'digital' : 'oil',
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
