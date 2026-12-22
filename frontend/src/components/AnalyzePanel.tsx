"use client";

import * as React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { ArrowUpRight, Sparkles, Tag, ShieldAlert } from "lucide-react";
import type { AnalyzeResponse } from "@/lib/types";
import { formatPageRef } from "@/lib/utils";
import { Badge } from "./ui/badge";

interface AnalyzePanelProps {
  data: AnalyzeResponse;
  onJumpToPage: (pageNumber: number, snippet?: string, label?: string) => void;
}

export function AnalyzePanel({ data, onJumpToPage }: AnalyzePanelProps) {
  const [subTab, setSubTab] = React.useState<"summary" | "keywords" | "terms">(
    "summary"
  );

  const chartData = React.useMemo(
    () =>
      data.keywords.slice(0, 10).map((kw) => ({
        name: kw.term.length > 16 ? `${kw.term.slice(0, 14)}…` : kw.term,
        fullTerm: kw.term,
        score: Number((kw.normalized_score * 100).toFixed(1)),
        rawScore: kw.score,
        isLegal: kw.is_legal_term,
        pages: kw.pages,
      })),
    [data.keywords]
  );

  const highCount = data.legal_terms.filter((t) => t.priority === "high").length;
  const medCount = data.legal_terms.filter((t) => t.priority === "medium").length;
  const lowCount = data.legal_terms.filter((t) => t.priority === "low").length;

  return (
    <div className="flex flex-col h-full">
      {/* Sub-navigation */}
      <div className="flex border-b border-[var(--line)] px-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setSubTab("summary")}
          className={`flex items-center gap-1.5 px-3 py-3 text-sm font-semibold border-b-2 whitespace-nowrap cursor-pointer transition ${
            subTab === "summary"
              ? "border-[var(--acc)] text-[var(--ink)]"
              : "border-transparent text-[var(--mute)] hover:text-[var(--ink)]"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Summary
          <Badge variant="neutral" className="ml-0.5 text-[10px] px-1.5">
            {data.summary.length}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("keywords")}
          className={`flex items-center gap-1.5 px-3 py-3 text-sm font-semibold border-b-2 whitespace-nowrap cursor-pointer transition ${
            subTab === "keywords"
              ? "border-[var(--acc)] text-[var(--ink)]"
              : "border-transparent text-[var(--mute)] hover:text-[var(--ink)]"
          }`}
        >
          <Tag className="h-3.5 w-3.5" />
          Keywords
          <Badge variant="neutral" className="ml-0.5 text-[10px] px-1.5">
            {data.keywords.length}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("terms")}
          className={`flex items-center gap-1.5 px-3 py-3 text-sm font-semibold border-b-2 whitespace-nowrap cursor-pointer transition ${
            subTab === "terms"
              ? "border-[var(--acc)] text-[var(--ink)]"
              : "border-transparent text-[var(--mute)] hover:text-[var(--ink)]"
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          Legal Terms
          <Badge variant="high" className="ml-0.5 text-[10px] px-1.5">
            {data.legal_terms.length}
          </Badge>
        </button>
      </div>

      {/* Body */}
      <div className="p-4 overflow-y-auto flex-1 space-y-4">
        {subTab === "summary" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--mute)]">
                Extractive Summary · Ranked by TF-IDF
              </p>
              <Badge variant="default">Algorithm 1</Badge>
            </div>
            <p className="text-xs text-[var(--mute)] leading-relaxed">
              Top-ranked sentences extracted verbatim from your document in reading order. Click any page reference to highlight it in the viewer.
            </p>

            <div className="space-y-3">
              {data.summary.map((item) => (
                <div
                  key={item.sentence_index}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 p-3.5 space-y-2 hover:border-[var(--gold)] transition"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="default">Rank #{item.rank}</Badge>
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToPage(
                            item.page_number,
                            item.text,
                            `Summary #${item.rank}`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--panel)] border border-[var(--line)] px-2 py-0.5 text-xs font-semibold text-[var(--acc)] hover:bg-[var(--accsoft)] cursor-pointer"
                      >
                        {formatPageRef(
                          item.page_number,
                          data.document.has_page_numbers
                        )}
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--mute)]">
                      Rel. weight {Math.round(item.score * 100)}%
                    </span>
                  </div>

                  <p className="font-legal-serif text-[15px] leading-relaxed text-[var(--ink)]">
                    {item.text}
                  </p>

                  {item.legal_terms.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {item.legal_terms.map((term) => (
                        <Badge key={term} variant="medium" className="text-[11px]">
                          {term}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {subTab === "keywords" && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--mute)]">
                Top TF-IDF Keyword Weights
              </p>
              <p className="text-xs text-[var(--mute)] mt-1">
                Relative salience across sentences (gold bars mark recognized legal terminology).
              </p>
            </div>

            {chartData.length > 0 ? (
              <div className="h-64 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)]/40 p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                  >
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: "var(--mute)" }}
                      unit="%"
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={108}
                      tick={{ fontSize: 11, fill: "var(--ink)" }}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--accsoft)", opacity: 0.4 }}
                      contentStyle={{
                        background: "var(--panel)",
                        border: "1px solid var(--line)",
                        borderRadius: "10px",
                        fontSize: "12px",
                        color: "var(--ink)",
                      }}
                      formatter={(_value, _name, item) => [
                        `TF-IDF ${item.payload.rawScore} (${item.payload.score}%)`,
                        item.payload.fullTerm,
                      ]}
                    />
                    <Bar dataKey="score" radius={[0, 6, 6, 0]}>
                      {chartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.isLegal ? "var(--gold)" : "var(--acc)"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-[var(--mute)]">
                Not enough distinct keywords found to plot.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {data.keywords.map((kw) => (
                <button
                  key={kw.term}
                  type="button"
                  onClick={() =>
                    kw.pages[0] &&
                    onJumpToPage(kw.pages[0], kw.term, `Keyword: ${kw.term}`)
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    kw.is_legal_term
                      ? "bg-[var(--accsoft)] border-[var(--gold)]/45 text-[var(--acc)]"
                      : "bg-[var(--panel)] border-[var(--line)] text-[var(--ink)] hover:bg-[var(--accsoft)]"
                  }`}
                >
                  <span>{kw.term}</span>
                  <span className="text-[10px] text-[var(--mute)]">
                    {kw.score.toFixed(3)}
                  </span>
                  {kw.pages.length > 0 && (
                    <span className="text-[10px] text-[var(--gold)] font-bold">
                      p.{kw.pages.join(",")}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {subTab === "terms" && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[var(--hisoft)] text-[var(--hi)] p-3 text-center">
                <div className="text-2xl font-bold leading-none">{highCount}</div>
                <div className="text-[11px] font-semibold mt-1">High Attention</div>
              </div>
              <div className="rounded-xl bg-[var(--medsoft)] text-[var(--med)] p-3 text-center">
                <div className="text-2xl font-bold leading-none">{medCount}</div>
                <div className="text-[11px] font-semibold mt-1">Medium</div>
              </div>
              <div className="rounded-xl bg-[var(--losoft)] text-[var(--lo)] p-3 text-center">
                <div className="text-2xl font-bold leading-none">{lowCount}</div>
                <div className="text-[11px] font-semibold mt-1">Standard</div>
              </div>
            </div>

            {data.legal_terms.length === 0 ? (
              <p className="text-sm text-[var(--mute)]">
                No cataloged legal keywords (such as termination, liability, or confidentiality) were detected in this document.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.legal_terms.map((item) => (
                  <div
                    key={item.term}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/50 p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            item.priority === "high"
                              ? "high"
                              : item.priority === "medium"
                                ? "medium"
                                : "low"
                          }
                        >
                          {item.priority === "high"
                            ? "High"
                            : item.priority === "medium"
                              ? "Medium"
                              : "Standard"}
                        </Badge>
                        <span className="text-sm font-bold text-[var(--ink)]">
                          {item.term}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[var(--mute)]">
                        {item.count} {item.count === 1 ? "hit" : "hits"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mute)]">
                      <span>{item.category}</span>
                      <div className="flex flex-wrap gap-1">
                        {item.pages.map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() =>
                              onJumpToPage(
                                p,
                                item.matched_variants[0],
                                item.term
                              )
                            }
                            className="inline-flex items-center gap-0.5 rounded bg-[var(--accsoft)] px-2 py-0.5 font-semibold text-[var(--acc)] hover:brightness-95 cursor-pointer"
                          >
                            {formatPageRef(p, data.document.has_page_numbers)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
