import * as XLSX from "xlsx";

export type RawRow = Record<string, unknown>;

export interface ParsedWorkbookData {
  fileName: string;
  sheetNames: string[];
  activeSheet: string;
  headers: string[];
  rows: RawRow[];
}

export interface ColumnMapping {
  agentColumn: string;
  dispositionColumn: string;
  agentCodeColumn: string;
  dateColumn: string;
}

export type OthersExclusionMode = "category_others" | "any_other" | "custom";

export interface AgentReportRow {
  rank: number;
  name: string;
  code: string;
  count: number;
  sharePercent: number;
  topDisposition: string;
  categoryBreakdown: Record<string, number>;
}

export interface DispositionReportRow {
  name: string;
  category: string;
  count: number;
  sharePercent: number;
}

export interface CategorySummaryRow {
  name: string;
  count: number;
  sharePercent: number;
}

export interface ReportViewData {
  variant: "with_others" | "without_others";
  title: string;
  subtitle: string;
  totalChats: number;
  excludedChats: number;
  agentCount: number;
  averagePerAgent: number;
  topAgent: { name: string; count: number } | null;
  agents: AgentReportRow[];
  dispositions: DispositionReportRow[];
  categories: CategorySummaryRow[];
  excludedDispositionsSummary: { name: string; count: number }[];
  dateRangeLabel: string;
  unassignedCount: number;
}

export interface DualReportResult {
  withOthers: ReportViewData;
  withoutOthers: ReportViewData;
  uniqueDispositions: string[];
  defaultCategoryOthersList: string[];
  anyOtherList: string[];
  totalRawRows: number;
}

export function normalizeText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim().replace(/\s+/g, " ");
}

function normalizeHeaderKey(header: string): string {
  return header.toLowerCase().trim().replace(/[\s_-]+/g, "");
}

export function detectColumns(headers: string[]): ColumnMapping {
  const findMatch = (exactList: string[], partialList: string[]): string => {
    for (const candidate of exactList) {
      const found = headers.find((h) => normalizeHeaderKey(h) === candidate);
      if (found) return found;
    }
    for (const partial of partialList) {
      const found = headers.find((h) => normalizeHeaderKey(h).includes(partial));
      if (found) return found;
    }
    return "";
  };

  const agentColumn = findMatch(
    [
      "agent",
      "agentname",
      "loginname",
      "executivename",
      "executive",
      "username",
      "assignedto",
      "assignee",
      "representative",
      "handledby",
    ],
    ["agent", "loginname", "executive", "assignee"]
  );

  const dispositionColumn = findMatch(
    [
      "disposition",
      "chatdisposition",
      "calldisposition",
      "dispositionname",
      "status",
      "category",
      "disp",
    ],
    ["disposition", "disp"]
  );

  const agentCodeColumn = findMatch(
    ["usercode", "agentcode", "empcode", "employeecode", "staffcode", "code"],
    ["usercode", "agentcode", "empcode"]
  );

  const dateColumn = findMatch(
    [
      "bookingdate",
      "chatdate",
      "date",
      "createdat",
      "userasintime",
      "endtime",
      "timestamp",
    ],
    ["date", "time"]
  );

  return {
    agentColumn: agentColumn || headers[0] || "",
    dispositionColumn: dispositionColumn || headers[1] || headers[0] || "",
    agentCodeColumn,
    dateColumn,
  };
}

