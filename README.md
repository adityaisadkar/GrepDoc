# GrepDoc — Semantic Search for PDF Manuals

Upload PDF manuals, automatically extract text (with OCR fallback for scanned pages), generate vector embeddings, and search across them using semantic similarity with AI-powered summaries.

## Architecture

```
frontend/ (React + Vite) ──HTTP──> backend/ (Express + MongoDB Atlas)
```

- **Frontend:** React 19, Vite 8, React Router 7, framer-motion, lucide-react
- **Backend:** Node.js / Express 5, Mongoose, OpenAI (embeddings), Groq (summarization)
- **PDF Pipeline:** pdf-parse → pdf-poppler (rasterize) → Tesseract.js (OCR) → OpenAI embeddings
- **Search:** MongoDB Atlas Vector Search (primary) → text index (fallback) → regex (last resort)

## Prerequisites

- Node.js 20+
- MongoDB Atlas cluster (with Vector Search index)
- OpenAI API key
- Groq API key (free tier works)

## Setup

### 1. Clone and install

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Environment variables

Create `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/grepdoc?retryWrites=true&w=majority
FILE_STORAGE_PATH=./uploads
OPENAI_API_KEY=sk-...
OPENAI_API_KEY_2=sk-...           # fallback (optional)
GROQ_API_KEY=gsk_...
```

The frontend uses `frontend/.env` (already created with dev defaults):

```env
VITE_API_URL=http://localhost:5000
```

### 3. MongoDB Atlas Vector Search Index

Create an index on the `pages` collection named `vector_index`:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 1536,
      "similarity": "cosine"
    }
  ]
}
```

### 4. Run locally

```bash
# Terminal 1 — backend
cd backend && node server.js

# Terminal 2 — frontend
cd frontend && npm run dev
```

Open `http://localhost:5173`.

## Project Structure

```
backend/
  server.js              — Express entry point
  controllers/
    uploadController.js  — PDF upload + processing (OCR, embeddings)
    searchController.js  — Search with vector/fallback + Groq summaries
  models/
    Manual.js            — Mongoose schema for uploaded PDFs
    Page.js              — Mongoose schema for individual pages
  routes/
    manualRoutes.js      — CRUD for manuals + file serving
    searchRoutes.js      — POST /api/search
  Dockerfile             — Render deployment (includes poppler-utils)
  .dockerignore

frontend/
  src/
    api.js               — Shared API config (reads VITE_API_URL)
    pages/
      Upload.jsx         — Multi-file PDF upload
      Library.jsx        — Browse/delete uploaded manuals
      Search.jsx         — Semantic search with AI summaries
    App.jsx              — Router + navigation
  .env                   — VITE_API_URL for dev
  vercel.json            — SPA routing for Vercel
```

## Deployment

### Frontend → Vercel

1. New project → select `frontend/` directory
2. Add env var: `VITE_API_URL=https://your-backend.onrender.com`
3. Deploy (Vite build runs automatically)

### Backend → Render (Docker)

1. New Web Service → "Deploy from Dockerfile"
2. Add env vars: `MONGODB_URI`, `OPENAI_API_KEY`, `OPENAI_API_KEY_2`, `GROQ_API_KEY`
3. Set `FILE_STORAGE_PATH=/data/uploads` (use Render's persistent disk for non-ephemeral storage)

## How It Works

1. **Upload** PDF(s) → saved to disk + `Manual` doc created with status `pending`
2. **Background processing** for each PDF:
   - Extract text layer via pdf-parse
   - Convert pages to PNG via pdf-poppler
   - If text < 20 chars → run Tesseract OCR (with sharp preprocessing)
   - Batch-generate 1536-dim OpenAI embeddings for all pages in **one API call**
   - Save `Page` docs with text + embedding + image path
3. **Search** user query:
   - Embed query via OpenAI
   - MongoDB `$vectorSearch` (Atlas) → returns top 5 pages
   - Fallback chain: text index → regex, if vector search fails
   - Each result summarized by Groq (LLaMA 3.3-70B) in 2-4 sentences
