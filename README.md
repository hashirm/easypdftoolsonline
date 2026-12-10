# Easy PDF Tools Online (`easypdftoolsonline.com`)

A modern, privacy-first, production-oriented online PDF utility platform built with **React + Vite + Tailwind CSS** on the frontend and **Node.js + Express + MongoDB Atlas** on the backend.

---

## 1. Complete 20-Tool PDF & AI Suite (All Functional & Tested)

### Phase 1: Essential PDF Tools (8 Tools)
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

### Phase 2: Document Conversion, Security & Advanced Organization (7 Tools)
| Route | Tool | Engine & Capabilities |
| :--- | :--- | :--- |
| `/word-to-pdf` | **Word to PDF** | Convert `.docx` and `.doc` files into print-ready PDFs via server-side headless **LibreOffice Writer** (isolated per-job profile) with automatic built-in OOXML `.docx` layout fallback. |
| `/pdf-to-word` | **PDF to Word** | Reconstruct headings, paragraphs, font sizes, bold/italic styles, indentation, and page dimensions from selectable PDFs into genuine editable `.docx` files, with transparent scanned-page snapshot handling. |
| `/protect-pdf` | **Protect PDF** | Encrypt PDF files locally with ISO 32000-1 **128-bit AES (`AESV2`)** open and owner password protection plus granular printing, copying, and modification permissions (`pdfCrypto.js`). |
| `/unlock-pdf` | **Unlock PDF** | Cryptographically verify user or owner passwords (supporting RC4-40/128, AES-128, and AES-256 Revision 5/6) to unlock PDFs when explicitly authorized—never bypasses access controls without valid credentials. |
| `/organize-pdf` | **Organize PDF** | All-in-one visual workspace to drag-and-drop reorder pages, rotate 90°, duplicate pages, insert blank pages, append pages from additional PDFs, and delete unwanted pages. |
| `/pdf-page-numbers` | **PDF Page Numbers** | Stamp customizable header or footer page numbers across 6 positions with live preview, format templates (`Page 1 of N`, `1 / N`, `1`), font/color controls, starting number, and cover-page skipping. |
| `/pdf-to-text` | **PDF to Text** | Extract UTF-8 selectable plain text with geometric line/paragraph ordering, custom page ranges, word/character counts, one-click clipboard copy, and `.txt` download. |

### AI Powered PDF Tools (5 Tools + `/ai-tools` Hub)
| Route | Tool | Engine & Capabilities |
| :--- | :--- | :--- |
| `/ai-pdf-summarizer` | **AI PDF Summarizer** | Summarize long PDF reports, papers, and contracts into Executive Overviews, Bullet Takeaways, Section Breakdowns, or Study Notes with `[Page X]` citations (Google Gemini Serverless `/api/ai` + built-in local TF-IDF extractive NLP fallback). Export to `.pdf`, `.docx`, or `.txt`. |
| `/chat-with-pdf` | **Chat with PDF** | Multi-turn interactive Q&A over any PDF using local BM25 page retrieval + Google Gemini AI (with local passage-retrieval fallback), `[Page X]` citations, and transcript `.txt` export. |
| `/pdf-translator` | **PDF Translator** | Translate PDF content across 25+ languages with side-by-side verification and full Unicode `.docx`, `.txt`, and `.pdf` downloads. |
| `/ai-ocr` | **AI OCR** | Extract editable text from scanned PDFs, receipts, and faxes via multimodal Gemini Vision AI or offline-capable Browser Tesseract WebAssembly OCR, with `.docx` and `.txt` export. |
| `/pdf-to-excel` | **PDF to Excel** | Detect rows and columns in PDF financial statements, invoices, and tables locally in your browser (with optional AI column structuring), preview live worksheet tabs, and export formula-ready `.xlsx` workbooks or `.csv` files. |

---

## 2. Project Structure

```text
easypdftoolsonline.com/
├── frontend/                   # React 18 + Vite 6 + Tailwind CSS 4 SPA
│   ├── public/                 # favicon.svg, robots.txt, sitemap.xml (all 15 tool routes)
│   ├── src/
│   │   ├── components/         # Header, Footer, ToolCard, FileDropzone, ToolPageLayout, SeoHead, AdSlot
│   │   ├── layouts/            # MainLayout + optional early-access auth modal
│   │   ├── pages/              # HomePage, AllToolsPage, PricingPage, About, Contact, Privacy, Terms, 404
│   │   ├── services/           # pdfEngine.js, pdfPreviewService.js, fileValidation.js, toolsCatalog.js, api.js
│   │   ├── tools/              # 15 dedicated Phase 1 & Phase 2 PDF tool workspaces
│   │   └── utils/              # pageRanges.js, pdfCrypto.js (AES-128/256), docxEngine.js (OOXML <-> PDF)
│   ├── tests/                  # Automated frontend PDF/DOCX/AES engine & validator tests
│   └── vercel.json             # Vercel SPA routing & security headers
│
├── backend/                    # Node.js + Express REST API
│   ├── controllers/            # pdfController.js (14 REST endpoints), telemetryController.js
│   ├── middleware/             # uploadMiddleware.js (UUID + PDF/Image/Word magic-byte checks), rateLimiter.js
│   ├── models/                 # User.js, ProcessingHistory.js, Subscription.js, Usage.js
│   ├── routes/                 # pdfRoutes.js, telemetryRoutes.js
│   ├── services/               # pdfBackendService.js (pdf-lib, Sharp, Ghostscript, LibreOffice), r2StorageService.js
│   ├── tests/                  # Automated API, PDF/Word/AES manipulation & security test suite
│   ├── utils/                  # db.js, fileCleanup.js, pdfCrypto.js, docxEngine.js
│   ├── Dockerfile              # Production image with Ghostscript, LibreOffice Writer, QPDF & Poppler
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
Open `http://localhost:5173` in your browser. All 15 PDF tools work immediately—even without MongoDB configured.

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

