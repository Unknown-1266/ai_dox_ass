"""Quick smoke tests for LexiVault FastAPI backend (PDF + TXT, TF-IDF, Cosine Similarity, error handling)."""

from __future__ import annotations

import io
import pymupdf
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def make_pdf_bytes(pages: list[str]) -> bytes:
    doc = pymupdf.open()
    for text in pages:
        page = doc.new_page()
        page.insert_text((50, 72), text)
    buf = io.BytesIO()
    doc.save(buf)
    doc.close()
    return buf.getvalue()


def test_health() -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_analyze_pdf_with_pages() -> None:
    pdf = make_pdf_bytes(
        [
            "This agreement establishes strict confidentiality regarding trade secrets and proprietary data. Both parties owe confidentiality obligations.",
            "Termination requires thirty days written notice. Liability for willful misconduct or material breach is not excluded under this contract.",
        ]
    )
    res = client.post(
        "/api/analyze",
        files={"file": ("sample_contract.pdf", pdf, "application/pdf")},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["document"]["page_count"] == 2
    assert body["document"]["has_page_numbers"] is True
    assert len(body["summary"]) >= 1
    assert len(body["keywords"]) >= 3
    term_names = {t["term"] for t in body["legal_terms"]}
    assert "Confidentiality" in term_names
    assert "Termination" in term_names
    assert "Liability" in term_names
    # Confirm page preservation
    term_pages = {t["term"]: t["pages"] for t in body["legal_terms"]}
    assert 1 in term_pages["Confidentiality"]
    assert 2 in term_pages["Termination"]


def test_compare_documents() -> None:
    doc_a = (
        "Termination requires thirty days notice. The tenant pays rent on the fifth day. "
        "Confidentiality covers building codes. Liability covers negligence."
    ).encode("utf-8")
    doc_b = (
        "Termination requires sixty days notice. The tenant pays rent on the fifth day. "
        "Confidentiality covers pricing data. Liability covers negligence."
    ).encode("utf-8")
    res = client.post(
        "/api/compare",
        files={
            "file_a": ("a.txt", doc_a, "text/plain"),
            "file_b": ("b.txt", doc_b, "text/plain"),
        },
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert 0 <= body["similarity_percentage"] <= 100
    assert body["similarity_percentage"] > 30
    assert "does NOT establish legal equivalence" in body["disclaimer"]


def test_query_passage_retrieval() -> None:
    pdf = make_pdf_bytes(
        [
            "Monthly rent is Rs. 18,000 payable on the fifth of each month with a security deposit of Rs. 90,000.",
            "The Landlord may terminate with seven days written notice. Disputes fall under Coimbatore courts.",
        ]
    )
    res = client.post(
        "/api/query",
        files={"file": ("rental.pdf", pdf, "application/pdf")},
        data={"question": "What is the termination notice period?", "top_k": "3"},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert len(body["matches"]) >= 1
    assert body["matches"][0]["page_number"] == 2
    assert body["matches"][0]["similarity_percentage"] > 0


def test_error_handling() -> None:
    # Invalid extension
    r1 = client.post("/api/analyze", files={"file": ("bad.exe", b"abc", "application/octet-stream")})
    assert r1.status_code == 415

    # Empty file
    r2 = client.post("/api/analyze", files={"file": ("empty.txt", b"", "text/plain")})
    assert r2.status_code == 400

    # Whitespace-only TXT
    r3 = client.post("/api/analyze", files={"file": ("blank.txt", b"   \n\t  ", "text/plain")})
    assert r3.status_code == 422

    # Image-only / blank PDF
    blank_pdf = make_pdf_bytes([""])
    r4 = client.post("/api/analyze", files={"file": ("scan.pdf", blank_pdf, "application/pdf")})
    assert r4.status_code == 422

    # Blank question
    r5 = client.post(
        "/api/query",
        files={"file": ("a.txt", b"Valid contract text for testing query validation.", "text/plain")},
        data={"question": " "},
    )
    assert r5.status_code == 400
