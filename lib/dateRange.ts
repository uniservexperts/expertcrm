import { todayStr, addDaysStr } from "@/lib/types";

export type DatePreset =
  | "all" | "today" | "yesterday" | "tomorrow" | "last7" | "next7" | "last30" | "month" | "overdue" | "custom";

export const PRESET_LABELS: Record<DatePreset, string> = {
  all: "Any date", today: "Today", yesterday: "Yesterday", tomorrow: "Tomorrow",
  last7: "Last 7 days", next7: "Next 7 days", last30: "Last 30 days", month: "This month",
  overdue: "Overdue", custom: "Custom",
};

// Inclusive YYYY-MM-DD range for a quick-pick button. An empty string means "no limit on that side".
export function rangeForPreset(p: DatePreset, today: string = todayStr()): { from: string; to: string } {
  switch (p) {
    case "today": return { from: today, to: today };
    case "yesterday": { const y = addDaysStr(today, -1); return { from: y, to: y }; }
    case "tomorrow": { const t = addDaysStr(today, 1); return { from: t, to: t }; }
    case "last7": return { from: addDaysStr(today, -6), to: today };
    case "next7": return { from: today, to: addDaysStr(today, 6) };
    case "last30": return { from: addDaysStr(today, -29), to: today };
    case "month": {
      const [y, m] = today.split("-").map(Number);
      const lastDay = new Date(y, m, 0).getDate(); // day 0 of next month = last day of this month
      const mm = String(m).padStart(2, "0");
      return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(lastDay).padStart(2, "0")}` };
    }
    case "overdue": return { from: "", to: addDaysStr(today, -1) };
    default: return { from: "", to: "" };
  }
}
