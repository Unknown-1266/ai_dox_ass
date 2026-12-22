"use client";

import * as React from "react";
import { ArrowUpRight, Loader2, Search, AlertCircle, MessageSquareText } from "lucide-react";
import { queryDocumentApi } from "@/lib/api";
import type { QueryResponse } from "@/lib/types";
import { formatPageRef } from "@/lib/utils";
import { Alert } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

interface QueryPanelProps {
  activeFile: File;
  filename: string;
  hasPageNumbers: boolean;
  onJumpToPage: (pageNumber: number, snippet?: string, label?: string) => void;
}

const SUGGESTED_QUESTIONS = [
  "What are the termination and notice period terms?",
  "How is confidentiality and liability handled?",
  "What are the payment, rent, or deposit conditions?",
  "Which law and jurisdiction govern disputes?",
];

export function QueryPanel({
  activeFile,
  filename,
  hasPageNumbers,
  onJumpToPage,
}: QueryPanelProps) {
  const [question, setQuestion] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [history, setHistory] = React.useState<QueryResponse[]>([]);

  const submitQuestion = async (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    try {
      const res = await queryDocumentApi(activeFile, cleaned, 5);
      setHistory((prev) => [res, ...prev]);
      setQuestion("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to search document.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(question);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-[var(--line)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquareText className="h-4 w-4 text-[var(--gold)] shrink-0" />
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--mute)] truncate">
              Passage Retrieval · Cosine Similarity
            </p>
          </div>
          <Badge variant="default">Algorithm 2</Badge>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask about ${filename}…`}
            aria-label="Ask a question about this document"
            disabled={loading}
          />
          <Button type="submit" disabled={loading || question.trim().length < 2}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Search</span>
          </Button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((sq) => (
            <button
              key={sq}
              type="button"
              disabled={loading}
              onClick={() => void submitQuestion(sq)}
              className="rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink)] hover:bg-[var(--accsoft)] hover:border-[var(--gold)]/40 transition cursor-pointer disabled:opacity-50"
            >
              {sq}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 overflow-y-auto flex-1 space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </Alert>
        )}

        {history.length === 0 && !loading && (
          <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center space-y-2">
            <Search className="h-6 w-6 mx-auto text-[var(--mute)]" />
            <p className="text-sm font-semibold text-[var(--ink)]">
              Retrieve matching passages from the document
            </p>
            <p className="text-xs text-[var(--mute)] max-w-sm mx-auto leading-relaxed">
              Your question is vectorized with TF-IDF and compared against every passage in the document using cosine similarity. Results include exact page references.
            </p>
          </div>
        )}

        {history.map((entry, idx) => (
          <div key={`${idx}-${entry.question}`} className="space-y-2.5">
            <div className="rounded-xl bg-[var(--acc)] text-[var(--acc-ink)] px-3.5 py-2.5 text-sm font-semibold">
              {entry.question}
            </div>

            {entry.matches.length === 0 ? (
              <Alert variant="info">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[var(--gold)]" />
                <span className="text-xs">
                  {entry.message || "No matching passages found."}
                </span>
              </Alert>
            ) : (
              <div className="space-y-2.5">
                {entry.matches.map((match, mIdx) => (
                  <div
                    key={`${match.passage_index}-${mIdx}`}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 p-3.5 space-y-2 hover:border-[var(--gold)] transition"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToPage(
                            match.page_number,
                            match.text,
                            `Match #${mIdx + 1} (${match.similarity_percentage}%)`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--accsoft)] px-2.5 py-0.5 text-xs font-bold text-[var(--acc)] hover:brightness-95 cursor-pointer"
                      >
                        {formatPageRef(match.page_number, hasPageNumbers)}
                        <ArrowUpRight className="h-3 w-3" />
                      </button>

                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 rounded-full bg-[var(--line)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--gold)] rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(4, match.similarity_percentage))}%`,
                            }}
                          />
                        </div>
                        <span className="text-xs font-bold text-[var(--ink)] tabular-nums">
                          {match.similarity_percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <p className="font-legal-serif text-[14.5px] leading-relaxed text-[var(--ink)]">
                      {match.text}
                    </p>

                    {match.matched_terms.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {match.matched_terms.map((t) => (
                          <Badge key={t} variant="neutral" className="text-[11px]">
                            {t}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
