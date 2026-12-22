"""Core NLP algorithms for LexiVault using scikit-learn.

Algorithm 1: TF-IDF
- Keyword extraction (unigrams & bigrams)
- Sentence ranking for extractive summarization (page-aware)
- Important legal term detection & highlighting with page references

Algorithm 2: Cosine Similarity over TF-IDF vectors
- Two-document comparison with similarity percentage, shared terms, and matching passages
- Question-based passage retrieval with page references
"""

from __future__ import annotations

from dataclasses import dataclass
import re
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.extractor import ExtractedDocument

# Domain-specific filler words excluded from keyword ranking (legal terms stay intact).
LEGAL_STOP_WORDS = list(
    ENGLISH_STOP_WORDS.union(
        {
            "shall",
            "herein",
            "hereof",
            "hereby",
            "hereto",
            "hereunder",
            "thereof",
            "therein",
            "thereby",
            "thereto",
            "thereunder",
            "wherein",
            "whereof",
            "aforesaid",
            "including",
            "without",
            "within",
            "pursuant",
            "accordance",
            "party",
            "parties",
            "agreement",
            "section",
            "clause",
            "article",
            "page",
            "day",
            "days",
            "month",
            "months",
            "year",
            "years",
            "date",
            "time",
            "such",
            "any",
            "may",
            "must",
            "also",
            "upon",
            "either",
            "neither",
            "both",
            "subject",
            "under",
            "respect",
        }
    )
)

# Curated catalog of high-importance legal terms grouped by category.
LEGAL_TERMS_CATALOG: dict[str, dict[str, Any]] = {
    "termination": {"category": "Exit & Duration", "priority": "high", "label": "Termination"},
    "terminate": {"category": "Exit & Duration", "priority": "high", "label": "Termination"},
    "liability": {"category": "Risk & Exposure", "priority": "high", "label": "Liability"},
    "liable": {"category": "Risk & Exposure", "priority": "high", "label": "Liability"},
    "confidentiality": {"category": "Information Protection", "priority": "high", "label": "Confidentiality"},
    "confidential": {"category": "Information Protection", "priority": "high", "label": "Confidentiality"},
    "non-disclosure": {"category": "Information Protection", "priority": "high", "label": "Non-Disclosure"},
    "indemnification": {"category": "Risk & Exposure", "priority": "high", "label": "Indemnification"},
    "indemnify": {"category": "Risk & Exposure", "priority": "high", "label": "Indemnification"},
    "indemnity": {"category": "Risk & Exposure", "priority": "high", "label": "Indemnity"},
    "breach": {"category": "Enforcement", "priority": "high", "label": "Breach"},
    "forfeited": {"category": "Penalty & Deposit", "priority": "high", "label": "Forfeiture"},
    "forfeiture": {"category": "Penalty & Deposit", "priority": "high", "label": "Forfeiture"},
    "penalty": {"category": "Penalty & Deposit", "priority": "high", "label": "Penalty"},
    "damages": {"category": "Risk & Exposure", "priority": "high", "label": "Damages"},
    "non-compete": {"category": "Restrictions", "priority": "high", "label": "Non-Compete"},
    "non-solicitation": {"category": "Restrictions", "priority": "medium", "label": "Non-Solicitation"},
    "arbitration": {"category": "Dispute Resolution", "priority": "medium", "label": "Arbitration"},
    "jurisdiction": {"category": "Dispute Resolution", "priority": "medium", "label": "Jurisdiction"},
    "governing law": {"category": "Dispute Resolution", "priority": "medium", "label": "Governing Law"},
    "dispute": {"category": "Dispute Resolution", "priority": "medium", "label": "Dispute"},
    "intellectual property": {"category": "IP & Ownership", "priority": "medium", "label": "Intellectual Property"},
    "force majeure": {"category": "Risk & Exposure", "priority": "medium", "label": "Force Majeure"},
    "warranty": {"category": "Obligations", "priority": "medium", "label": "Warranty"},
    "warranties": {"category": "Obligations", "priority": "medium", "label": "Warranty"},
    "security deposit": {"category": "Payment & Deposit", "priority": "medium", "label": "Security Deposit"},
    "lock-in": {"category": "Exit & Duration", "priority": "medium", "label": "Lock-In Period"},
    "notice": {"category": "Exit & Duration", "priority": "medium", "label": "Notice"},
    "renewal": {"category": "Exit & Duration", "priority": "medium", "label": "Renewal"},
    "payment": {"category": "Payment & Deposit", "priority": "medium", "label": "Payment"},
    "interest": {"category": "Payment & Deposit", "priority": "medium", "label": "Interest"},
    "assignment": {"category": "Rights & Transfer", "priority": "low", "label": "Assignment"},
    "severability": {"category": "General Clauses", "priority": "low", "label": "Severability"},
    "waiver": {"category": "General Clauses", "priority": "low", "label": "Waiver"},
    "amendment": {"category": "General Clauses", "priority": "low", "label": "Amendment"},
    "obligation": {"category": "Obligations", "priority": "low", "label": "Obligation"},
    "obligations": {"category": "Obligations", "priority": "low", "label": "Obligations"},
    "sole discretion": {"category": "Control & Rights", "priority": "high", "label": "Sole Discretion"},
    "exclusive": {"category": "Control & Rights", "priority": "medium", "label": "Exclusivity"},
    "remedies": {"category": "Enforcement", "priority": "medium", "label": "Remedies"},
    "trade secret": {"category": "Information Protection", "priority": "high", "label": "Trade Secret"},
    "trade secrets": {"category": "Information Protection", "priority": "high", "label": "Trade Secret"},
}

