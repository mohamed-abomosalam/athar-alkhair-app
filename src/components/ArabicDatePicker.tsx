"use client";

import { useMemo } from "react";

const ARABIC_MONTHS = [
  { num: 1, label: "01 - يناير", name: "يناير" },
  { num: 2, label: "02 - فبراير", name: "فبراير" },
  { num: 3, label: "03 - مارس", name: "مارس" },
  { num: 4, label: "04 - أبريل", name: "أبريل" },
  { num: 5, label: "05 - مايو", name: "مايو" },
  { num: 6, label: "06 - يونيو", name: "يونيو" },
  { num: 7, label: "07 - يوليو", name: "يوليو" },
  { num: 8, label: "08 - أغسطس", name: "أغسطس" },
  { num: 9, label: "09 - سبتمبر", name: "سبتمبر" },
  { num: 10, label: "10 - أكتوبر", name: "أكتوبر" },
  { num: 11, label: "11 - نوفمبر", name: "نوفمبر" },
  { num: 12, label: "12 - ديسمبر", name: "ديسمبر" },
];

const YEARS = Array.from({ length: 2010 - 1940 + 1 }, (_, i) => 2010 - i);

function getDaysInMonth(year: number, month: number): number {
  if (month === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

interface ArabicDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
}

export function ArabicDatePicker({ value, onChange }: ArabicDatePickerProps) {
  const parts = useMemo(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!m) return { year: "", month: "", day: "" };
    return {
      year: String(Number(m[1])),
      month: String(Number(m[2])),
      day: String(Number(m[3])),
    };
  }, [value]);

  const activeYear = parts.year ? Number(parts.year) : 1996;
  const activeMonth = parts.month ? Number(parts.month) : 1;
  const maxDays = getDaysInMonth(activeYear, activeMonth);
  const days = useMemo(() => Array.from({ length: maxDays }, (_, i) => i + 1), [maxDays]);

  const updateParts = (nextDay: string, nextMonth: string, nextYear: string) => {
    if (!nextDay || !nextMonth || !nextYear) {
      onChange("");
      return;
    }
    const y = Number(nextYear);
    const m = Number(nextMonth);
    const cappedDay = Math.min(Number(nextDay), getDaysInMonth(y, m));
    const iso = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(
      cappedDay
    ).padStart(2, "0")}`;
    onChange(iso);
  };

  const ageInfo = useMemo(() => {
    if (!parts.year || !parts.month || !parts.day) return null;
    const y = Number(parts.year);
    const m = Number(parts.month);
    const d = Number(parts.day);
    const today = new Date();
    let age = today.getFullYear() - y;
    const mDiff = today.getMonth() + 1 - m;
    if (mDiff < 0 || (mDiff === 0 && today.getDate() < d)) age -= 1;
    const monthName = ARABIC_MONTHS.find((x) => x.num === m)?.name ?? "";
    const eligible = age >= 18 && age <= 65;
    return {
      formatted: `${d} ${monthName} ${y}`,
      age,
      eligible,
    };
  }, [parts]);

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-3 gap-2" dir="rtl">
        <select
          aria-label="اليوم"
          value={parts.day}
          onChange={(e) => updateParts(e.target.value, parts.month || "1", parts.year || "1996")}
          className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-2.5 py-2.5 text-xs sm:text-sm font-bold"
        >
          <option value="">اليوم</option>
          {days.map((d) => (
            <option key={d} value={String(d)}>
              {d}
            </option>
          ))}
        </select>

        <select
          aria-label="الشهر"
          value={parts.month}
          onChange={(e) => updateParts(parts.day || "1", e.target.value, parts.year || "1996")}
          className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-2.5 py-2.5 text-xs sm:text-sm font-bold"
        >
          <option value="">الشهر</option>
          {ARABIC_MONTHS.map((m) => (
            <option key={m.num} value={String(m.num)}>
              {m.label}
            </option>
          ))}
        </select>

        <select
          aria-label="السنة"
          value={parts.year}
          onChange={(e) => updateParts(parts.day || "1", parts.month || "1", e.target.value)}
          className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-2.5 py-2.5 text-xs sm:text-sm font-bold"
        >
          <option value="">السنة</option>
          {YEARS.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
      </div>

      {ageInfo && (
        <p
          className={`text-[11px] font-bold ${
            ageInfo.eligible
              ? "text-[#0F5132] dark:text-[#6EE7B7]"
              : "text-[#B91C1C] dark:text-red-400"
          }`}
        >
          {ageInfo.formatted} ({ageInfo.age} سنة) —{" "}
          {ageInfo.eligible ? "العمر مؤهل للتبرع (18–65 سنة) ✓" : "العمر المسموح للتبرع من 18 إلى 65 سنة"}
        </p>
      )}
    </div>
  );
}
