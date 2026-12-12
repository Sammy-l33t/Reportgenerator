"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  Download,
  Loader2,
} from "lucide-react";
import { ReportViewData } from "@/lib/chatReportParser";
import {
  captureElementAsPngBlob,
  copyElementPhotoForWhatsApp,
  triggerPngDownload,
} from "@/lib/captureReportImage";
import { SurakshaLogo } from "@/components/SurakshaLogo";

interface ReportCardProps {
  report: ReportViewData;
  fileName: string;
  showDispositions: boolean;
  showTopDispositionPerAgent: boolean;
  totalWithOthers: number;
  isPreview?: boolean;
}

type ActionFeedback =
  | { type: "idle" }
  | { type: "copying" }
  | { type: "copied" }
  | { type: "downloaded_fallback" }
  | { type: "downloading" }
  | { type: "text_copied" }
  | { type: "error"; message: string };

function buildWhatsAppTextSummary(report: ReportViewData): string {
  const header =
    report.variant === "with_others"
      ? "*Suraksha Diagnostics — WhatsApp Chat Count (Including 'Others')*"
      : "*Suraksha Diagnostics — WhatsApp Chat Count (Without 'Others')*";
  const dateLine = report.dateRangeLabel
    ? `Period: ${report.dateRangeLabel}`
    : "";
  const lines = [
    header,
    ...(dateLine ? [dateLine] : []),
    `Total chats: *${report.totalChats.toLocaleString("en-IN")}* | Agents: *${report.agentCount}*`,
    ...(report.variant === "without_others"
      ? [`Excluded ('Others'): ${report.excludedChats.toLocaleString("en-IN")} vs ${report.totalChats + report.excludedChats} total`]
      : []),
    "",
    "*Agent-wise count:*",
    ...report.agents.map(
      (a) =>
        `${a.rank}. ${a.name}${a.code ? ` (${a.code})` : ""} — *${a.count.toLocaleString("en-IN")}* (${a.sharePercent.toFixed(1)}%)`
    ),
  ];

  if (report.categories.length > 0) {
    lines.push("", "*Disposition categories:*");
    report.categories.forEach((c) => {
      lines.push(`- ${c.name}: ${c.count.toLocaleString("en-IN")} (${c.sharePercent.toFixed(1)}%)`);
    });
  }

  return lines.join("\n");
}

