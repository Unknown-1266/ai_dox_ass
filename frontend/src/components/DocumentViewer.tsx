"use client";

import * as React from "react";
import { BookOpen, FileText } from "lucide-react";
import type { DocumentMeta, DocumentPage, LegalTermItem } from "@/lib/types";
import { cn, formatPageRef } from "@/lib/utils";
import { Badge } from "./ui/badge";

interface DocumentViewerProps {
  meta: DocumentMeta;
  pages: DocumentPage[];
  legalTerms: LegalTermItem[];
  activeHighlight?: {
    pageNumber: number;
    snippet?: string;
    label?: string;
    nonce: number;
  } | null;
  highlightLegalTerms: boolean;
  onToggleLegalTerms: () => void;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedText(
  text: string,
  termPatterns: Map<string, "high" | "medium" | "low">,
  snippet?: string,
  highlightTerms = true
): React.ReactNode {
  const parts: Array<{ start: number; end: number; kind: "snippet" | "high" | "medium" | "low" }> = [];

  if (snippet) {
    const cleanSnippet = snippet.trim();
    if (cleanSnippet.length >= 16) {
      const probe = cleanSnippet.slice(0, Math.min(cleanSnippet.length, 90));
      const idx = text.toLowerCase().indexOf(probe.toLowerCase());
      if (idx !== -1) {
        const end = Math.min(text.length, idx + cleanSnippet.length);
        parts.push({ start: idx, end, kind: "snippet" });
      }
    }
  }

  if (highlightTerms && termPatterns.size > 0) {
    for (const [term, priority] of termPatterns.entries()) {
      const regex = new RegExp(`(?<!\\w)${escapeRegExp(term)}(?!\\w)`, "gi");
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        const start = match.index;
        const end = match.index + match[0].length;
        // Skip overlaps with an already marked snippet or term.
        const overlaps = parts.some((p) => !(end <= p.start || start >= p.end));
        if (!overlaps) {
          parts.push({ start, end, kind: priority });
        }
      }
    }
  }

  if (parts.length === 0) return text;
  parts.sort((a, b) => a.start - b.start);

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  parts.forEach((part, idx) => {
    if (part.start > cursor) {
      nodes.push(text.slice(cursor, part.start));
    }
    const slice = text.slice(part.start, part.end);
    if (part.kind === "snippet") {
      nodes.push(
        <mark
          key={`sn-${idx}`}
          className="rounded px-0.5 bg-[var(--gold)]/30 text-[var(--ink)] underline decoration-[var(--gold)] decoration-2 underline-offset-2"
        >
          {slice}
        </mark>
      );
    } else {
      const cls =
        part.kind === "high"
          ? "bg-[var(--hisoft)] text-[var(--hi)] border-b border-[var(--hi)]/50"
          : part.kind === "medium"
            ? "bg-[var(--medsoft)] text-[var(--med)] border-b border-[var(--med)]/45"
            : "bg-[var(--losoft)] text-[var(--lo)] border-b border-[var(--lo)]/40";
      nodes.push(
        <mark
          key={`tm-${idx}`}
          className={cn("rounded px-1 py-0.25 font-medium", cls)}
          title={`Key legal term (${part.kind} attention)`}
        >
          {slice}
        </mark>
      );
    }
    cursor = part.end;
  });

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }
  return nodes;
}

export function DocumentViewer({
  meta,
  pages,
  legalTerms,
  activeHighlight,
  highlightLegalTerms,
  onToggleLegalTerms,
}: DocumentViewerProps) {
  const pageRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
  const [flashPage, setFlashPage] = React.useState<number | null>(null);

  const termMap = React.useMemo(() => {
    const map = new Map<string, "high" | "medium" | "low">();
    // Sort longer phrases first so "security deposit" matches before "deposit".
    const entries: Array<[string, "high" | "medium" | "low"]> = [];
    for (const item of legalTerms) {
      for (const variant of item.matched_variants) {
        entries.push([variant, item.priority]);
      }
    }
    entries.sort((a, b) => b[0].length - a[0].length);
    for (const [variant, priority] of entries) {
      if (!map.has(variant)) map.set(variant, priority);
    }
    return map;
  }, [legalTerms]);

  React.useEffect(() => {
    if (!activeHighlight) return;
    const target = pageRefs.current[activeHighlight.pageNumber];
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      setFlashPage(activeHighlight.pageNumber);
      const timer = setTimeout(() => setFlashPage(null), 1300);
      return () => clearTimeout(timer);
    }
  }, [activeHighlight]);

  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] overflow-hidden flex flex-col max-h-[calc(100vh-140px)]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[var(--line)] bg-[var(--panel)]">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-4 w-4 text-[var(--gold)] shrink-0" />
          <span className="text-sm font-bold truncate" title={meta.filename}>
            {meta.filename}
          </span>
          <Badge variant="neutral">
            {meta.page_count} {meta.has_page_numbers ? (meta.page_count === 1 ? "page" : "pages") : (meta.page_count === 1 ? "section" : "sections")}
          </Badge>
          {meta.word_count ? (
            <Badge variant="neutral">{meta.word_count.toLocaleString()} words</Badge>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onToggleLegalTerms}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold border transition cursor-pointer",
            highlightLegalTerms
              ? "bg-[var(--accsoft)] text-[var(--acc)] border-[var(--gold)]/40"
              : "bg-transparent text-[var(--mute)] border-[var(--line)] hover:bg-[var(--accsoft)]"
          )}
        >
          <BookOpen className="h-3.5 w-3.5" />
          {highlightLegalTerms ? "Legal terms highlighted" : "Highlight legal terms"}
        </button>
      </div>

      <div className="overflow-y-auto p-5 sm:p-8 bg-[var(--page)] space-y-6">
        {pages.map((page) => {
          const isTarget = activeHighlight?.pageNumber === page.page_number;
          const isFlashing = flashPage === page.page_number;
          const paragraphs = page.text
            .split(/\n+/)
            .map((p) => p.trim())
            .filter(Boolean);

          return (
            <article
              key={page.page_number}
              ref={(el) => {
                pageRefs.current[page.page_number] = el as HTMLDivElement | null;
              }}
              className={cn(
                "rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5 sm:p-7 transition-shadow",
                isFlashing && "flash-highlight",
                isTarget && "border-[var(--gold)]"
              )}
            >
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-[var(--line)]">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--mute)]">
                  {formatPageRef(page.page_number, meta.has_page_numbers)}
                </span>
                {isTarget && activeHighlight?.label ? (
                  <Badge variant="default">{activeHighlight.label}</Badge>
                ) : null}
              </div>

              <div className="font-legal-serif text-[16.5px] leading-[1.72] text-[var(--ink)] space-y-3.5">
                {paragraphs.map((para, idx) => (
                  <p key={idx} className="m-0 whitespace-pre-wrap">
                    {renderHighlightedText(
                      para,
                      termMap,
                      isTarget ? activeHighlight?.snippet : undefined,
                      highlightLegalTerms
                    )}
                  </p>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
