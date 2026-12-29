import { monthOf, shiftMonth } from "@/lib/spending";

/** 2027-01 → 2027年1月 */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${y}年${m}月`;
}

export default function MonthPicker({ month, today, onMonth }: { month: string; today: string; onMonth: (month: string) => void }) {
  return (
    <div className="month">
      <button className="btn small" onClick={() => onMonth(shiftMonth(month, -1))} aria-label="前の月">‹</button>
      <h2 aria-live="polite">{monthLabel(month)}</h2>
      <button className="btn small" onClick={() => onMonth(shiftMonth(month, 1))} disabled={month >= monthOf(today)} aria-label="次の月">›</button>
    </div>
  );
}