export function ReportCard({
  report,
  fileName,
  showDispositions,
  showTopDispositionPerAgent,
  totalWithOthers,
  isPreview = false,
}: ReportCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [feedback, setFeedback] = useState<ActionFeedback>({ type: "idle" });

  const isWithOthers = report.variant === "with_others";
  const accentColor = isWithOthers ? "#0A3F6B" : "#15803D";
  const signatureColor = isWithOthers ? "#ED1C24" : "#16A34A";

  const exportFileSlug = isWithOthers
    ? "suraksha-chat-count-with-others"
    : "suraksha-chat-count-without-others";

  const handleCopyPhoto = async () => {
    if (!cardRef.current) return;
    setFeedback({ type: "copying" });
    try {
      const result = await copyElementPhotoForWhatsApp(
        cardRef.current,
        `${exportFileSlug}.png`
      );
      setFeedback(
        result === "copied"
          ? { type: "copied" }
          : { type: "downloaded_fallback" }
      );
      setTimeout(() => setFeedback({ type: "idle" }), 3500);
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Unable to capture report image",
      });
      setTimeout(() => setFeedback({ type: "idle" }), 4000);
    }
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setFeedback({ type: "downloading" });
    try {
      const blob = await captureElementAsPngBlob(cardRef.current);
      triggerPngDownload(blob, `${exportFileSlug}.png`);
      setFeedback({ type: "idle" });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Unable to export PNG image",
      });
      setTimeout(() => setFeedback({ type: "idle" }), 4000);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppTextSummary(report));
      setFeedback({ type: "text_copied" });
      setTimeout(() => setFeedback({ type: "idle" }), 2500);
    } catch {
      setFeedback({
        type: "error",
        message: "Clipboard text copy was blocked by the browser",
      });
      setTimeout(() => setFeedback({ type: "idle" }), 3000);
    }
  };

  const maxAgentCount = report.agents[0]?.count || 1;
  const netRatio =
    totalWithOthers > 0 ? (report.totalChats / totalWithOthers) * 100 : 100;

  return (
    <div className="flex flex-col gap-3">
      {/* Quiet Action Strip outside capture root */}
      {!isPreview && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#111827]/10 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: signatureColor }}
            />
            <span className="text-[14px] font-medium text-[#111827]">
              {isWithOthers
                ? "Including 'Others'"
                : "Without 'Others'"}
            </span>
            <span className="font-mono-tabular text-[12px] text-[#6B7487]">
              {report.totalChats.toLocaleString("en-IN")} chats
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPhoto}
              disabled={
                feedback.type === "copying" || feedback.type === "downloading"
              }
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#0A3F6B] px-4 text-[13px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#083256] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {feedback.type === "copying" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  <span>Rendering photo</span>
                </>
              ) : feedback.type === "copied" ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                  <span>Copied. Paste in WhatsApp</span>
                </>
              ) : feedback.type === "downloaded_fallback" ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                  <span>Saved PNG</span>
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" strokeWidth={1.5} />
                  <span>Copy photo for WhatsApp</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={
                feedback.type === "copying" || feedback.type === "downloading"
              }
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[#111827]/10 bg-[#ECEFF4] px-3 text-[13px] font-medium text-[#111827] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#E2E6EE] active:scale-[0.98] disabled:opacity-60"
            >
              {feedback.type === "downloading" ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#4B5565]" strokeWidth={1.5} />
              ) : (
                <Download className="h-4 w-4 text-[#4B5565]" strokeWidth={1.5} />
              )}
              <span>PNG</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[#111827]/10 bg-white px-3 text-[13px] font-medium text-[#4B5565] transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#F5F7FA] hover:text-[#111827] active:scale-[0.98]"
              title="Copy formatted WhatsApp text summary"
            >
              {feedback.type === "text_copied" ? (
                <>
                  <Check className="h-4 w-4 text-[#16A34A]" strokeWidth={1.5} />
                  <span>Text copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#6B7487]" strokeWidth={1.5} />
                  <span>Text</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {feedback.type === "error" && (
        <div className="rounded-lg border border-[#DC2626]/20 bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#DC2626]">
          {feedback.message}
        </div>
      )}

      {/* Exportable Suraksha Diagnostics Sheet — strictly explicit hex/rgba for html2canvas */}
      <div
        ref={cardRef}
        style={{
          backgroundColor: "#FFFFFF",
          border: "1px solid rgba(17, 24, 39, 0.1)",
          borderRadius: "16px",
          overflow: "hidden",
          color: "#111827",
          fontFamily:
            '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)",
        }}
      >
        {/* Brand Header */}
        <div
          style={{
            backgroundColor: "#0A3F6B",
            padding: "16px 20px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <SurakshaLogo
            variant="light"
            compact
            subtitle="WhatsApp Operations"
          />

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              backgroundColor: "rgba(255, 255, 255, 0.1)",
              border: "1px solid rgba(255, 255, 255, 0.18)",
              color: "#FFFFFF",
              fontSize: "12px",
              fontWeight: 500,
              padding: "4px 12px",
              borderRadius: "6px",
            }}
          >
            <span
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "999px",
                backgroundColor: isWithOthers ? "#FCA5A5" : "#4ADE80",
              }}
            />
            <span>{isWithOthers ? "Including 'Others'" : "Without 'Others'"}</span>
          </div>
        </div>

        {/* Signature 2px Diagnostic Pulse Line */}
        <div style={{ height: "2px", backgroundColor: signatureColor }} />

        {/* Report Title & Meta */}
        <div
          style={{
            backgroundColor: "#F8FAFC",
            borderBottom: "1px solid rgba(17, 24, 39, 0.08)",
            padding: "12px 20px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "15px",
                fontWeight: 600,
                color: "#111827",
                lineHeight: 1.3,
              }}
            >
              WhatsApp chat count report
            </div>
            <div
              style={{
                fontSize: "12px",
                color: "#4B5565",
                marginTop: "2px",
              }}
            >
              {isWithOthers
                ? "All dispositions included"
                : `${report.excludedChats.toLocaleString("en-IN")} 'Others' chats excluded vs ${totalWithOthers.toLocaleString("en-IN")} total`}
            </div>
          </div>

          <div style={{ textAlign: "right" }}>
            {report.dateRangeLabel && (
              <div
                style={{
                  fontFamily:
                    '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "12px",
                  fontWeight: 500,
                  color: "#111827",
                }}
              >
                {report.dateRangeLabel}
              </div>
            )}
            <div
              style={{
                fontFamily:
                  '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                fontSize: "11px",
                color: "#6B7487",
                marginTop: "2px",
              }}
            >
              {fileName}
            </div>
          </div>
        </div>

        {/* 3 Uniform Stat Figures — neutral cards, numbers + label + comparison only */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: "12px",
            padding: "16px 20px",
          }}
        >
          <div
            style={{
              backgroundColor: "#FFFFFF",
              border: "1px solid rgba(17, 24, 39, 0.08)",
              borderRadius: "8px",
              padding: "12px",
            }}
          >
            <div
              style={{
                fontSize: "12px",
                fontWeight: 400,
                color: "#4B5565",
              }}
            >
              Total chats
            </div>
            <div
              style={{
                fontFamily:
                  '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                fontVariantNumeric: "tabular-nums",
                fontSize: "24px",
                fontWeight: 500,
                color: "#111827",
                lineHeight: 1.15,
                marginTop: "8px",
              }}
            >
              {report.totalChats.toLocaleString("en-IN")}
            </div>
            <div
              style={{
                fontSize: "12px",
                color: "#6B7487",
                marginTop: "4px",
              }}
            >
              {isWithOthers
                ? "All dispositions"
                : `${netRatio.toFixed(1)}% of ${totalWithOthers.toLocaleString("en-IN")} total`}
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#FFFFFF",
              border: "1px solid rgba(17, 24, 39, 0.08)",
              borderRadius: "8px",
              padding: "12px",
            }}
          >
            <div
              style={{
                fontSize: "12px",
                fontWeight: 400,
                color: "#4B5565",
              }}
            >
              Active agents
            </div>
            <div
              style={{
                fontFamily:
                  '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                fontVariantNumeric: "tabular-nums",
                fontSize: "24px",
                fontWeight: 500,
                color: "#111827",
                lineHeight: 1.15,
                marginTop: "8px",
              }}
            >
              {report.agentCount}
            </div>
            <div
              style={{
                fontSize: "12px",
                color: "#6B7487",
                marginTop: "4px",
              }}
            >
              Avg {report.averagePerAgent.toFixed(1)} per agent
            </div>
          </div>

          {isWithOthers ? (
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid rgba(17, 24, 39, 0.08)",
                borderRadius: "8px",
                padding: "12px",
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 400,
                  color: "#4B5565",
                }}
              >
                Highest volume
              </div>
              <div
                style={{
                  fontFamily:
                    '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "24px",
                  fontWeight: 500,
                  color: "#0A3F6B",
                  lineHeight: 1.15,
                  marginTop: "8px",
                }}
              >
                {report.topAgent
                  ? report.topAgent.count.toLocaleString("en-IN")
                  : "0"}
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "#4B5565",
                  marginTop: "4px",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {report.topAgent ? report.topAgent.name : "No agent"}
              </div>
            </div>
          ) : (
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid rgba(17, 24, 39, 0.08)",
                borderRadius: "8px",
                padding: "12px",
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 400,
                  color: "#4B5565",
                }}
              >
                Excluded (&apos;Others&apos;)
              </div>
              <div
                style={{
                  fontFamily:
                    '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "24px",
                  fontWeight: 500,
                  color: "#16A34A",
                  lineHeight: 1.15,
                  marginTop: "8px",
                }}
              >
                {report.excludedChats.toLocaleString("en-IN")}
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "#6B7487",
                  marginTop: "4px",
                }}
              >
                Removed from {totalWithOthers.toLocaleString("en-IN")}
              </div>
            </div>
          )}
        </div>

        {/* Agent-wise Table */}
        <div style={{ padding: "0 20px 16px 20px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "8px",
            }}
          >
            <div
              style={{
                fontSize: "13px",
                fontWeight: 500,
                color: "#111827",
              }}
            >
              Agent breakdown
            </div>
            <div
              style={{
                fontFamily:
                  '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                fontSize: "12px",
                color: "#6B7487",
              }}
            >
              {report.agents.length} agents
            </div>
          </div>

          <div
            style={{
              border: "1px solid rgba(17, 24, 39, 0.08)",
              borderRadius: "8px",
              overflow: "hidden",
            }}
          >
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "13px",
              }}
            >
              <thead>
                <tr
                  style={{
                    backgroundColor: "#F5F7FA",
                    borderBottom: "1px solid rgba(17, 24, 39, 0.08)",
                    color: "#4B5565",
                    textAlign: "left",
                  }}
                >
                  <th
                    style={{
                      padding: "8px 12px",
                      fontWeight: 500,
                      width: "40px",
                      fontSize: "12px",
                    }}
                  >
                    #
                  </th>
                  <th
                    style={{
                      padding: "8px 12px",
                      fontWeight: 500,
                      fontSize: "12px",
                    }}
                  >
                    Agent
                  </th>
                  <th
                    style={{
                      padding: "8px 12px",
                      fontWeight: 500,
                      textAlign: "right",
                      fontSize: "12px",
                      width: "76px",
                    }}
                  >
                    Chats
                  </th>
                  <th
                    style={{
                      padding: "8px 12px",
                      fontWeight: 500,
                      textAlign: "right",
                      fontSize: "12px",
                      width: "96px",
                    }}
                  >
                    Share
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.agents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      style={{
                        padding: "20px",
                        textAlign: "center",
                        color: "#6B7487",
                      }}
                    >
                      No chats matched this filter
                    </td>
                  </tr>
                ) : (
                  report.agents.map((agent, index) => {
                    const barPct = Math.max(
                      4,
                      Math.round((agent.count / maxAgentCount) * 100)
                    );
                    const isEven = index % 2 === 1;
                    return (
                      <tr
                        key={`${agent.name}-${agent.rank}`}
                        style={{
                          backgroundColor: isEven ? "#FAFBFD" : "#FFFFFF",
                          borderBottom: "1px solid rgba(17, 24, 39, 0.06)",
                        }}
                      >
                        <td
                          style={{
                            padding: "8px 12px",
                            fontFamily:
                              '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                            fontVariantNumeric: "tabular-nums",
                            fontSize: "12px",
                            color: agent.rank === 1 ? "#0A3F6B" : "#6B7487",
                            fontWeight: agent.rank === 1 ? 600 : 400,
                            verticalAlign: "middle",
                          }}
                        >
                          {agent.rank}
                        </td>
                        <td style={{ padding: "8px 12px", verticalAlign: "middle" }}>
                          <div
                            style={{
                              fontWeight: 500,
                              color: "#111827",
                              fontSize: "13px",
                            }}
                          >
                            {agent.name}
                            {agent.code && (
                              <span
                                style={{
                                  marginLeft: "8px",
                                  fontFamily:
                                    '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                                  fontSize: "11px",
                                  fontWeight: 400,
                                  color: "#6B7487",
                                }}
                              >
                                {agent.code}
                              </span>
                            )}
                          </div>
                          {showTopDispositionPerAgent && (
                            <div
                              style={{
                                fontSize: "12px",
                                color: "#6B7487",
                                marginTop: "2px",
                              }}
                            >
                              {agent.topDisposition}
                            </div>
                          )}
                        </td>
                        <td
                          style={{
                            padding: "8px 12px",
                            textAlign: "right",
                            fontFamily:
                              '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                            fontVariantNumeric: "tabular-nums",
                            fontWeight: 500,
                            fontSize: "13px",
                            color: "#111827",
                            verticalAlign: "middle",
                          }}
                        >
                          {agent.count.toLocaleString("en-IN")}
                        </td>
                        <td style={{ padding: "8px 12px", verticalAlign: "middle" }}>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "flex-end",
                              gap: "4px",
                            }}
                          >
                            <span
                              style={{
                                fontFamily:
                                  '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                                fontVariantNumeric: "tabular-nums",
                                fontSize: "12px",
                                color: "#4B5565",
                              }}
                            >
                              {agent.sharePercent.toFixed(1)}%
                            </span>
                            <div
                              style={{
                                width: "64px",
                                height: "4px",
                                backgroundColor: "#ECEFF4",
                                borderRadius: "2px",
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  width: `${barPct}%`,
                                  height: "100%",
                                  backgroundColor:
                                    agent.rank === 1 ? accentColor : "#94A3B8",
                                  borderRadius: "2px",
                                }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr
                  style={{
                    backgroundColor: "#ECEFF4",
                    borderTop: "1px solid rgba(17, 24, 39, 0.12)",
                    color: "#111827",
                  }}
                >
                  <td
                    colSpan={2}
                    style={{
                      padding: "8px 12px",
                      fontWeight: 600,
                      fontSize: "13px",
                    }}
                  >
                    Total
                  </td>
                  <td
                    style={{
                      padding: "8px 12px",
                      textAlign: "right",
                      fontFamily:
                        '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                      fontVariantNumeric: "tabular-nums",
                      fontWeight: 600,
                      fontSize: "13px",
                    }}
                  >
                    {report.totalChats.toLocaleString("en-IN")}
                  </td>
                  <td
                    style={{
                      padding: "8px 12px",
                      textAlign: "right",
                      fontFamily:
                        '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                      fontVariantNumeric: "tabular-nums",
                      fontWeight: 500,
                      fontSize: "12px",
                      color: "#4B5565",
                    }}
                  >
                    100.0%
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Category & Top Disposition Breakdown */}
        {showDispositions && report.categories.length > 0 && (
          <div style={{ padding: "0 20px 16px 20px" }}>
            <div
              style={{
                backgroundColor: "#F8FAFC",
                border: "1px solid rgba(17, 24, 39, 0.08)",
                borderRadius: "8px",
                padding: "12px",
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 500,
                  color: "#111827",
                  marginBottom: "8px",
                }}
              >
                Disposition categories
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                  marginBottom: "12px",
                }}
              >
                {report.categories.map((cat) => (
                  <div
                    key={cat.name}
                    style={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid rgba(17, 24, 39, 0.08)",
                      borderRadius: "6px",
                      padding: "4px 8px",
                      fontSize: "12px",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span style={{ color: "#111827", fontWeight: 500 }}>
                      {cat.name}
                    </span>
                    <span
                      style={{
                        fontFamily:
                          '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                        fontVariantNumeric: "tabular-nums",
                        color: "#0A3F6B",
                        fontWeight: 500,
                      }}
                    >
                      {cat.count.toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>

              <div
                style={{
                  fontSize: "12px",
                  color: "#4B5565",
                  marginBottom: "8px",
                }}
              >
                Top dispositions
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: "4px 16px",
                }}
              >
                {report.dispositions.slice(0, 6).map((d) => (
                  <div
                    key={d.name}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "8px",
                      fontSize: "12px",
                      padding: "4px 0",
                      borderBottom: "1px solid rgba(17, 24, 39, 0.06)",
                    }}
                  >
                    <span
                      style={{
                        color: "#4B5565",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {d.name}
                    </span>
                    <span
                      style={{
                        fontFamily:
                          '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
                        fontVariantNumeric: "tabular-nums",
                        fontWeight: 500,
                        color: "#111827",
                        flexShrink: 0,
                      }}
                    >
                      {d.count.toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Excluded Summary Note */}
        {!isWithOthers && report.excludedDispositionsSummary.length > 0 && (
          <div style={{ padding: "0 20px 16px 20px" }}>
            <div
              style={{
                backgroundColor: "#F8FAFC",
                border: "1px solid rgba(17, 24, 39, 0.08)",
                borderRadius: "8px",
                padding: "8px 12px",
                fontSize: "12px",
                color: "#4B5565",
              }}
            >
              Excluded:{" "}
              {report.excludedDispositionsSummary
                .map((item) => `${item.name} (${item.count})`)
                .join(", ")}
            </div>
          </div>
        )}

        {/* Sheet Footer */}
        <div
          style={{
            backgroundColor: "#F5F7FA",
            borderTop: "1px solid rgba(17, 24, 39, 0.08)",
            padding: "8px 20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "12px",
            color: "#6B7487",
          }}
        >
          <span>Suraksha Diagnostics — WhatsApp Chat Count Generator</span>
          <span
            style={{
              fontFamily:
                '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
            }}
          >
            {new Date().toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>
      </div>
    </div>
  );
}
