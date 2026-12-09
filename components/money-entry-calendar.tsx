"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import {
  addCalendarMonths,
  CALENDAR_WEEKDAY_LABELS,
  calendarMonthCells,
  formatDateDDMMYYYY,
  parseLocalDateString,
  toLocalDateString,
} from "@/lib/money-date-calendar";
import { moneyKeypadButtonCls } from "@/lib/money-quick-pick-chip-cls";

const toolbarButtonCls = "h-11";

function monthTitle(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthIndex, 1));
}

function yesterdayIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toLocalDateString(d);
}

export function MoneyEntryCalendar({
  id,
  label = "Date picker",
  value: effectiveDate,
  onSelect,
  onDismiss,
}: {
  id?: string;
  label?: string;
  value: string;
  onSelect: (date: string) => void;
  onDismiss?: () => void;
}) {
  const [calendarView, setCalendarView] = useState(() => {
    const date = parseLocalDateString(effectiveDate) ?? new Date();
    return { year: date.getFullYear(), monthIndex: date.getMonth() };
  });
  const today = toLocalDateString(new Date());
  const yesterday = yesterdayIsoDate();
  const calendarCells = calendarMonthCells(calendarView.year, calendarView.monthIndex);

  return (
    <div
      className="space-y-2.5 rounded-[var(--radius-sm)] border border-border bg-muted-surface/50 p-3"
      role="group"
      id={id}
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key === "Escape" && onDismiss) {
          event.stopPropagation();
          onDismiss();
        }
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelect(today)}
            className={cn(moneyKeypadButtonCls(effectiveDate === today), toolbarButtonCls, "px-2.5")}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => onSelect(yesterday)}
            className={cn(moneyKeypadButtonCls(effectiveDate === yesterday), toolbarButtonCls, "px-2.5")}
          >
            Yesterday
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setCalendarView((v) =>
                addCalendarMonths(v.year, v.monthIndex, -1),
              )
            }
            aria-label="Previous month"
            className={cn(moneyKeypadButtonCls(), toolbarButtonCls, "w-11")}
          >
            ‹
          </button>
          <span className="min-w-28 text-center text-sm font-medium text-foreground">
            {monthTitle(calendarView.year, calendarView.monthIndex)}
          </span>
          <button
            type="button"
            onClick={() =>
              setCalendarView((v) =>
                addCalendarMonths(v.year, v.monthIndex, 1),
              )
            }
            aria-label="Next month"
            className={cn(moneyKeypadButtonCls(), toolbarButtonCls, "w-11")}
          >
            ›
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm font-medium text-muted">
        {CALENDAR_WEEKDAY_LABELS.map((wd) => (
          <span key={wd} className="py-0.5">
            {wd}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calendarCells.map((cell) => {
          const selected = cell.date === effectiveDate;
          const dayNum = Number(cell.date.slice(8, 10));
          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => onSelect(cell.date)}
              aria-label={formatDateDDMMYYYY(cell.date)}
              aria-pressed={selected}
              className={cn(
                moneyKeypadButtonCls(selected),
                !cell.inMonth && !selected && "text-muted",
              )}
            >
              {dayNum}
            </button>
          );
        })}
      </div>
    </div>
  );
}
