# Easy PDF Tools Online (`easypdftoolsonline.com`)

A modern, privacy-first, production-oriented online PDF utility platform built with **React + Vite + Tailwind CSS** on the frontend and **Node.js + Express + MongoDB Atlas** on the backend.

---

## 1. Phase 1 Implemented PDF Tools (All 8 Functional & Tested)

| Route | Tool | Engine & Capabilities |
| :--- | :--- | :--- |
| `/merge-pdf` | **Merge PDF** | Upload multiple PDFs, drag-and-drop reorder, preview page counts, merge losslessly (`pdf-lib`). |
| `/split-pdf` | **Split PDF** | Live page thumbnails (`PDF.js`), extract custom ranges (`1-3, 5, 8-10`) into one PDF or burst into a `.zip` archive (`JSZip`). |
| `/compress-pdf` | **Compress PDF** | Lossless object-stream cleanup or 144/105 DPI visual compression (plus server-side Ghostscript support). Strictly honest size comparison—never claims compression if output is not smaller. |
| `/jpg-to-pdf` | **JPG to PDF** | Convert JPG, PNG, and WebP batches into A4, US Letter, or Fit-to-Image PDFs with orientation and margin controls. |
| `/pdf-to-jpg` | **PDF to JPG** | Render pages at 150, 220, or 300 DPI (`PDF.js`) and download individual JPGs or a complete `.zip` archive. |
| `/rotate-pdf` | **Rotate PDF** | Interactive page thumbnail grid; rotate individual pages or all pages permanently in 90° increments. |
| `/delete-pdf-pages` | **Delete PDF Pages** | Click thumbnails or enter ranges (`2, 4-6`) to remove unwanted pages while preventing empty-document deletion. |
| `/watermark-pdf` | **Watermark PDF** | Stamp custom text with live page-overlay preview, font size, color, opacity, angle, placement (including tiled grid), and page scope. |

> **Roadmap Transparency:** Phase 2 tools (`Word to PDF`, `PDF to Word`, `Protect PDF`, `Unlock PDF`, `Organize PDF`, `PDF Page Numbers`, `PDF to Text`) are clearly badged as **Phase 2 Roadmap** and are not shown as active until implemented and tested.

---

## 2. Project Structure

```text
easypdftoolsonline.com/
├── frontend/                   # React 18 + Vite 6 + Tailwind CSS 4 SPA
│   ├── public/                 # favicon.svg, robots.txt, sitemap.xml
│   ├── src/
│   │   ├── components/         # Header, Footer, ToolCard, FileDropzone, ToolPageLayout, SeoHead, AdSlot
│   │   ├── layouts/            # MainLayout + optional early-access auth modal
│   │   ├── pages/              # HomePage, AllToolsPage, PricingPage, About, Contact, Privacy, Terms, 404
│   │   ├── services/           # pdfEngine.js, pdfPreviewService.js, fileValidation.js, toolsCatalog.js, api.js
│   │   ├── tools/              # 8 dedicated Phase 1 PDF tool workspaces
│   │   └── utils/              # pageRanges.js
│   ├── tests/                  # Automated frontend PDF engine & validator tests
│   └── vercel.json             # Vercel SPA routing & security headers
│
├── backend/                    # Node.js + Express REST API
│   ├── controllers/            # pdfController.js, telemetryController.js
│   ├── middleware/             # uploadMiddleware.js (UUID + magic-byte checks), rateLimiter.js, errorMiddleware.js
│   ├── models/                 # User.js, ProcessingHistory.js, Subscription.js, Usage.js
│   ├── routes/                 # pdfRoutes.js, telemetryRoutes.js
│   ├── services/               # pdfBackendService.js (pdf-lib, Sharp, Ghostscript), r2StorageService.js
│   ├── tests/                  # Automated API, PDF manipulation & security test suite
│   ├── utils/                  # db.js, fileCleanup.js (immediate + 15-min retention sweeper)
│   ├── Dockerfile              # Production image with Ghostscript & LibreOffice pre-installed
│   ├── ecosystem.config.cjs    # PM2 cluster configuration
│   ├── .env.example            # Safe placeholder environment variables
│   ├── app.js
│   └── server.js
│
├── docker-compose.yml          # One-command VPS container deployment
└── .gitignore                  # Excludes .env, node_modules, dist, and temporary uploads
```

