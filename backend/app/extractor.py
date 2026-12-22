"""In-memory PDF and TXT document extraction with page preservation.

Privacy guarantee:
- Files are processed strictly in memory; nothing is written to disk.
- Extracted text is never logged or echoed in error messages.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re

import pymupdf

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".pdf", ".txt"}


class DocumentExtractionError(Exception):
    """Raised when an uploaded document cannot be safely read or parsed."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class PageText:
    page_number: int
    text: str


@dataclass(frozen=True)
class ExtractedDocument:
    filename: str
    file_type: str
    page_count: int
    has_page_numbers: bool
    pages: list[PageText]
    full_text: str
    word_count: int
    char_count: int


def _normalize_whitespace(raw: str) -> str:
    # Normalize line endings and collapse excessive blank lines/spaces while
    # keeping paragraph breaks intact for sentence and passage chunking.
    text = raw.replace("\r\n", "\n").replace("\r", "\n").replace("\x00", " ")
    text = re.sub(r"[ \t\f\v]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _safe_display_filename(filename: str | None) -> str:
    if not filename:
        return "document"
    return Path(filename).name[:160] or "document"


def extract_document_bytes(filename: str | None, content: bytes) -> ExtractedDocument:
    """Validate and extract page-aware text from uploaded PDF or TXT bytes."""
    display_name = _safe_display_filename(filename)
    ext = Path(display_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise DocumentExtractionError(
            "Unsupported file type. Please upload a text-based PDF (.pdf) or plain text (.txt) file.",
            status_code=415,
        )

    if not content:
        raise DocumentExtractionError(
            "The uploaded file is empty. Please upload a non-empty PDF or TXT document.",
            status_code=400,
        )

    if len(content) > MAX_FILE_SIZE_BYTES:
        raise DocumentExtractionError(
            "File exceeds the 10 MB upload limit. Please upload a smaller document.",
            status_code=413,
        )

    if ext == ".pdf":
        return _extract_pdf(display_name, content)
    return _extract_txt(display_name, content)


def _extract_pdf(display_name: str, content: bytes) -> ExtractedDocument:
    try:
        doc = pymupdf.open(stream=content, filetype="pdf")
    except Exception as exc:  # pragma: no cover - PyMuPDF raises multiple error types
        raise DocumentExtractionError(
            "Could not open PDF file. The file may be corrupted or not a valid PDF.",
            status_code=400,
        ) from exc

    try:
        if doc.needs_pass:
            raise DocumentExtractionError(
                "This PDF is password-protected. Please unlock it before uploading.",
                status_code=400,
            )

        if doc.page_count == 0:
            raise DocumentExtractionError(
                "This PDF contains no pages.",
                status_code=400,
            )

        pages: list[PageText] = []
        for idx in range(doc.page_count):
            page = doc.load_page(idx)
            page_text = _normalize_whitespace(page.get_text("text") or "")
            if page_text:
                pages.append(PageText(page_number=idx + 1, text=page_text))

        page_count = doc.page_count
    finally:
        doc.close()

    if not pages:
        raise DocumentExtractionError(
            "No extractable text found in this PDF. It appears to be empty or scanned/image-only. "
            "Please upload a text-based PDF or TXT file.",
            status_code=422,
        )

    full_text = "\n\n".join(p.text for p in pages)
    word_count = len(re.findall(r"\b\w+\b", full_text))
    if word_count < 3:
        raise DocumentExtractionError(
            "The PDF does not contain enough readable text for NLP analysis.",
            status_code=422,
        )

    return ExtractedDocument(
        filename=display_name,
        file_type="pdf",
        page_count=page_count,
        has_page_numbers=True,
        pages=pages,
        full_text=full_text,
        word_count=word_count,
        char_count=len(full_text),
    )


def _extract_txt(display_name: str, content: bytes) -> ExtractedDocument:
    decoded: str | None = None
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            decoded = content.decode(encoding)
            break
        except UnicodeDecodeError:
            continue

    if decoded is None:
        raise DocumentExtractionError(
            "Could not decode text file. Please upload a UTF-8 encoded TXT document.",
            status_code=400,
        )

    # Support optional form-feed (\f) page markers in plain-text exports.
    if "\f" in decoded:
        raw_pages = decoded.split("\f")
        pages: list[PageText] = []
        for idx, chunk in enumerate(raw_pages, start=1):
            cleaned = _normalize_whitespace(chunk)
            if cleaned:
                pages.append(PageText(page_number=idx, text=cleaned))
        has_page_numbers = len(pages) > 1
        page_count = len(raw_pages) if pages else 0
    else:
        cleaned = _normalize_whitespace(decoded)
        pages = [PageText(page_number=1, text=cleaned)] if cleaned else []
        has_page_numbers = False
        page_count = 1 if pages else 0

    if not pages:
        raise DocumentExtractionError(
            "The uploaded TXT file is empty or contains only whitespace.",
            status_code=422,
        )

    full_text = "\n\n".join(p.text for p in pages)
    word_count = len(re.findall(r"\b\w+\b", full_text))
    if word_count < 3:
        raise DocumentExtractionError(
            "The TXT file does not contain enough readable text for NLP analysis.",
            status_code=422,
        )

    return ExtractedDocument(
        filename=display_name,
        file_type="txt",
        page_count=page_count,
        has_page_numbers=has_page_numbers,
        pages=pages,
        full_text=full_text,
        word_count=word_count,
        char_count=len(full_text),
    )
