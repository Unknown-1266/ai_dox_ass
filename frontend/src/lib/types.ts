export interface DocumentMeta {
  filename: string;
  file_type: string;
  page_count: number;
  has_page_numbers: boolean;
  word_count: number;
  sentence_count?: number;
}

export interface SummarySentence {
  sentence_index: number;
  text: string;
  page_number: number;
  score: number;
  rank: number;
  legal_terms: string[];
}

export interface KeywordItem {
  term: string;
  score: number;
  normalized_score: number;
  pages: number[];
  is_legal_term: boolean;
}

export interface LegalTermItem {
  term: string;
  matched_variants: string[];
  category: string;
  priority: "high" | "medium" | "low";
  count: number;
  pages: number[];
}

export interface DocumentPage {
  page_number: number;
  text: string;
}

export interface AnalyzeResponse {
  algorithm: string;
  document: DocumentMeta;
  summary: SummarySentence[];
  summary_text: string;
  keywords: KeywordItem[];
  legal_terms: LegalTermItem[];
  pages: DocumentPage[];
  privacy_notice: string;
}

export interface SharedKeyword {
  term: string;
  weight_a: number;
  weight_b: number;
  contribution: number;
}

export interface UniqueKeyword {
  term: string;
  weight: number;
}

export interface MatchingPassagePair {
  similarity_score: number;
  similarity_percentage: number;
  doc_a_page: number;
  doc_a_passage: string;
  doc_b_page: number;
  doc_b_passage: string;
}

export interface CompareResponse {
  algorithm: string;
  document_a: DocumentMeta;
  document_b: DocumentMeta;
  similarity_score: number;
  similarity_percentage: number;
  overlap_band: string;
  shared_keywords: SharedKeyword[];
  unique_to_a: UniqueKeyword[];
  unique_to_b: UniqueKeyword[];
  matching_passages: MatchingPassagePair[];
  disclaimer: string;
}

export interface RetrievedPassage {
  passage_index: number;
  page_number: number;
  has_page_number: boolean;
  similarity_score: number;
  similarity_percentage: number;
  text: string;
  matched_terms: string[];
}

export interface QueryResponse {
  algorithm: string;
  question: string;
  document: {
    filename: string;
    page_count: number;
    has_page_numbers: boolean;
  };
  total_passages_searched?: number;
  matches: RetrievedPassage[];
  message: string | null;
  disclaimer: string;
}