export function readWorkbookSheet(
  buffer: ArrayBuffer,
  fileName: string,
  requestedSheet?: string
): ParsedWorkbookData {
  const workbook = XLSX.read(buffer, { type: "array", cellDates: false });
  const sheetNames = workbook.SheetNames;
  if (sheetNames.length === 0) {
    throw new Error("The uploaded file contains no worksheets.");
  }

  const activeSheet =
    requestedSheet && sheetNames.includes(requestedSheet)
      ? requestedSheet
      : sheetNames[0];

  const worksheet = workbook.Sheets[activeSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  if (matrix.length === 0) {
    return {
      fileName,
      sheetNames,
      activeSheet,
      headers: [],
      rows: [],
    };
  }

  const rawHeaders = (matrix[0] || []).map((cell, idx) => {
    const cleaned = normalizeText(cell);
    return cleaned || `Column ${idx + 1}`;
  });

  // Deduplicate identical header names safely
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((header) => {
    const count = seen.get(header) || 0;
    seen.set(header, count + 1);
    return count === 0 ? header : `${header} (${count + 1})`;
  });

  const rows: RawRow[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const rowArr = matrix[i];
    if (!rowArr || rowArr.every((cell) => normalizeText(cell) === "")) {
      continue;
    }
    const obj: RawRow = {};
    headers.forEach((h, colIdx) => {
      obj[h] = rowArr[colIdx] ?? "";
    });
    rows.push(obj);
  }

  return {
    fileName,
    sheetNames,
    activeSheet,
    headers,
    rows,
  };
}

export function isCategoryOthersDisposition(disposition: string): boolean {
  const lower = normalizeText(disposition).toLowerCase();
  if (!lower) return false;
  return (
    lower === "others" ||
    lower === "other" ||
    lower.startsWith("others -") ||
    lower.startsWith("others-") ||
    lower.startsWith("others/") ||
    lower.startsWith("others:") ||
    lower.startsWith("other -")
  );
}

export function isAnyOtherDisposition(disposition: string): boolean {
  const lower = normalizeText(disposition).toLowerCase();
  if (!lower) return false;
  return /\bothers?\b/.test(lower);
}

export function extractDispositionCategory(disposition: string): string {
  const clean = normalizeText(disposition);
  if (!clean) return "Unspecified";
  const dashIdx = clean.indexOf(" - ");
  if (dashIdx > 0) {
    return clean.slice(0, dashIdx).trim();
  }
  return clean;
}

function parseFlexibleDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === "") return null;

  if (typeof value === "number" && Number.isFinite(value)) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && parsed.y >= 1990 && parsed.y <= 2100) {
      return new Date(parsed.y, parsed.m - 1, parsed.d);
    }
  }

  const str = normalizeText(value);
  if (!str || /invalid/i.test(str)) return null;

  // DD/MM/YY or DD/MM/YYYY (common in Indian CRM/chat dumps like "28/03/26 00:13:49")
  const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:\s+.*)?$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(year, month - 1, day);
    }
  }

  // YYYY-MM-DD
  const ymdMatch = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[T\s].*)?$/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(year, month - 1, day);
    }
  }

  const native = new Date(str);
  if (!Number.isNaN(native.getTime())) {
    return new Date(native.getFullYear(), native.getMonth(), native.getDate());
  }

  return null;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function extractDateRangeLabel(rows: RawRow[], dateColumn: string): string {
  if (!dateColumn) return "";
  let minTime = Infinity;
  let maxTime = -Infinity;
  let minDate: Date | null = null;
  let maxDate: Date | null = null;

  for (const row of rows) {
    const d = parseFlexibleDate(row[dateColumn]);
    if (!d) continue;
    const t = d.getTime();
    if (t < minTime) {
      minTime = t;
      minDate = d;
    }
    if (t > maxTime) {
      maxTime = t;
      maxDate = d;
    }
  }

  if (!minDate || !maxDate) return "";
  const start = formatShortDate(minDate);
  const end = formatShortDate(maxDate);
  return start === end ? start : `${start} – ${end}`;
}