SIMILARITY_DISCLAIMER = (
    "Text similarity measures lexical overlap using TF-IDF cosine similarity and does NOT "
    "establish legal equivalence. Clauses with low similarity may carry similar legal effect, "
    "and clauses with high similarity can differ critically in meaning (e.g., 'shall' vs. 'shall not', "
    "dates, amounts, or party obligations). Always consult a qualified legal professional."
)

# Common legal abbreviations to avoid splitting sentences prematurely.
_ABBREV_PATTERN = re.compile(
    r"\b(Mr|Mrs|Ms|Dr|Prof|Inc|Ltd|LLC|LLP|Corp|Co|No|Sec|Art|Cl|vs|v|etc|e\.g|i\.e|p|pp|U\.S|Rs)\.",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class SentenceItem:
    index: int
    text: str
    page_number: int


def split_into_sentences(doc: ExtractedDocument) -> list[SentenceItem]:
    """Split each page into clean sentences while preserving page numbers."""
    items: list[SentenceItem] = []
    idx = 0
    for page in doc.pages:
        # First split on paragraph breaks so headings/bullets do not glue together.
        paragraphs = [p.strip() for p in re.split(r"\n+", page.text) if p.strip()]
        for para in paragraphs:
            if len(para) < 12:
                continue
            protected = _ABBREV_PATTERN.sub(lambda m: m.group(0).replace(".", "<DOT>"), para)
            raw_sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(\[])", protected)
            for raw in raw_sentences:
                sent = raw.replace("<DOT>", ".").strip()
                sent = re.sub(r"\s+", " ", sent)
                if len(sent) < 20 and len(re.findall(r"\b\w+\b", sent)) < 4:
                    continue
                items.append(SentenceItem(index=idx, text=sent, page_number=page.page_number))
                idx += 1

    # Fallback if text had no terminal punctuation or consisted of short lines.
    if not items:
        for page in doc.pages:
            cleaned = re.sub(r"\s+", " ", page.text).strip()
            if cleaned:
                items.append(SentenceItem(index=idx, text=cleaned[:1200], page_number=page.page_number))
                idx += 1

    return items


def split_into_passages(doc: ExtractedDocument, max_words: int = 85) -> list[SentenceItem]:
    """Group sentences within each page into coherent passages for retrieval."""
    sentences = split_into_sentences(doc)
    if not sentences:
        return []

    passages: list[SentenceItem] = []
    buffer: list[str] = []
    buf_words = 0
    buf_page = sentences[0].page_number
    idx = 0

    for sent in sentences:
        words = len(sent.text.split())
        if buffer and (sent.page_number != buf_page or buf_words + words > max_words):
            passages.append(
                SentenceItem(index=idx, text=" ".join(buffer), page_number=buf_page)
            )
            idx += 1
            buffer = [sent.text]
            buf_words = words
            buf_page = sent.page_number
        else:
            buffer.append(sent.text)
            buf_words += words

    if buffer:
        passages.append(
            SentenceItem(index=idx, text=" ".join(buffer), page_number=buf_page)
        )

    return passages


def _extract_legal_terms(doc: ExtractedDocument) -> list[dict[str, Any]]:
    """Find important legal terms with occurrence count and preserved page refs."""
    grouped: dict[str, dict[str, Any]] = {}

    for term, meta in LEGAL_TERMS_CATALOG.items():
        pattern = re.compile(rf"(?<!\w){re.escape(term)}(?!\w)", re.IGNORECASE)
        matched_pages: set[int] = set()
        total_count = 0
        matched_forms: set[str] = set()

        for page in doc.pages:
            hits = pattern.findall(page.text)
            if hits:
                total_count += len(hits)
                matched_pages.add(page.page_number)
                matched_forms.update(h.lower() for h in hits)

        if total_count == 0:
            continue

        label = meta["label"]
        if label not in grouped:
            grouped[label] = {
                "term": label,
                "matched_variants": set(),
                "category": meta["category"],
                "priority": meta["priority"],
                "count": 0,
                "pages": set(),
            }
        grouped[label]["count"] += total_count
        grouped[label]["pages"].update(matched_pages)
        grouped[label]["matched_variants"].update(matched_forms)

    priority_rank = {"high": 0, "medium": 1, "low": 2}
    results = [
        {
            "term": info["term"],
            "matched_variants": sorted(info["matched_variants"]),
            "category": info["category"],
            "priority": info["priority"],
            "count": info["count"],
            "pages": sorted(info["pages"]),
        }
        for info in grouped.values()
    ]
    results.sort(key=lambda item: (priority_rank[item["priority"]], -item["count"], item["term"]))
    return results


def _build_vectorizer(ngram_range: tuple[int, int] = (1, 2), max_features: int = 250) -> TfidfVectorizer:
    return TfidfVectorizer(
        lowercase=True,
        stop_words=LEGAL_STOP_WORDS,
        ngram_range=ngram_range,
        max_features=max_features,
        sublinear_tf=True,
        token_pattern=r"(?u)\b[a-zA-Z][a-zA-Z\-]{1,}\b",
    )


def _extract_top_keywords(
    sentences: list[SentenceItem], top_k: int = 15
) -> tuple[list[dict[str, Any]], TfidfVectorizer | None, Any | None]:
    """Compute TF-IDF scores across sentences to surface the most salient terms."""
    texts = [s.text for s in sentences]
    try:
        vectorizer = _build_vectorizer(ngram_range=(1, 2), max_features=300)
        tfidf_matrix = vectorizer.fit_transform(texts)
    except ValueError:
        # Fallback without custom stop words if the document only has stop words.
        try:
            vectorizer = TfidfVectorizer(lowercase=True, max_features=100, sublinear_tf=True)
            tfidf_matrix = vectorizer.fit_transform(texts)
        except ValueError:
            return [], None, None

    feature_names = vectorizer.get_feature_names_out()
    mean_scores = np.asarray(tfidf_matrix.mean(axis=0)).ravel()
    max_score = float(mean_scores.max()) if mean_scores.size else 1.0
    if max_score <= 0:
        max_score = 1.0

    # Map each keyword to the pages where it appears in the TF-IDF matrix.
    col_pages: dict[int, set[int]] = {}
    nz_rows, nz_cols = tfidf_matrix.nonzero()
    for r, c in zip(nz_rows, nz_cols):
        col_pages.setdefault(int(c), set()).add(sentences[int(r)].page_number)

    ranked_indices = np.argsort(mean_scores)[::-1]
    keywords: list[dict[str, Any]] = []
    seen_terms: set[str] = set()

    for col_idx in ranked_indices:
        score = float(mean_scores[col_idx])
        if score <= 0:
            continue
        term = str(feature_names[col_idx]).strip()
        if len(term) < 2 or term in seen_terms:
            continue
        seen_terms.add(term)
        keywords.append(
            {
                "term": term,
                "score": round(score, 4),
                "normalized_score": round(score / max_score, 4),
                "pages": sorted(col_pages.get(int(col_idx), set())),
                "is_legal_term": term.lower() in LEGAL_TERMS_CATALOG,
            }
        )
        if len(keywords) >= top_k:
            break

    return keywords, vectorizer, tfidf_matrix


def _rank_summary_sentences(
    sentences: list[SentenceItem],
    tfidf_matrix: Any | None,
    summary_sentences: int = 5,
) -> list[dict[str, Any]]:
    """Rank sentences using TF-IDF weight (normalized to reduce long-sentence bias)."""
    if not sentences:
        return []

    if tfidf_matrix is None:
        selected = sentences[:summary_sentences]
        return [
            {
                "sentence_index": s.index,
                "text": s.text,
                "page_number": s.page_number,
                "score": 1.0,
                "rank": i + 1,
                "legal_terms": [],
            }
            for i, s in enumerate(selected)
        ]

    raw_scores: list[float] = []
    row_sums = np.asarray(tfidf_matrix.sum(axis=1)).ravel()
    row_nnz = np.diff(tfidf_matrix.indptr)

    for i, s in enumerate(sentences):
        nnz = int(row_nnz[i])
        if nnz == 0:
            raw_scores.append(0.0)
            continue
        # Balanced TF-IDF sentence score: average salience adjusted gently by coverage.
        avg_weight = float(row_sums[i]) / np.sqrt(nnz)
        # Small boost for sentences containing high-priority legal terminology.
        lower_s = s.text.lower()
        legal_boost = 1.0 + min(
            0.25,
            0.06 * sum(1 for t, m in LEGAL_TERMS_CATALOG.items() if m["priority"] == "high" and t in lower_s),
        )
        # Slight penalty for very short fragments.
        word_len = len(s.text.split())
        length_factor = 0.65 if word_len < 7 else 1.0
        raw_scores.append(avg_weight * legal_boost * length_factor)

    score_arr = np.array(raw_scores, dtype=float)
    max_s = float(score_arr.max()) if score_arr.size else 1.0
    if max_s <= 0:
        max_s = 1.0

    k = max(1, min(summary_sentences, len(sentences)))
    top_indices = np.argsort(score_arr)[::-1][:k]
    rank_lookup = {int(idx): rank + 1 for rank, idx in enumerate(top_indices)}

    # Sort selected sentences in original document order for smooth reading.
    ordered_indices = sorted(int(i) for i in top_indices)
    summary: list[dict[str, Any]] = []

    for idx in ordered_indices:
        s = sentences[idx]
        lower_s = s.text.lower()
        matched_labels: list[str] = []
        for term, meta in LEGAL_TERMS_CATALOG.items():
            if re.search(rf"(?<!\w){re.escape(term)}(?!\w)", lower_s):
                if meta["label"] not in matched_labels:
                    matched_labels.append(meta["label"])

        summary.append(
            {
                "sentence_index": s.index,
                "text": s.text,
                "page_number": s.page_number,
                "score": round(float(score_arr[idx]) / max_s, 4),
                "rank": rank_lookup[idx],
                "legal_terms": matched_labels[:5],
            }
        )

    return summary


def analyze_document(
    doc: ExtractedDocument,
    summary_sentences: int = 5,
    top_keywords: int = 15,
) -> dict[str, Any]:
    """Run Algorithm 1 (TF-IDF) on an extracted legal document."""
    sentences = split_into_sentences(doc)
    keywords, _, tfidf_matrix = _extract_top_keywords(sentences, top_k=top_keywords)
    summary = _rank_summary_sentences(sentences, tfidf_matrix, summary_sentences=summary_sentences)
    legal_terms = _extract_legal_terms(doc)

    return {
        "algorithm": "TF-IDF (scikit-learn TfidfVectorizer)",
        "document": {
            "filename": doc.filename,
            "file_type": doc.file_type,
            "page_count": doc.page_count,
            "has_page_numbers": doc.has_page_numbers,
            "word_count": doc.word_count,
            "sentence_count": len(sentences),
        },
        "summary": summary,
        "summary_text": " ".join(item["text"] for item in summary),
        "keywords": keywords,
        "legal_terms": legal_terms,
        "pages": [
            {"page_number": p.page_number, "text": p.text}
            for p in doc.pages
        ],
        "privacy_notice": (
            "Processed in memory only. Uploaded text is not stored on disk or written to server logs."
        ),
    }


def _similarity_band(pct: float) -> str:
    if pct >= 75:
        return "Very High Lexical Overlap"
    if pct >= 50:
        return "Moderate–High Lexical Overlap"
    if pct >= 25:
        return "Partial Lexical Overlap"
    return "Low Lexical Overlap"


def compare_documents(
    doc_a: ExtractedDocument,
    doc_b: ExtractedDocument,
    top_matches: int = 5,
) -> dict[str, Any]:
    """Run Algorithm 2 (Cosine Similarity over TF-IDF vectors) on two documents."""
    try:
        vectorizer = _build_vectorizer(ngram_range=(1, 2), max_features=600)
        doc_matrix = vectorizer.fit_transform([doc_a.full_text, doc_b.full_text])
    except ValueError:
        vectorizer = TfidfVectorizer(lowercase=True, max_features=300, sublinear_tf=True)
        doc_matrix = vectorizer.fit_transform([doc_a.full_text, doc_b.full_text])

    raw_sim = float(cosine_similarity(doc_matrix[0:1], doc_matrix[1:2])[0][0])
    raw_sim = max(0.0, min(1.0, raw_sim))
    similarity_pct = round(raw_sim * 100.0, 2)

    feature_names = vectorizer.get_feature_names_out()
    vec_a = np.asarray(doc_matrix[0].todense()).ravel()
    vec_b = np.asarray(doc_matrix[1].todense()).ravel()

    shared_scores: list[dict[str, Any]] = []
    only_a: list[dict[str, Any]] = []
    only_b: list[dict[str, Any]] = []

    for idx, term in enumerate(feature_names):
        wa = float(vec_a[idx])
        wb = float(vec_b[idx])
        if wa > 0 and wb > 0:
            shared_scores.append(
                {
                    "term": str(term),
                    "weight_a": round(wa, 4),
                    "weight_b": round(wb, 4),
                    "contribution": round(wa * wb, 4),
                }
            )
        elif wa > 0 and wb == 0:
            only_a.append({"term": str(term), "weight": round(wa, 4)})
        elif wb > 0 and wa == 0:
            only_b.append({"term": str(term), "weight": round(wb, 4)})

    shared_scores.sort(key=lambda x: x["contribution"], reverse=True)
    only_a.sort(key=lambda x: x["weight"], reverse=True)
    only_b.sort(key=lambda x: x["weight"], reverse=True)

    # Cross-document passage similarity for side-by-side page references.
    passages_a = split_into_passages(doc_a, max_words=65)
    passages_b = split_into_passages(doc_b, max_words=65)
    matching_passages: list[dict[str, Any]] = []

    if passages_a and passages_b:
        try:
            p_vec = _build_vectorizer(ngram_range=(1, 2), max_features=500)
            all_texts = [p.text for p in passages_a] + [p.text for p in passages_b]
            p_matrix = p_vec.fit_transform(all_texts)
            mat_a = p_matrix[: len(passages_a)]
            mat_b = p_matrix[len(passages_a) :]
            pair_sim = cosine_similarity(mat_a, mat_b)

            candidates: list[tuple[float, int, int]] = []
            for i in range(pair_sim.shape[0]):
                best_j = int(np.argmax(pair_sim[i]))
                score = float(pair_sim[i, best_j])
                if score > 0.08:
                    candidates.append((score, i, best_j))
            candidates.sort(key=lambda x: x[0], reverse=True)

            used_b: set[int] = set()
            for score, i, j in candidates:
                if j in used_b and len(candidates) > top_matches:
                    continue
                used_b.add(j)
                matching_passages.append(
                    {
                        "similarity_score": round(score, 4),
                        "similarity_percentage": round(score * 100.0, 1),
                        "doc_a_page": passages_a[i].page_number,
                        "doc_a_passage": passages_a[i].text,
                        "doc_b_page": passages_b[j].page_number,
                        "doc_b_passage": passages_b[j].text,
                    }
                )
                if len(matching_passages) >= top_matches:
                    break
        except ValueError:
            matching_passages = []

    return {
        "algorithm": "TF-IDF + Cosine Similarity (scikit-learn)",
        "document_a": {
            "filename": doc_a.filename,
            "file_type": doc_a.file_type,
            "page_count": doc_a.page_count,
            "has_page_numbers": doc_a.has_page_numbers,
            "word_count": doc_a.word_count,
        },
        "document_b": {
            "filename": doc_b.filename,
            "file_type": doc_b.file_type,
            "page_count": doc_b.page_count,
            "has_page_numbers": doc_b.has_page_numbers,
            "word_count": doc_b.word_count,
        },
        "similarity_score": round(raw_sim, 4),
        "similarity_percentage": similarity_pct,
        "overlap_band": _similarity_band(similarity_pct),
        "shared_keywords": shared_scores[:12],
        "unique_to_a": only_a[:10],
        "unique_to_b": only_b[:10],
        "matching_passages": matching_passages,
        "disclaimer": SIMILARITY_DISCLAIMER,
    }


def retrieve_passages(
    doc: ExtractedDocument,
    question: str,
    top_k: int = 5,
) -> dict[str, Any]:
    """Retrieve the most relevant document passages for a user question via cosine similarity."""
    cleaned_question = question.strip()
    passages = split_into_passages(doc, max_words=60)
    if not passages:
        return {
            "algorithm": "TF-IDF + Cosine Similarity (scikit-learn)",
            "question": cleaned_question,
            "document": {
                "filename": doc.filename,
                "page_count": doc.page_count,
                "has_page_numbers": doc.has_page_numbers,
            },
            "matches": [],
            "message": "No passages could be extracted from this document.",
            "disclaimer": SIMILARITY_DISCLAIMER,
        }

    passage_texts = [p.text for p in passages]
    try:
        vectorizer = _build_vectorizer(ngram_range=(1, 2), max_features=600)
        passage_matrix = vectorizer.fit_transform(passage_texts)
        query_vector = vectorizer.transform([cleaned_question])
    except ValueError:
        vectorizer = TfidfVectorizer(lowercase=True, max_features=300, sublinear_tf=True)
        passage_matrix = vectorizer.fit_transform(passage_texts)
        query_vector = vectorizer.transform([cleaned_question])

    # If the question terms were completely filtered by stop words, retry with standard tokenization.
    if query_vector.nnz == 0:
        fallback_vec = TfidfVectorizer(lowercase=True, sublinear_tf=True)
        passage_matrix = fallback_vec.fit_transform(passage_texts)
        query_vector = fallback_vec.transform([cleaned_question])
        vectorizer = fallback_vec

    scores = np.asarray(cosine_similarity(query_vector, passage_matrix)).ravel()
    feature_names = vectorizer.get_feature_names_out()
    q_cols = set(query_vector.nonzero()[1].tolist())

    ranked = np.argsort(scores)[::-1]
    matches: list[dict[str, Any]] = []

    for idx in ranked:
        score = float(scores[idx])
        if score <= 0.0:
            continue
        p = passages[int(idx)]
        p_cols = set(passage_matrix[int(idx)].nonzero()[1].tolist())
        matched_terms = sorted(str(feature_names[c]) for c in (q_cols & p_cols))

        matches.append(
            {
                "passage_index": p.index,
                "page_number": p.page_number,
                "has_page_number": doc.has_page_numbers,
                "similarity_score": round(score, 4),
                "similarity_percentage": round(score * 100.0, 1),
                "text": p.text,
                "matched_terms": matched_terms[:10],
            }
        )
        if len(matches) >= max(1, min(top_k, 10)):
            break

    message = None
    if not matches:
        message = (
            "No textually matching passages were found for this question. "
            "Try rephrasing with exact legal terms used in the document (e.g., termination, liability, deposit, notice)."
        )

    return {
        "algorithm": "TF-IDF + Cosine Similarity (scikit-learn)",
        "question": cleaned_question,
        "document": {
            "filename": doc.filename,
            "page_count": doc.page_count,
            "has_page_numbers": doc.has_page_numbers,
        },
        "total_passages_searched": len(passages),
        "matches": matches,
        "message": message,
        "disclaimer": SIMILARITY_DISCLAIMER,
    }