### Frontend → Vercel (Supports Both `$0` Frontend-Only Mode & Full-Stack Mode)
1. Import the repository into Vercel and set **Root Directory** to `frontend`.
2. Add Environment Variables in Vercel Project Settings:
   - **For `$0` Frontend-Only Launch (No VPS needed):**
     - `VITE_SITE_URL=https://easypdftoolsonline.com`
     - `GEMINI_API_KEY=your_free_google_ai_studio_key` *(powers Vercel's free `/api/ai` Serverless Function for AI Summarizer, Chat, Translator & Vision OCR — get a free key at [Google AI Studio](https://aistudio.google.com/app/apikey))*
     - `VITE_ADSENSE_ENABLED=false` (enable only after AdSense approval)
     - *(Leave `VITE_API_BASE_URL` unset! All 15 PDF tools—including in-browser `.docx` Word-to-PDF—will automatically execute 100% client-side with zero dead `/api` calls, and Contact Us will use direct `mailto:` or optional `VITE_CONTACT_FORM_ENDPOINT` such as a free Formspree URL.)*
   - **When Upgrading Later to Full-Stack VPS Mode:**
     - Add `VITE_API_BASE_URL=https://api.easypdftoolsonline.com/api`
3. Deploy. `frontend/vercel.json` automatically configures SPA rewrites, `/ads.txt` passthrough, immutable asset caching, and security headers.

### Backend → VPS (DigitalOcean / Hetzner)

#### Option A: Docker Compose (Recommended — includes Ghostscript, LibreOffice Writer, QPDF & Poppler)
```bash
cp backend/.env.example backend/.env
# Edit backend/.env: set NODE_ENV=production, MONGODB_URI=..., CLIENT_URL=https://easypdftoolsonline.com
docker compose up -d --build
```
Notice `docker-compose.yml` mounts `/app/uploads` and `/app/temp` on ephemeral `tmpfs` RAM disks for fast I/O and guaranteed non-persistence across restarts.

#### Option B: Bare-Metal Node.js + PM2
```bash
sudo apt update && sudo apt install -y ghostscript libreoffice-writer qpdf poppler-utils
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

---

## 6. Google AdSense Monetization Checklist

The platform is pre-wired with policy-compliant AdSense support (`AdSenseScriptLoader`, `<ins class="adsbygoogle">` slots in `AdSlot.jsx`, `public/ads.txt`, cookie consent with non-personalized ad fallback, rich editorial tool guides, `/guides` tutorials hub, and required Privacy Policy opt-out disclosures).

1. **Deploy & Index First:**
   - Deploy on your custom top-level domain (`https://easypdftoolsonline.com`) and submit `https://easypdftoolsonline.com/sitemap.xml` in **Google Search Console**.
2. **Submit Site for AdSense Review:**
   - Create your account at [Google AdSense](https://adsense.google.com/) and copy your Publisher ID (`ca-pub-XXXXXXXXXXXXXXXX`).
   - In Vercel Environment Variables, set:
     ```env
     VITE_ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXXXXXXXX
     VITE_ADSENSE_ENABLED=false
     ```
     *(Keeping `VITE_ADSENSE_ENABLED=false` during review automatically injects Google's verification `<meta name="google-adsense-account">` tag and `adsbygoogle.js` script without rendering blank ad slots before approval.)*
   - Uncomment the line in `frontend/public/ads.txt` and replace `pub-0000000000000000` with your real `pub-XXXXXXXXXXXXXXXX` ID, then redeploy.
3. **Enable EEA / UK Consent (GDPR CMP):**
   - Inside your AdSense dashboard, navigate to **Privacy & messaging → European regulations** and turn on Google's built-in certified TCF v2.2 consent message.
4. **Activate Live Ad Units After Approval:**
   - Create a responsive Display Ad Unit in AdSense, copy its numeric slot ID, and update Vercel Environment Variables:
     ```env
     VITE_ADSENSE_ENABLED=true
     VITE_ADSENSE_DEFAULT_SLOT=1234567890
     ```
   - Redeploy to begin serving live ads cleanly below tool workspaces.
