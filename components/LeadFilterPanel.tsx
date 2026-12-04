"use client";
import { useState } from "react";
import { Filter } from "lucide-react";
import { Badge, Field, inputCls } from "@/components/ui";
import {
  LeadFilters, DateField, DATE_FIELD_LABELS, PRESETS_BY_FIELD, UNASSIGNED,
  emptyFilters, activeFilterCount, describeFilters,
} from "@/lib/leadFilters";
import { PRESET_LABELS, DatePreset, rangeForPreset } from "@/lib/dateRange";

type Props = {
  filters: LeadFilters;
  onChange: (f: LeadFilters) => void;
  defaultDateField: DateField;               // what "Clear all" goes back to
  statuses: string[];
  countries: { id: number; name: string }[];
  sources: string[];
  staffOptions: { id: string; name: string }[]; // empty = hide the "Assigned to" filter
  allowUnassigned?: boolean;
};

// One filter panel used on both the Leads page and the Follow-up Center,
// for every user. Collapsed it shows the active filters as small labels.
export default function LeadFilterPanel({
  filters: f, onChange, defaultDateField, statuses, countries, sources, staffOptions, allowUnassigned,
}: Props) {
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(f);
  const names = {
    staff: (id: string) => staffOptions.find((s) => s.id === id)?.name || "Staff member",
    country: (id: string) => countries.find((c) => String(c.id) === id)?.name || "Country",
  };
  const summary = describeFilters(f, names);
  const rangeInvalid = !!(f.from && f.to && f.from > f.to);

  function setField(df: DateField) {
    // keep the chosen quick-pick if it also exists for the new date; otherwise start over
    const keep = PRESETS_BY_FIELD[df].includes(f.preset);
    onChange({ ...f, dateField: df, ...(keep ? {} : { preset: "all" as DatePreset, from: "", to: "" }) });
  }
  function pick(p: DatePreset) {
    if (p === "custom") onChange({ ...f, preset: "custom" });
    else onChange({ ...f, preset: p, ...rangeForPreset(p) });
  }
  const clear = () => onChange(emptyFilters(defaultDateField));

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
      >
        <span className="flex items-center gap-2 font-medium text-ink">
          <Filter size={15} /> Filters
          {count > 0 && <span className="px-1.5 py-0.5 rounded-full bg-navy text-white text-xs">{count}</span>}
        </span>
        <span className="text-xs text-slate-500">{open ? "Hide" : "Show"}</span>
      </button>

      {!open && summary.length > 0 && (
        <div className="px-4 pb-3 flex flex-wrap items-center gap-1.5">
          {summary.map((s) => <Badge key={s} tone="blue">{s}</Badge>)}
          <button type="button" onClick={clear} className="text-xs text-navy3 underline ml-1">Clear all</button>
        </div>
      )}

      {open && (
        <div className="border-t border-slate-200 p-4 space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-xs font-medium text-slate-500">Date</span>
              <select
                aria-label="Which date to filter on"
                value={f.dateField}
                onChange={(e) => setField(e.target.value as DateField)}
                className="border border-slate-200 rounded-md px-2.5 py-1.5 text-sm bg-white"
              >
                {(Object.keys(DATE_FIELD_LABELS) as DateField[]).map((k) => (
                  <option key={k} value={k}>{DATE_FIELD_LABELS[k]}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              {PRESETS_BY_FIELD[f.dateField].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => pick(p)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border transition ${f.preset === p ? "bg-navy text-white border-navy" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}
                >
                  {PRESET_LABELS[p]}
                </button>
              ))}
            </div>
            {f.preset === "custom" && (
              <div className="flex flex-wrap items-center gap-2 text-sm mt-3">
                <input
                  type="date" aria-label="From date" value={f.from}
                  onChange={(e) => onChange({ ...f, preset: "custom", from: e.target.value })}
                  className="border border-slate-200 rounded-md px-3 py-1.5 bg-white"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date" aria-label="To date" value={f.to}
                  onChange={(e) => onChange({ ...f, preset: "custom", to: e.target.value })}
                  className="border border-slate-200 rounded-md px-3 py-1.5 bg-white"
                />
                <span className="text-xs text-slate-400">Leave one empty for no limit on that side.</span>
              </div>
            )}
            {rangeInvalid && <div className="text-xs text-red-600 mt-2">The start date is after the end date, so nothing can match.</div>}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Field label="Status">
              <select className={inputCls} value={f.status} onChange={(e) => onChange({ ...f, status: e.target.value })}>
                <option value="">Any status</option>
                {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Country">
              <select className={inputCls} value={f.country} onChange={(e) => onChange({ ...f, country: e.target.value })}>
                <option value="">Any country</option>
                {countries.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Source">
              <select className={inputCls} value={f.source} onChange={(e) => onChange({ ...f, source: e.target.value })}>
                <option value="">Any source</option>
                {sources.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            {staffOptions.length > 0 && (
              <Field label="Assigned to">
                <select className={inputCls} value={f.staff} onChange={(e) => onChange({ ...f, staff: e.target.value })}>
                  <option value="">Anyone</option>
                  {staffOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  {allowUnassigned && <option value={UNASSIGNED}>Unassigned</option>}
                </select>
              </Field>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">
              {count === 0 ? "No filters applied." : `${count} filter${count === 1 ? "" : "s"} applied.`}
            </span>
            <button type="button" onClick={clear} disabled={count === 0 && f.dateField === defaultDateField} className="text-sm text-navy3 underline disabled:opacity-40 disabled:no-underline">
              Clear all
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
