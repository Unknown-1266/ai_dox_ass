"use client";

import * as React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
} from "recharts";
import {
  AlertTriangle,
  FileUp,
  GitCompareArrows,
  Loader2,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { compareDocumentsApi } from "@/lib/api";
import {
  createSampleFile,
  SAMPLE_RENTAL_A,
  SAMPLE_RENTAL_B,
} from "@/lib/samples";
import type { CompareResponse } from "@/lib/types";
import { formatPageRef } from "@/lib/utils";
import { Alert } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

interface CompareViewProps {
  defaultFileA?: File | null;
}

export function CompareView({ defaultFileA }: CompareViewProps) {
  const [fileA, setFileA] = React.useState<File | null>(defaultFileA ?? null);
  const [fileB, setFileB] = React.useState<File | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<CompareResponse | null>(null);

  const inputARef = React.useRef<HTMLInputElement | null>(null);
  const inputBRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (defaultFileA && !fileA) {
      setFileA(defaultFileA);
    }
  }, [defaultFileA, fileA]);

  const runComparison = async (a: File, b: File) => {
    setLoading(true);
    setError(null);
    try {
      const data = await compareDocumentsApi(a, b, 5);
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not compare documents."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSamples = () => {
    const a = createSampleFile("Residential_Rental_Agreement.txt", SAMPLE_RENTAL_A);
    const b = createSampleFile("Commercial_Office_Lease.txt", SAMPLE_RENTAL_B);
    setFileA(a);
    setFileB(b);
    void runComparison(a, b);
  };

  const gaugeData = result
    ? [
        {
          name: "Similarity",
          value: result.similarity_percentage,
          fill:
            result.similarity_percentage >= 65
              ? "var(--lo)"
              : result.similarity_percentage >= 35
                ? "var(--gold)"
                : "var(--acc)",
        },
      ]
    : [];

  const sharedChartData = result
    ? result.shared_keywords.slice(0, 8).map((kw) => ({
        term: kw.term.length > 14 ? `${kw.term.slice(0, 12)}…` : kw.term,
        fullTerm: kw.term,
        docA: Number((kw.weight_a * 100).toFixed(1)),
        docB: Number((kw.weight_b * 100).toFixed(1)),
      }))
    : [];

  return (
    <div className="space-y-6">
      {/* Legal equivalence disclaimer (always visible in Compare mode) */}
      <Alert variant="warning">
        <AlertTriangle className="h-5 w-5 text-[var(--med)] shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-[var(--ink)] text-sm">
            Important Notice: Text Similarity ≠ Legal Equivalence
          </p>
          <p className="text-xs text-[var(--mute)] mt-0.5 leading-relaxed">
            Cosine similarity over TF-IDF vectors measures shared wording only. Two agreements with a high similarity percentage can still impose opposite legal obligations (for example, differences in dates, amounts, notice periods, or negation such as &ldquo;shall&rdquo; vs. &ldquo;shall not&rdquo;). Always seek qualified legal review.
          </p>
        </div>
      </Alert>

      {/* Upload cards */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <GitCompareArrows className="h-5 w-5 text-[var(--gold)]" />
              Compare Two Legal Documents
            </CardTitle>
            <CardDescription>
              Upload two text-based PDF or TXT files to compute TF-IDF cosine similarity and align overlapping passages with page references.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={handleLoadSamples} disabled={loading}>
            <Sparkles className="h-3.5 w-3.5" />
            Try sample pair
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Doc A */}
            <div className="rounded-xl border-2 border-dashed border-[var(--line)] bg-[var(--bg)]/50 p-5 text-center space-y-2 hover:border-[var(--gold)] transition">
              <FileUp className="h-6 w-6 mx-auto text-[var(--acc)]" />
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--mute)]">
                Document A
              </p>
              <p className="text-sm font-semibold truncate px-2">
                {fileA ? fileA.name : "No file selected"}
              </p>
              <div className="pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => inputARef.current?.click()}
                >
                  {fileA ? "Change file A" : "Choose PDF / TXT"}
                </Button>
                <input
                  ref={inputARef}
                  type="file"
                  accept=".pdf,.txt"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setFileA(f);
                  }}
                />
              </div>
            </div>

            {/* Doc B */}
            <div className="rounded-xl border-2 border-dashed border-[var(--line)] bg-[var(--bg)]/50 p-5 text-center space-y-2 hover:border-[var(--gold)] transition">
              <FileUp className="h-6 w-6 mx-auto text-[var(--acc)]" />
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--mute)]">
                Document B
              </p>
              <p className="text-sm font-semibold truncate px-2">
                {fileB ? fileB.name : "No file selected"}
              </p>
              <div className="pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => inputBRef.current?.click()}
                >
                  {fileB ? "Change file B" : "Choose PDF / TXT"}
                </Button>
                <input
                  ref={inputBRef}
                  type="file"
                  accept=".pdf,.txt"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setFileB(f);
                  }}
                />
              </div>
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </Alert>
          )}

          <div className="flex justify-end">
            <Button
              size="lg"
              disabled={!fileA || !fileB || loading}
              onClick={() => fileA && fileB && void runComparison(fileA, fileB)}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Computing cosine similarity…
                </>
              ) : (
                <>
                  <GitCompareArrows className="h-4 w-4" />
                  Compare documents
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Similarity gauge */}
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="text-sm">Text Similarity Score</CardTitle>
                <CardDescription>
                  Cosine similarity between TF-IDF document vectors
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center">
                <div className="relative h-52 w-full max-w-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart
                      cx="50%"
                      cy="50%"
                      innerRadius="68%"
                      outerRadius="95%"
                      barSize={16}
                      data={gaugeData}
                      startAngle={220}
                      endAngle={-40}
                    >
                      <PolarAngleAxis
                        type="number"
                        domain={[0, 100]}
                        angleAxisId={0}
                        tick={false}
                      />
                      <RadialBar
                        background={{ fill: "var(--line)" }}
                        dataKey="value"
                        cornerRadius={10}
                      />
                    </RadialBarChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-4xl font-bold tracking-tight text-[var(--ink)] tabular-nums">
                      {result.similarity_percentage.toFixed(1)}%
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--mute)] mt-1">
                      cos(θ) = {result.similarity_score.toFixed(4)}
                    </span>
                  </div>
                </div>
                <Badge variant="default" className="mt-1">
                  {result.overlap_band}
                </Badge>
                <p className="text-xs text-[var(--mute)] text-center mt-3 leading-relaxed">
                  {result.document_a.filename} ({result.document_a.page_count}p) vs.{" "}
                  {result.document_b.filename} ({result.document_b.page_count}p)
                </p>
              </CardContent>
            </Card>

            {/* Shared keywords chart */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-sm">Shared Keyword Overlap</CardTitle>
                <CardDescription>
                  Comparing normalized TF-IDF weights of terms appearing in both documents
                </CardDescription>
              </CardHeader>
              <CardContent>
                {sharedChartData.length > 0 ? (
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sharedChartData}
                        margin={{ top: 8, right: 16, left: 0, bottom: 20 }}
                      >
                        <XAxis
                          dataKey="term"
                          tick={{ fontSize: 11, fill: "var(--ink)" }}
                          angle={-15}
                          textAnchor="end"
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "var(--mute)" }}
                          unit="%"
                        />
                        <Tooltip
                          contentStyle={{
                            background: "var(--panel)",
                            border: "1px solid var(--line)",
                            borderRadius: "10px",
                            fontSize: "12px",
                            color: "var(--ink)",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                        <Bar
                          dataKey="docA"
                          name={result.document_a.filename.slice(0, 22)}
                          fill="var(--acc)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="docB"
                          name={result.document_b.filename.slice(0, 22)}
                          fill="var(--gold)"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--mute)]">
                    No significant overlapping keywords were found between these two documents.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 pt-4 border-t border-[var(--line)]">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--mute)] mb-2">
                      Distinct to Document A
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {result.unique_to_a.slice(0, 8).map((k) => (
                        <Badge key={k.term} variant="neutral">
                          {k.term}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--mute)] mb-2">
                      Distinct to Document B
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {result.unique_to_b.slice(0, 8).map((k) => (
                        <Badge key={k.term} variant="outline">
                          {k.term}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Matching passage pairs */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Most Similar Passages (with Page References)
              </CardTitle>
              <CardDescription>
                Cross-document passage pairs ranked by cosine similarity — verify differences manually before drawing legal conclusions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {result.matching_passages.length === 0 ? (
                <p className="text-sm text-[var(--mute)]">
                  No passage pairs exceeded the lexical overlap threshold.
                </p>
              ) : (
                result.matching_passages.map((pair, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/50 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--mute)]">
                        Passage Pair #{idx + 1}
                      </span>
                      <Badge variant="default">
                        {pair.similarity_percentage.toFixed(1)}% text overlap
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3 space-y-1.5">
                        <Badge variant="neutral">
                          Doc A ·{" "}
                          {formatPageRef(
                            pair.doc_a_page,
                            result.document_a.has_page_numbers
                          )}
                        </Badge>
                        <p className="font-legal-serif text-[14.5px] leading-relaxed">
                          {pair.doc_a_passage}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3 space-y-1.5">
                        <Badge variant="neutral">
                          Doc B ·{" "}
                          {formatPageRef(
                            pair.doc_b_page,
                            result.document_b.has_page_numbers
                          )}
                        </Badge>
                        <p className="font-legal-serif text-[14.5px] leading-relaxed">
                          {pair.doc_b_passage}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
