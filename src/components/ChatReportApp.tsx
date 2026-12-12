"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Check,
  Columns2,
  FileSpreadsheet,
  Filter,
  Info,
  Layers,
  RotateCcw,
  SlidersHorizontal,
  Upload,
} from "lucide-react";
import {
  ColumnMapping,
  detectColumns,
  generateDualReport,
  OthersExclusionMode,
  ParsedWorkbookData,
  readWorkbookSheet,
  ReportViewData,
} from "@/lib/chatReportParser";
import { SurakshaLogo } from "@/components/SurakshaLogo";
import { ReportCard } from "@/components/ReportCard";

const PREVIEW_SAMPLE_REPORT: ReportViewData = {
  variant: "without_others",
  title: "Chat Count Report — Without 'Others'",
  subtitle: "Net productive chat volume",
  totalChats: 872,
  excludedChats: 56,
  agentCount: 13,
  averagePerAgent: 67.1,
  topAgent: { name: "RIYA GHOSH", count: 162 },
  dateRangeLabel: "28 Mar 2026 – 29 Mar 2026",
  unassignedCount: 0,
  agents: [
    {
      rank: 1,
      name: "RIYA GHOSH",
      code: "SUR04455",
      count: 162,
      sharePercent: 18.6,
      topDisposition: "Booking - Already Booking Done",
      categoryBreakdown: { Enquiry: 92, Booking: 45, Request: 25 },
    },
    {
      rank: 2,
      name: "Sanchari Singha",
      code: "SUR04194",
      count: 138,
      sharePercent: 15.8,
      topDisposition: "Enquiry - Other",
      categoryBreakdown: { Enquiry: 84, Booking: 34, Request: 20 },
    },
    {
      rank: 3,
      name: "Nisha Pramanick",
      code: "SUR03585",
      count: 118,
      sharePercent: 13.5,
      topDisposition: "Enquiry - Not Responded ( Less than 5000)",
      categoryBreakdown: { Enquiry: 78, Booking: 26, Request: 14 },
    },
    {
      rank: 4,
      name: "Payel Mallick",
      code: "SUR02307",
      count: 98,
      sharePercent: 11.2,
      topDisposition: "Request - Test Report",
      categoryBreakdown: { Enquiry: 54, Request: 28, Booking: 16 },
    },
    {
      rank: 5,
      name: "Sneha Shaw",
      code: "SUR04413",
      count: 77,
      sharePercent: 8.8,
      topDisposition: "Booking - Non Path Booking",
      categoryBreakdown: { Enquiry: 45, Booking: 24, Request: 8 },
    },
  ],
  categories: [
    { name: "Enquiry", count: 580, sharePercent: 66.5 },
    { name: "Booking", count: 190, sharePercent: 21.8 },
    { name: "Request", count: 83, sharePercent: 9.5 },
    { name: "Complaint", count: 19, sharePercent: 2.2 },
  ],
  dispositions: [
    { name: "Enquiry - Other", category: "Enquiry", count: 119, sharePercent: 13.6 },
    { name: "Enquiry - Not Responded ( Less than 5000)", category: "Enquiry", count: 102, sharePercent: 11.7 },
    { name: "Request - Test Report", category: "Request", count: 82, sharePercent: 9.4 },
    { name: "Booking - Already Booking Done", category: "Booking", count: 75, sharePercent: 8.6 },
  ],
  excludedDispositionsSummary: [
    { name: "Others - Others", count: 35 },
    { name: "Others - Junk", count: 21 },
  ],
};

