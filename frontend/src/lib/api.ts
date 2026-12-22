import type { AnalyzeResponse, CompareResponse, QueryResponse } from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:8000";

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string };
    if (data?.detail) return data.detail;
  } catch {
    // Fallback below if body isn't JSON
  }
  return `Request failed with status ${res.status}.`;
}

function normalizeNetworkError(err: unknown): Error {
  if (err instanceof TypeError) {
    return new Error(
      `Could not reach the LexiVault FastAPI backend at ${API_BASE}. Make sure the Python server is running on port 8000.`
    );
  }
  return err instanceof Error ? err : new Error("An unexpected error occurred.");
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

export async function analyzeDocumentApi(
  file: File,
  options?: { summarySentences?: number; topKeywords?: number }
): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const params = new URLSearchParams();
  if (options?.summarySentences) {
    params.set("summary_sentences", String(options.summarySentences));
  }
  if (options?.topKeywords) {
    params.set("top_keywords", String(options.topKeywords));
  }
  const qs = params.toString() ? `?${params.toString()}` : "";

  try {
    const res = await fetch(`${API_BASE}/api/analyze${qs}`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res));
    }
    return (await res.json()) as AnalyzeResponse;
  } catch (err) {
    throw normalizeNetworkError(err);
  }
}

export async function compareDocumentsApi(
  fileA: File,
  fileB: File,
  topMatches = 5
): Promise<CompareResponse> {
  const formData = new FormData();
  formData.append("file_a", fileA);
  formData.append("file_b", fileB);

  try {
    const res = await fetch(`${API_BASE}/api/compare?top_matches=${topMatches}`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res));
    }
    return (await res.json()) as CompareResponse;
  } catch (err) {
    throw normalizeNetworkError(err);
  }
}

export async function queryDocumentApi(
  file: File,
  question: string,
  topK = 5
): Promise<QueryResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("question", question);
  formData.append("top_k", String(topK));

  try {
    const res = await fetch(`${API_BASE}/api/query`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res));
    }
    return (await res.json()) as QueryResponse;
  } catch (err) {
    throw normalizeNetworkError(err);
  }
}
