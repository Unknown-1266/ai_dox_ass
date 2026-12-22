"""FastAPI backend for LexiVault – AI Legal Document Assistant.

Privacy design:
- All uploaded PDF/TXT files are read strictly into memory and discarded after the response.
- Request bodies, extracted document text, and user questions are never written to logs.
"""

from __future__ import annotations

import logging
import os

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.extractor import DocumentExtractionError, extract_document_bytes
from app.nlp import analyze_document, compare_documents, retrieve_passages

# Minimal logger: emits operational metadata only, never document contents or queries.
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s - %(message)s",
)
logger = logging.getLogger("lexivault.api")

app = FastAPI(
    title="LexiVault NLP API",
    description=(
        "Privacy-preserving FastAPI backend implementing TF-IDF document analysis "
        "and Cosine Similarity comparison & passage retrieval using scikit-learn and PyMuPDF."
    ),
    version="1.0.0",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(DocumentExtractionError)
async def handle_extraction_error(_, exc: DocumentExtractionError) -> JSONResponse:
    logger.warning("Document rejected (status=%s)", exc.status_code)
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "LexiVault NLP API"}


@app.post("/api/analyze")
async def api_analyze(
    file: UploadFile = File(..., description="Text-based PDF or TXT document"),
    summary_sentences: int = Query(5, ge=1, le=12),
    top_keywords: int = Query(15, ge=5, le=30),
):
    """Algorithm 1: Extract keywords, rank summary sentences, and detect legal terms via TF-IDF."""
    try:
        raw_bytes = await file.read()
        doc = extract_document_bytes(file.filename, raw_bytes)
        result = analyze_document(
            doc,
            summary_sentences=summary_sentences,
            top_keywords=top_keywords,
        )
        logger.info(
            "analyze completed (type=%s, pages=%d, words=%d)",
            doc.file_type,
            doc.page_count,
            doc.word_count,
        )
        return result
    except DocumentExtractionError:
        raise
    except Exception:
        logger.exception("Unexpected error during document analysis")
        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred while analyzing the document.",
        )


@app.post("/api/compare")
async def api_compare(
    file_a: UploadFile = File(..., description="First text-based PDF or TXT document"),
    file_b: UploadFile = File(..., description="Second text-based PDF or TXT document"),
    top_matches: int = Query(5, ge=1, le=10),
):
    """Algorithm 2: Compute cosine similarity percentage and matching passages between two documents."""
    try:
        bytes_a = await file_a.read()
        bytes_b = await file_b.read()
        doc_a = extract_document_bytes(file_a.filename, bytes_a)
        doc_b = extract_document_bytes(file_b.filename, bytes_b)
        result = compare_documents(doc_a, doc_b, top_matches=top_matches)
        logger.info(
            "compare completed (pages_a=%d, pages_b=%d, similarity_pct=%.2f)",
            doc_a.page_count,
            doc_b.page_count,
            result["similarity_percentage"],
        )
        return result
    except DocumentExtractionError:
        raise
    except Exception:
        logger.exception("Unexpected error during document comparison")
        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred while comparing the documents.",
        )


@app.post("/api/query")
async def api_query(
    file: UploadFile = File(..., description="Text-based PDF or TXT document"),
    question: str = Form(..., description="Question used to retrieve relevant passages"),
    top_k: int = Form(5, ge=1, le=10),
):
    """Algorithm 2: Retrieve relevant document passages for a user question via cosine similarity."""
    cleaned_question = question.strip()
    if len(cleaned_question) < 2:
        raise HTTPException(
            status_code=400,
            detail="Please enter a question with at least 2 characters.",
        )
    if len(cleaned_question) > 500:
        raise HTTPException(
            status_code=400,
            detail="Question is too long. Please keep it under 500 characters.",
        )

    try:
        raw_bytes = await file.read()
        doc = extract_document_bytes(file.filename, raw_bytes)
        result = retrieve_passages(doc, question=cleaned_question, top_k=top_k)
        logger.info(
            "query completed (type=%s, pages=%d, matches=%d)",
            doc.file_type,
            doc.page_count,
            len(result["matches"]),
        )
        return result
    except DocumentExtractionError:
        raise
    except Exception:
        logger.exception("Unexpected error during passage retrieval")
        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred while searching the document.",
        )