function buildSingleReportView(
  variant: "with_others" | "without_others",
  rows: RawRow[],
  mapping: ColumnMapping,
  excludedSet: Set<string>,
  allRowsCount: number,
  excludedSummaryMap: Map<string, number>
): ReportViewData {
  const agentMap = new Map<
    string,
    {
      displayName: string;
      code: string;
      count: number;
      dispositions: Map<string, number>;
      categories: Map<string, number>;
    }
  >();

  const dispositionCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  let unassignedCount = 0;

  for (const row of rows) {
    const rawAgent = normalizeText(row[mapping.agentColumn]);
    const agentName = rawAgent || "Unassigned";
    if (!rawAgent) unassignedCount += 1;

    const agentKey = agentName.toLowerCase();
    const agentCode = mapping.agentCodeColumn
      ? normalizeText(row[mapping.agentCodeColumn])
      : "";
    const disposition =
      normalizeText(row[mapping.dispositionColumn]) || "Unspecified";
    const category = extractDispositionCategory(disposition);

    let entry = agentMap.get(agentKey);
    if (!entry) {
      entry = {
        displayName: agentName,
        code: agentCode,
        count: 0,
        dispositions: new Map(),
        categories: new Map(),
      };
      agentMap.set(agentKey, entry);
    } else if (!entry.code && agentCode) {
      entry.code = agentCode;
    }

    entry.count += 1;
    entry.dispositions.set(
      disposition,
      (entry.dispositions.get(disposition) || 0) + 1
    );
    entry.categories.set(category, (entry.categories.get(category) || 0) + 1);

    dispositionCounts.set(disposition, (dispositionCounts.get(disposition) || 0) + 1);
    categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
  }

  const totalChats = rows.length;
  const excludedChats = variant === "without_others" ? allRowsCount - totalChats : 0;

  const sortedAgents = Array.from(agentMap.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.displayName.localeCompare(b.displayName);
  });

  const agents: AgentReportRow[] = sortedAgents.map((item, idx) => {
    let topDisposition = "—";
    let topDispCount = -1;
    for (const [disp, cnt] of item.dispositions.entries()) {
      if (cnt > topDispCount) {
        topDispCount = cnt;
        topDisposition = disp;
      }
    }

    const categoryBreakdown: Record<string, number> = {};
    for (const [cat, cnt] of item.categories.entries()) {
      categoryBreakdown[cat] = cnt;
    }

    return {
      rank: idx + 1,
      name: item.displayName,
      code: item.code,
      count: item.count,
      sharePercent: totalChats > 0 ? (item.count / totalChats) * 100 : 0,
      topDisposition,
      categoryBreakdown,
    };
  });

  const dispositions: DispositionReportRow[] = Array.from(
    dispositionCounts.entries()
  )
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({
      name,
      category: extractDispositionCategory(name),
      count,
      sharePercent: totalChats > 0 ? (count / totalChats) * 100 : 0,
    }));

  const categories: CategorySummaryRow[] = Array.from(categoryCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({
      name,
      count,
      sharePercent: totalChats > 0 ? (count / totalChats) * 100 : 0,
    }));

  const excludedDispositionsSummary =
    variant === "without_others"
      ? Array.from(excludedSummaryMap.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([name, count]) => ({ name, count }))
      : [];

  const dateRangeLabel = extractDateRangeLabel(rows, mapping.dateColumn);

  return {
    variant,
    title:
      variant === "with_others"
        ? "Chat Count Report — Including 'Others'"
        : "Chat Count Report — Without 'Others'",
    subtitle:
      variant === "with_others"
        ? "Complete agent-wise WhatsApp chat volume across all dispositions"
        : `Net productive chat volume (${excludedSet.size} 'Others' disposition${excludedSet.size === 1 ? "" : "s"} excluded)`,
    totalChats,
    excludedChats,
    agentCount: agents.length,
    averagePerAgent: agents.length > 0 ? totalChats / agents.length : 0,
    topAgent:
      agents.length > 0
        ? { name: agents[0].name, count: agents[0].count }
        : null,
    agents,
    dispositions,
    categories,
    excludedDispositionsSummary,
    dateRangeLabel,
    unassignedCount,
  };
}

export function generateDualReport(
  rows: RawRow[],
  mapping: ColumnMapping,
  exclusionMode: OthersExclusionMode,
  customExcludedDispositions: string[] = []
): DualReportResult {
  const uniqueDispSet = new Set<string>();
  for (const row of rows) {
    const disp = normalizeText(row[mapping.dispositionColumn]) || "Unspecified";
    uniqueDispSet.add(disp);
  }

  const uniqueDispositions = Array.from(uniqueDispSet).sort((a, b) =>
    a.localeCompare(b)
  );
  const defaultCategoryOthersList = uniqueDispositions.filter(
    isCategoryOthersDisposition
  );
  const anyOtherList = uniqueDispositions.filter(isAnyOtherDisposition);

  let activeExcludedList: string[];
  if (exclusionMode === "category_others") {
    activeExcludedList = defaultCategoryOthersList;
  } else if (exclusionMode === "any_other") {
    activeExcludedList = anyOtherList;
  } else {
    activeExcludedList = customExcludedDispositions;
  }

  const excludedSet = new Set(
    activeExcludedList.map((d) => normalizeText(d).toLowerCase())
  );

  const filteredRows: RawRow[] = [];
  const excludedSummaryMap = new Map<string, number>();

  for (const row of rows) {
    const disp = normalizeText(row[mapping.dispositionColumn]) || "Unspecified";
    if (excludedSet.has(disp.toLowerCase())) {
      excludedSummaryMap.set(disp, (excludedSummaryMap.get(disp) || 0) + 1);
    } else {
      filteredRows.push(row);
    }
  }

  const withOthers = buildSingleReportView(
    "with_others",
    rows,
    mapping,
    excludedSet,
    rows.length,
    excludedSummaryMap
  );

  const withoutOthers = buildSingleReportView(
    "without_others",
    filteredRows,
    mapping,
    excludedSet,
    rows.length,
    excludedSummaryMap
  );

  return {
    withOthers,
    withoutOthers,
    uniqueDispositions,
    defaultCategoryOthersList,
    anyOtherList,
    totalRawRows: rows.length,
  };
}
