# LexiVault – AI Legal Document Assistant

LexiVault is a full-stack legal document analysis assistant combining a **Next.js (React, TypeScript, Tailwind CSS, Recharts, Lucide)** interface with a **Python FastAPI + scikit-learn + PyMuPDF** NLP backend.

> **Privacy first:** All uploaded documents are processed strictly **in memory**. No document text or user queries are written to disk or logged on the server.
>
> **Legal notice:** Statistical NLP output is not legal advice. **Text similarity does NOT establish legal equivalence.**

---

## Implemented NLP Algorithms

### 1. TF-IDF (`scikit-learn` `TfidfVectorizer`)
- Extracts top weighted unigram and bigram **keywords** (with normalized scores and page references).
- Ranks sentences to build a concise **extractive summary**, preserved in original reading order with page numbers.
- Detects and highlights important **legal terms** (`termination`, `liability`, `confidentiality`, `indemnification`, `breach`, `arbitration`, `governing law`, `security deposit`, `force majeure`, etc.) with counts and page references.

### 2. Cosine Similarity (`scikit-learn` `cosine_similarity` over TF-IDF vectors)
- **Document comparison:** Computes a text similarity percentage (`cos(θ) × 100%`), shared keyword weights, distinct terms, and side-by-side matching passage pairs with page references.
- **Question-based passage retrieval:** Vectorizes user questions against document passages and returns top matching excerpts with similarity scores and clickable page references.

---

## Project Structure

```text
Ai Legal dox assi/
├── backend/                  # FastAPI + scikit-learn + PyMuPDF NLP API
│   ├── app/
│   │   ├── main.py           # REST API endpoints & privacy-safe logging
│   │   ├── extractor.py      # In-memory PDF (PyMuPDF) & TXT extraction
│   │   └── nlp.py            # TF-IDF & Cosine Similarity algorithms
│   ├── requirements.txt
│   ├── .env.example
│   └── test_smoke.py         # Automated endpoint & error-handling tests
├── frontend/                 # Next.js (App Router, TypeScript, Tailwind, Recharts)
│   ├── src/
│   │   ├── app/              # Layout, global theme tokens, page entry
│   │   ├── components/       # DocumentViewer, AnalyzePanel, CompareView, QueryPanel, ui/
│   │   └── lib/              # Typed API client, types, built-in sample documents
│   ├── package.json
│   └── .env.example
└── legal-ai-project/         # Original Flask/HTML starter preserved untouched
```

---

## Setup & Run Instructions

### Prerequisites
- **Python 3.10+** (verified on Python 3.14)
- **Node.js 18+** & **npm**

### 1. Start the FastAPI Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- Health check: `http://localhost:8000/health`
- Interactive OpenAPI docs: `http://localhost:8000/docs`

*(Optional)* Copy `backend/.env.example` to `backend/.env` if your frontend runs on a different origin.

### 2. Start the Next.js Frontend

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

*(Optional)* Copy `frontend/.env.example` to `frontend/.env.local` to customize `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:8000`).

Open `http://localhost:3000` in your browser.

---

## API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health check |
| `POST` | `/api/analyze` | Multipart `file` (`.pdf` / `.txt`) → TF-IDF summary, keywords, legal terms, page-indexed text |
| `POST` | `/api/compare` | Multipart `file_a`, `file_b` → Cosine similarity %, shared/unique terms, matching passages, legal equivalence disclaimer |
| `POST` | `/api/query` | Multipart `file` + form `question` → Top matching passages ranked by cosine similarity with page references |

### Error Handling
- `400`: Empty file, invalid/corrupted PDF, password-protected PDF, or blank/oversized question.
- `413`: File exceeds 10 MB upload limit.
- `415`: Unsupported file type (only `.pdf` and `.txt` are accepted).
- `422`: Image-only/scanned PDF with no extractable text or whitespace-only TXT file.

---

## Running Backend Tests

```powershell
cd backend
.venv\Scripts\python.exe -m pytest test_smoke.py
```

*(Note: `httpx` and `pytest` are only needed if you run the test suite.)*
