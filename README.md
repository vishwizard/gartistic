# Gartistic — Garima Gupta Fine Art Portfolio & Studio Dashboard

Portfolio and artist studio management platform for **Garima Gupta** (`Garima03835@gmail.com`).

## Architecture
- `public/`: Static frontend served directly by Vercel CDN (`/index.html`, `/dashboard.html`, `/Garima.png`, `/assets/art/works/*`, `/variants/*`).
- `server.js` & `db.js`: Express API backend deployed seamlessly on Vercel Functions (`module.exports = app`), connected to MongoDB Atlas (`garima_art_studio` + GridFS bucket `artwork_images`) and Gmail SMTP.

## Local Development
1. Copy `.env.example` to `.env` and fill in your credentials (`MONGODB_URI`, `ADMIN_LOGIN_ID`, `ADMIN_PASSWORD`, `SESSION_SECRET`, optional `SMTP_USER` / `SMTP_PASS`).
2. Run:
   ```bash
   npm install
   npm start
   ```
3. Open `http://localhost:5500/` and `http://localhost:5500/dashboard.html`.
