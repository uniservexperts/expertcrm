import { Lead, toLocalDateStr, fmtDate } from "@/lib/types";
import { DatePreset } from "@/lib/dateRange";

// Which date on a lead the date range applies to
export type DateField = "created" | "updated" | "followup";
export const DATE_FIELD_LABELS: Record<DateField, string> = {
  created: "Date added", updated: "Last updated", followup: "Next follow-up",
};
export const PRESETS_BY_FIELD: Record<DateField, DatePreset[]> = {
  created: ["all", "today", "yesterday", "last7", "last30", "month", "custom"],
  updated: ["all", "today", "yesterday", "last7", "last30", "month", "custom"],
  followup: ["all", "overdue", "today", "tomorrow", "next7", "month", "custom"],
};

export const UNASSIGNED = "__none__";

export type LeadFilters = {
  dateField: DateField;
  preset: DatePreset;
  from: string;     // YYYY-MM-DD or "" (no lower limit)
  to: string;       // YYYY-MM-DD or "" (no upper limit)
  status: string;   // "" = any
  country: string;  // country id as text, "" = any
  source: string;   // "" = any
  staff: string;    // staff id, UNASSIGNED, or "" = anyone
};

export const emptyFilters = (dateField: DateField = "created"): LeadFilters => ({
  dateField, preset: "all", from: "", to: "", status: "", country: "", source: "", staff: "",
});

// The lead's date as a local YYYY-MM-DD ("" when it has none, e.g. no follow-up set)
export function leadDate(l: Lead, field: DateField): string {
  if (field === "created") return toLocalDateStr(l.created_at);
  if (field === "updated") return toLocalDateStr(l.last_activity_at || l.created_at);
  return l.next_followup_date || "";
}

export function applyLeadFilters(leads: Lead[], f: LeadFilters): Lead[] {
  const dateOn = !!(f.from || f.to);
  return leads.filter((l) => {
    if (dateOn) {
      const d = leadDate(l, f.dateField);
      if (!d) return false;                 // no date at all: can't be "in the range"
      if (f.from && d < f.from) return false;
      if (f.to && d > f.to) return false;
    }
    if (f.status && l.status !== f.status) return false;
    if (f.country && String(l.country_id) !== f.country) return false;
    if (f.source && l.source !== f.source) return false;
    if (f.staff) {
      if (f.staff === UNASSIGNED) { if (l.assigned_staff_id) return false; }
      else if (l.assigned_staff_id !== f.staff) return false;
    }
    return true;
  });
}

export function activeFilterCount(f: LeadFilters): number {
  return (f.from || f.to ? 1 : 0) + (f.status ? 1 : 0) + (f.country ? 1 : 0) + (f.source ? 1 : 0) + (f.staff ? 1 : 0);
}

export function rangeText(from: string, to: string): string {
  if (from && to) return from === to ? fmtDate(from) : `${fmtDate(from)} to ${fmtDate(to)}`;
  if (from) return `from ${fmtDate(from)}`;
  if (to) return `up to ${fmtDate(to)}`;
  return "";
}

// Short plain-English labels for the active filters (shown when the panel is closed)
export function describeFilters(
  f: LeadFilters,
  names: { staff: (id: string) => string; country: (id: string) => string }
): string[] {
  const out: string[] = [];
  if (f.from || f.to) out.push(`${DATE_FIELD_LABELS[f.dateField]}: ${rangeText(f.from, f.to)}`);
  if (f.status) out.push(`Status: ${f.status}`);
  if (f.country) out.push(`Country: ${names.country(f.country)}`);
  if (f.source) out.push(`Source: ${f.source}`);
  if (f.staff) out.push(`Assigned: ${f.staff === UNASSIGNED ? "Unassigned" : names.staff(f.staff)}`);
  return out;
}