---

## 3. Local Development Setup

### Prerequisites
- Node.js `v20+` (tested on `v22.16.0`) and `npm`

### 1. Start the Backend API
```bash
cd backend
npm install
# Edit backend/.env to add your real MONGODB_URI when ready (runs cleanly in stateless mode if left as placeholder)
npm run dev
```
The API starts at `http://localhost:5000` (health check: `http://localhost:5000/api/health`).

### 2. Start the Frontend Web App
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. All 8 PDF tools work immediately—even without MongoDB configured.

### 3. Run Automated Tests
```bash
npm --prefix frontend test
npm --prefix backend test
```

---

## 4. MongoDB Atlas Configuration Guide

1. **Create Cluster:** Sign in at [MongoDB Atlas](https://www.mongodb.com/atlas) and create an M0 (Free) or M10+ cluster.
2. **Create Database User:**
   - Navigate to **Security → Database Access → Add New Database User**.
   - Choose **Password** authentication, assign a strong generated password, and grant **Read and write to any database** (or scoped `readWrite` on `pdf_tools`).
3. **Configure Network Access:**
   - Navigate to **Security → Network Access → Add IP Address**.
   - Add your local development IP and your production VPS static IP address (avoid `0.0.0.0/0` in production).
4. **Configure Connection String:**
   - Click **Connect → Drivers → Node.js** and copy your URI.
   - Paste it into `backend/.env` (which is git-ignored):
     ```env
     MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/pdf_tools?retryWrites=true&w=majority
     ```
   - Restart the backend and verify `"database": { "connected": true, "status": "connected" }` at `GET /api/health`.

---

## 5. Production Deployment

### Frontend → Vercel
1. Import the repository into Vercel and set **Root Directory** to `frontend`.
2. Add Environment Variables in Vercel Project Settings:
   - `VITE_API_BASE_URL=https://api.easypdftoolsonline.com/api`
   - `VITE_SITE_URL=https://easypdftoolsonline.com`
   - `VITE_ADSENSE_ENABLED=false` (enable only after AdSense approval)
3. Deploy. `frontend/vercel.json` automatically configures SPA rewrites, immutable asset caching, and security headers.

### Backend → VPS (DigitalOcean / Hetzner)

#### Option A: Docker Compose (Recommended — includes Ghostscript & LibreOffice)
```bash
cp backend/.env.example backend/.env
# Edit backend/.env: set NODE_ENV=production, MONGODB_URI=..., CLIENT_URL=https://easypdftoolsonline.com
docker compose up -d --build
```
Notice `docker-compose.yml` mounts `/app/uploads` and `/app/temp` on ephemeral `tmpfs` RAM disks for fast I/O and guaranteed non-persistence across restarts.

#### Option B: Bare-Metal Node.js + PM2
```bash
sudo apt update && sudo apt install -y ghostscript libreoffice-writer
cd backend
npm ci --omit=dev
npx pm2 start ecosystem.config.cjs --env production
npx pm2 save && npx pm2 startup
```
Place Nginx or Caddy in front of `127.0.0.1:5000` with HTTPS (Let's Encrypt) and `client_max_body_size 55M;`.

### Optional Cloudflare R2 Temporary Storage
To offload temporary processed outputs to a private Cloudflare R2 bucket with 15-minute signed URLs, update `backend/.env`:
```env
R2_ENABLED=true
R2_ACCOUNT_ID=your_account_id
R2_ACCESS_KEY_ID=your_access_key
R2_SECRET_ACCESS_KEY=your_secret_key
R2_BUCKET_NAME=easypdftools-temp
```
Configure an R2 Object Lifecycle Rule on the bucket to auto-expire objects after 1 day as an additional safeguard.