export function ChatReportApp() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rawBuffer, setRawBuffer] = useState<ArrayBuffer | null>(null);
  const [workbookData, setWorkbookData] = useState<ParsedWorkbookData | null>(
    null
  );
  const [mapping, setMapping] = useState<ColumnMapping>({
    agentColumn: "",
    dispositionColumn: "",
    agentCodeColumn: "",
    dateColumn: "",
  });

  const [exclusionMode, setExclusionMode] =
    useState<OthersExclusionMode>("category_others");
  const [customExcluded, setCustomExcluded] = useState<string[]>([]);
  const [showCustomFilterPanel, setShowCustomFilterPanel] = useState(false);

  const [showDispositions, setShowDispositions] = useState(true);
  const [showTopDispPerAgent, setShowTopDispPerAgent] = useState(true);
  const [activeLayout, setActiveLayout] = useState<
    "both" | "with_others" | "without_others"
  >("both");

  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBuffer = useCallback(
    (buffer: ArrayBuffer, fileName: string, sheetName?: string) => {
      const parsed = readWorkbookSheet(buffer, fileName, sheetName);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        throw new Error(
          "The selected sheet is empty. Upload an Excel or CSV file containing header and chat rows"
        );
      }
      const detected = detectColumns(parsed.headers);
      setRawBuffer(buffer);
      setWorkbookData(parsed);
      setMapping(detected);
      setErrorMsg(null);

      const initialReport = generateDualReport(
        parsed.rows,
        detected,
        "category_others"
      );
      setCustomExcluded(initialReport.defaultCategoryOthersList);
    },
    []
  );

  const handleFile = useCallback(
    async (file: File) => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const buffer = await file.arrayBuffer();
        loadBuffer(buffer, file.name);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Could not parse the uploaded file"
        );
      } finally {
        setIsLoading(false);
      }
    },
    [loadBuffer]
  );

  const handleSheetChange = (sheetName: string) => {
    if (!rawBuffer || !workbookData) return;
    try {
      loadBuffer(rawBuffer, workbookData.fileName, sheetName);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not read selected sheet"
      );
    }
  };

  const handleLoadDemo = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const response = await fetch("/demo-chat-report.csv");
      if (!response.ok) {
        throw new Error("Demo chat dump could not be loaded");
      }
      const buffer = await response.arrayBuffer();
      loadBuffer(buffer, "chat_report_2026-03-28_to_2026-03-29.csv");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load demo chat dump"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setRawBuffer(null);
    setWorkbookData(null);
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const dualReport = useMemo(() => {
    if (!workbookData || !mapping.agentColumn || !mapping.dispositionColumn) {
      return null;
    }
    return generateDualReport(
      workbookData.rows,
      mapping,
      exclusionMode,
      customExcluded
    );
  }, [workbookData, mapping, exclusionMode, customExcluded]);

  const toggleCustomDisposition = (disp: string) => {
    setExclusionMode("custom");
    setCustomExcluded((prev) =>
      prev.includes(disp) ? prev.filter((item) => item !== disp) : [...prev, disp]
    );
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#111827]">
      {/* Quiet Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#111827]/10 bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-4">
            <SurakshaLogo variant="dark" compact />
            <div className="hidden h-6 w-px bg-[#111827]/10 sm:block" />
            <span className="hidden text-[15px] font-medium text-[#111827] sm:inline">
              WhatsApp Chat Count Generator
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadDemo}
              disabled={isLoading}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[#111827]/10 bg-[#ECEFF4] px-3 text-[13px] font-medium text-[#111827] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#E2E6EE] active:scale-[0.98] disabled:opacity-60"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#4B5565]" strokeWidth={1.5} />
              <span>Load demo dump</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#0A3F6B] px-4 text-[13px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#083256] active:scale-[0.98] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" strokeWidth={1.5} />
              <span>{workbookData ? "Replace file" : "Upload file"}</span>
            </button>

            {workbookData && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#111827]/10 bg-white text-[#6B7487] transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#F5F7FA] hover:text-[#111827] active:scale-[0.98]"
                title="Clear loaded file"
                aria-label="Clear loaded file"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      <main className="mx-auto max-w-[1440px] px-6 py-8">
        {errorMsg && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#DC2626]">
            <Info className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Initial Split State: Calm Controls on Left + Authentic Live Report Sheet Preview on Right */}
        {!workbookData && (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="flex flex-col gap-6 lg:col-span-5 lg:pt-4">
              <div>
                <h1 className="text-[28px] font-medium leading-[1.2] text-[#111827] sm:text-[32px]">
                  WhatsApp Chat Count Generator
                </h1>
                <p className="mt-3 text-[15px] leading-[1.6] text-[#4B5565]">
                  Upload a Suraksha Diagnostics chat export (.xlsx, .xls, or .csv)
                  to generate agent-wise counts with and without &apos;Others&apos;,
                  then copy either sheet directly as a photo for WhatsApp.
                </p>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={onDrop}
                className={`rounded-2xl border border-dashed bg-white p-6 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isDragging
                    ? "border-[#0A3F6B] bg-[#F8FAFC]"
                    : "border-[#111827]/20 hover:border-[#0A3F6B]/60"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#111827]/10 bg-[#F5F7FA] text-[#4B5565]">
                    <FileSpreadsheet className="h-4 w-4" strokeWidth={1.5} />
                  </div>
                  <div className="flex-1">
                    <div className="text-[14px] font-medium text-[#111827]">
                      Drop your Excel or CSV chat dump here
                    </div>
                    <div className="mt-1 text-[13px] text-[#6B7487]">
                      Parses Agent (<span className="font-mono-tabular">loginName</span>)
                      and Disposition (<span className="font-mono-tabular">disposition</span>)
                      columns automatically
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isLoading}
                        className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#0A3F6B] px-4 text-[14px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#083256] active:scale-[0.98] disabled:opacity-60"
                      >
                        <Upload className="h-4 w-4" strokeWidth={1.5} />
                        <span>{isLoading ? "Reading file" : "Select Excel or CSV"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleLoadDemo}
                        disabled={isLoading}
                        className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#111827]/10 bg-[#ECEFF4] px-4 text-[14px] font-medium text-[#111827] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#E2E6EE] active:scale-[0.98] disabled:opacity-60"
                      >
                        <span>Load demo dump (928 rows)</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[#111827]/10 pt-5 text-[13px]">
                <div>
                  <div className="font-medium text-[#111827]">
                    Dual report sheets
                  </div>
                  <div className="mt-1 text-[#6B7487]">
                    Side-by-side totals including &apos;Others&apos; and excluding
                    &apos;Others&apos;
                  </div>
                </div>
                <div>
                  <div className="font-medium text-[#111827]">
                    Clipboard PNG export
                  </div>
                  <div className="mt-1 text-[#6B7487]">
                    One-click photo copy ready to paste into WhatsApp Web or Desktop
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Coded Product Sheet Preview */}
            <div className="lg:col-span-7">
              <div className="mb-2 flex items-center justify-between text-[12px] text-[#6B7487]">
                <span>Sample output sheet (Without &apos;Others&apos;)</span>
                <span className="font-mono-tabular">28–29 Mar 2026</span>
              </div>
              <ReportCard
                report={PREVIEW_SAMPLE_REPORT}
                fileName="chat_report_2026-03-28_to_2026-03-29.csv"
                showDispositions={true}
                showTopDispositionPerAgent={false}
                totalWithOthers={928}
                isPreview={true}
              />
            </div>
          </div>
        )}

        {/* Active Workspace when File is Loaded */}
        {workbookData && dualReport && (
          <div className="flex flex-col gap-6">
            {/* Compact Mapping & Exclusion Toolbar */}
            <section className="rounded-2xl border border-[#111827]/10 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#111827]/10 pb-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#111827]">
                    <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                    <span>{workbookData.fileName}</span>
                  </span>
                  <span className="font-mono-tabular text-[12px] text-[#6B7487]">
                    {dualReport.totalRawRows.toLocaleString("en-IN")} rows
                  </span>
                  <span className="font-mono-tabular text-[12px] text-[#6B7487]">
                    {dualReport.withOthers.agentCount} agents
                  </span>
                  {workbookData.sheetNames.length > 1 && (
                    <label className="inline-flex items-center gap-2 text-[12px] text-[#4B5565]">
                      <span>Sheet</span>
                      <select
                        value={workbookData.activeSheet}
                        onChange={(e) => handleSheetChange(e.target.value)}
                        className="h-8 rounded-lg border border-[#111827]/10 bg-[#F5F7FA] px-2 text-[12px] font-medium text-[#111827]"
                      >
                        {workbookData.sheetNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>

                {/* Layout Switcher */}
                <div className="inline-flex rounded-lg border border-[#111827]/10 bg-[#F5F7FA] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveLayout("both")}
                    className={`inline-flex h-7 cursor-pointer items-center gap-2 rounded-md px-3 text-[12px] font-medium transition-colors duration-150 ${
                      activeLayout === "both"
                        ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                        : "text-[#4B5565] hover:text-[#111827]"
                    }`}
                  >
                    <Columns2 className="h-4 w-4 text-[#6B7487]" strokeWidth={1.5} />
                    <span>Both views</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveLayout("with_others")}
                    className={`h-7 cursor-pointer rounded-md px-3 text-[12px] font-medium transition-colors duration-150 ${
                      activeLayout === "with_others"
                        ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                        : "text-[#4B5565] hover:text-[#111827]"
                    }`}
                  >
                    Including &apos;Others&apos;
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveLayout("without_others")}
                    className={`h-7 cursor-pointer rounded-md px-3 text-[12px] font-medium transition-colors duration-150 ${
                      activeLayout === "without_others"
                        ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                        : "text-[#4B5565] hover:text-[#111827]"
                    }`}
                  >
                    Without &apos;Others&apos;
                  </button>
                </div>
              </div>

              {/* Column Selectors & Filter Controls */}
              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
                  <div>
                    <label className="mb-1 flex items-center gap-2 text-[12px] font-medium text-[#4B5565]">
                      <SlidersHorizontal className="h-4 w-4 text-[#6B7487]" strokeWidth={1.5} />
                      <span>Agent column</span>
                    </label>
                    <select
                      value={mapping.agentColumn}
                      onChange={(e) =>
                        setMapping((m) => ({
                          ...m,
                          agentColumn: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#111827]/10 bg-[#F5F7FA] px-3 text-[13px] text-[#111827] focus:border-[#0A3F6B] focus:outline-none"
                    >
                      {workbookData.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-2 text-[12px] font-medium text-[#4B5565]">
                      <Layers className="h-4 w-4 text-[#6B7487]" strokeWidth={1.5} />
                      <span>Disposition column</span>
                    </label>
                    <select
                      value={mapping.dispositionColumn}
                      onChange={(e) =>
                        setMapping((m) => ({
                          ...m,
                          dispositionColumn: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#111827]/10 bg-[#F5F7FA] px-3 text-[13px] text-[#111827] focus:border-[#0A3F6B] focus:outline-none"
                    >
                      {workbookData.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-[#4B5565]">
                      Agent code
                    </label>
                    <select
                      value={mapping.agentCodeColumn}
                      onChange={(e) =>
                        setMapping((m) => ({
                          ...m,
                          agentCodeColumn: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#111827]/10 bg-[#F5F7FA] px-3 text-[13px] text-[#111827] focus:border-[#0A3F6B] focus:outline-none"
                    >
                      <option value="">None</option>
                      {workbookData.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-[#4B5565]">
                      Date column
                    </label>
                    <select
                      value={mapping.dateColumn}
                      onChange={(e) =>
                        setMapping((m) => ({
                          ...m,
                          dateColumn: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#111827]/10 bg-[#F5F7FA] px-3 text-[13px] text-[#111827] focus:border-[#0A3F6B] focus:outline-none"
                    >
                      <option value="">None</option>
                      {workbookData.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 'Others' Filter Rule */}
                <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#111827]/10 bg-[#F5F7FA] p-3 lg:col-span-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[12px] font-medium text-[#111827]">
                      <Filter className="h-4 w-4 text-[#6B7487]" strokeWidth={1.5} />
                      <span>&apos;Others&apos; exclusion</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCustomFilterPanel((v) => !v)}
                      className="cursor-pointer text-[12px] font-medium text-[#0A3F6B] hover:underline"
                    >
                      {showCustomFilterPanel ? "Hide list" : "Customize"}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setExclusionMode("category_others")}
                      className={`h-8 cursor-pointer rounded-lg px-3 text-[12px] font-medium transition-colors duration-150 ${
                        exclusionMode === "category_others"
                          ? "bg-[#0A3F6B] text-white"
                          : "border border-[#111827]/10 bg-white text-[#4B5565] hover:text-[#111827]"
                      }`}
                    >
                      Others category ({dualReport.defaultCategoryOthersList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setExclusionMode("any_other")}
                      className={`h-8 cursor-pointer rounded-lg px-3 text-[12px] font-medium transition-colors duration-150 ${
                        exclusionMode === "any_other"
                          ? "bg-[#0A3F6B] text-white"
                          : "border border-[#111827]/10 bg-white text-[#4B5565] hover:text-[#111827]"
                      }`}
                    >
                      All &quot;Other&quot; ({dualReport.anyOtherList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExclusionMode("custom");
                        setShowCustomFilterPanel(true);
                      }}
                      className={`h-8 cursor-pointer rounded-lg px-3 text-[12px] font-medium transition-colors duration-150 ${
                        exclusionMode === "custom"
                          ? "bg-[#0A3F6B] text-white"
                          : "border border-[#111827]/10 bg-white text-[#4B5565] hover:text-[#111827]"
                      }`}
                    >
                      Custom ({customExcluded.length})
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-[12px] text-[#4B5565]">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={showDispositions}
                        onChange={(e) => setShowDispositions(e.target.checked)}
                        className="h-4 w-4 accent-[#0A3F6B]"
                      />
                      <span>Include disposition summary</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={showTopDispPerAgent}
                        onChange={(e) =>
                          setShowTopDispPerAgent(e.target.checked)
                        }
                        className="h-4 w-4 accent-[#0A3F6B]"
                      />
                      <span>Show top disposition per agent</span>
                    </label>
                  </div>
                </div>
              </div>

              {showCustomFilterPanel && (
                <div className="mt-4 rounded-xl border border-[#111827]/10 bg-[#F5F7FA] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[#111827]">
                      Exclude dispositions from Without &apos;Others&apos; view
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setExclusionMode("custom");
                          setCustomExcluded(
                            dualReport.defaultCategoryOthersList
                          );
                        }}
                        className="h-7 cursor-pointer rounded-md border border-[#111827]/10 bg-white px-2 text-[12px] font-medium text-[#111827]"
                      >
                        Reset default
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExclusionMode("custom");
                          setCustomExcluded([]);
                        }}
                        className="h-7 cursor-pointer rounded-md border border-[#111827]/10 bg-white px-2 text-[12px] font-medium text-[#4B5565]"
                      >
                        Clear all
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {dualReport.uniqueDispositions.map((disp) => {
                      const activeList =
                        exclusionMode === "category_others"
                          ? dualReport.defaultCategoryOthersList
                          : exclusionMode === "any_other"
                            ? dualReport.anyOtherList
                            : customExcluded;
                      const isExcluded = activeList.includes(disp);
                      return (
                        <button
                          key={disp}
                          type="button"
                          onClick={() => toggleCustomDisposition(disp)}
                          className={`inline-flex h-7 cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] transition-colors duration-150 ${
                            isExcluded
                              ? "border border-[#ED1C24]/30 bg-[#FEF2F2] font-medium text-[#B91C1C]"
                              : "border border-[#111827]/10 bg-white text-[#4B5565] hover:text-[#111827]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isExcluded ? "bg-[#ED1C24]" : "bg-[#9CA3AF]"
                            }`}
                          />
                          <span>{disp}</span>
                          {isExcluded && (
                            <Check className="h-3.5 w-3.5 text-[#B91C1C]" strokeWidth={1.5} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Two Report Sheets */}
            <section
              className={`grid gap-6 ${
                activeLayout === "both"
                  ? "grid-cols-1 xl:grid-cols-2"
                  : "mx-auto w-full max-w-[720px] grid-cols-1"
              }`}
            >
              {(activeLayout === "both" || activeLayout === "with_others") && (
                <ReportCard
                  report={dualReport.withOthers}
                  fileName={workbookData.fileName}
                  showDispositions={showDispositions}
                  showTopDispositionPerAgent={showTopDispPerAgent}
                  totalWithOthers={dualReport.withOthers.totalChats}
                />
              )}

              {(activeLayout === "both" ||
                activeLayout === "without_others") && (
                <ReportCard
                  report={dualReport.withoutOthers}
                  fileName={workbookData.fileName}
                  showDispositions={showDispositions}
                  showTopDispositionPerAgent={showTopDispPerAgent}
                  totalWithOthers={dualReport.withOthers.totalChats}
                />
              )}
            </section>

            {/* Full Disposition Audit Table */}
            <section className="rounded-2xl border border-[#111827]/10 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[15px] font-medium text-[#111827]">
                  Disposition audit
                </h2>
                <span className="font-mono-tabular text-[12px] text-[#6B7487]">
                  {dualReport.withOthers.dispositions.length} unique dispositions
                </span>
              </div>

              <div className="max-h-80 overflow-auto rounded-lg border border-[#111827]/10">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead className="sticky top-0 bg-[#F5F7FA] text-[#4B5565]">
                    <tr className="border-b border-[#111827]/10">
                      <th className="px-3 py-2 font-medium">Disposition</th>
                      <th className="px-3 py-2 font-medium">Category</th>
                      <th className="px-3 py-2 text-right font-medium">
                        With &apos;Others&apos;
                      </th>
                      <th className="px-3 py-2 text-right font-medium">
                        Without &apos;Others&apos;
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {dualReport.withOthers.dispositions.map((item) => {
                      const withoutMatch =
                        dualReport.withoutOthers.dispositions.find(
                          (d) => d.name === item.name
                        );
                      const isExcluded = !withoutMatch;
                      return (
                        <tr
                          key={item.name}
                          className={`border-b border-[#111827]/6 ${
                            isExcluded ? "bg-[#FEF2F2]/50" : "hover:bg-[#F5F7FA]/60"
                          }`}
                        >
                          <td className="px-3 py-2 text-[#111827]">
                            <span>{item.name}</span>
                            {isExcluded && (
                              <span className="ml-2 text-[12px] text-[#DC2626]">
                                Excluded
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-[#4B5565]">
                            {item.category}
                          </td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#111827]">
                            {item.count.toLocaleString("en-IN")}
                          </td>
                          <td className="font-mono-tabular px-3 py-2 text-right text-[#111827]">
                            {(withoutMatch ? withoutMatch.count : 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
