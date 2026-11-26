# Gartistic — Garima Gupta Fine Art Portfolio & Studio Dashboard

Portfolio and artist studio management platform for **Garima Gupta** (`Garima03835@gmail.com`).

## Features
- **Signature Showcase (`/`):** Three.js WebGL interactive liquid shader canvas (`I | II | III`), GSAP scroll-scrubbed `LIGHT FROM SHADOW` typography, Darkroom Hover-Peek artwork archive, pinned chapter scroll evolution, spotlight collector praise cards, and validated studio inquiry conversion form.
- **Studio Vault Dashboard (`/dashboard.html`):** Session-authenticated portal (`Login ID` + `Password`) for dragging/dropping painting uploads (stored in MongoDB GridFS), curating Featured Hero plates, managing visibility/metadata, and reviewing collector commission inquiries.

## Local Setup
1. Copy `.env.example` to `.env` and fill in your credentials (`MONGODB_URI`, `ADMIN_LOGIN_ID`, `ADMIN_PASSWORD`, `SESSION_SECRET`, optional Gmail `SMTP_USER` / `SMTP_PASS`).
2. Install dependencies and start the server:
   ```bash
   npm install
   npm start
   ```
3. Visit `http://localhost:5500/` and `http://localhost:5500/dashboard.html`.

## Deploying to Render
Includes [`render.yaml`](render.yaml) (`buildCommand: npm install`, `startCommand: npm start`, `/api/health`).
1. In MongoDB Atlas **Network Access**, allow access from Render (`0.0.0.0/0` or Render outbound IPs).
2. Create a Render Web Service or Blueprint connected to this repository.
3. Add environment secrets in Render (`MONGODB_URI`, `ADMIN_LOGIN_ID`, `ADMIN_PASSWORD`, `SMTP_USER`, `SMTP_PASS`).
