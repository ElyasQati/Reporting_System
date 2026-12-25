"use client";

import { useState } from "react";
import {
  calendarParts,
  dateKey,
  minimumReportYear,
  monthWeeks,
  shiftDate,
  type Calendar,
  type PeriodSelection,
} from "@/lib/dates";
import { displayDate, num } from "@/lib/client";
import { monthNames } from "./date-controls";
import { useI18n } from "./providers";
import { Button, Modal } from "./ui";

function PeriodCheckbox({
  label,
  full,
  partial = false,
  onChange,
}: {
  label: string;
  full: boolean;
  partial?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="checkbox-label">
      <input
        type="checkbox"
        checked={full}
        ref={(input) => {
          if (input) input.indeterminate = partial;
        }}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

export function ReportPeriodPicker({
  selection,
  calendar,
  firstDay,
  timezone,
  onChange,
}: {
  selection: PeriodSelection;
  calendar: Calendar;
  firstDay: number;
  timezone: string;
  onChange: (selection: PeriodSelection) => void;
}) {
  const { locale, t } = useI18n();
  const today = calendarParts(dateKey(new Date(), timezone), calendar);
  const [draft, setDraft] = useState<PeriodSelection | null>(null);
  const [expandedYear, setExpandedYear] = useState<number | null>(
    () => Number(Object.keys(selection)[0]?.slice(0, 4)) || today.year,
  );
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);
  const months = monthNames(locale);
  const selectedMonths = Object.keys(selection);
  const [singleYear, singleMonth] = (selectedMonths[0] ?? "")
    .split("-")
    .map(Number);
  const partialWeeks = selection[selectedMonths[0]];
  const monthLabel =
    selectedMonths.length === 1
      ? `${months[singleMonth - 1]} ${num(singleYear, locale, 0, false)}${partialWeeks ? ` · ${num(partialWeeks.length, locale)} ${t("selectedWeeks")}` : ""}`
      : `${num(selectedMonths.length, locale)} ${t("selectedMonths")}`;
  return (
    <>
      <Button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setDraft(selection)}
      >
        {t("period")} · {monthLabel}
      </Button>
      {draft !== null && (
        <Modal
          title={t("period")}
          description={t("periodSelectionHint")}
          onClose={() => setDraft(null)}
          wide
        >
          <div className="period-selection">
            {Array.from(
              { length: today.year + 2 - minimumReportYear(calendar) },
              (_, i) => today.year + 1 - i,
            ).map((year) => {
              const keys = months.map(
                (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`,
              );
              const fullYear = keys.every((month) => draft[month] === null);
              const expanded = expandedYear === year;
              return (
                <section key={year} className="period-year">
                  <div className="period-option-row">
                    <PeriodCheckbox
                      label={num(year, locale, 0, false)}
                      full={fullYear}
                      partial={
                        !fullYear &&
                        keys.some((key) => Object.hasOwn(draft, key))
                      }
                      onChange={(checked) => {
                        const next = { ...draft };
                        for (const key of keys) {
                          if (checked) next[key] = null;
                          else delete next[key];
                        }
                        setDraft(next);
                        if (checked) setExpandedYear(year);
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      aria-expanded={expanded}
                      aria-label={`${t("pickMonths")} · ${num(year, locale, 0, false)}`}
                      aria-controls={`period-year-${year}`}
                      onClick={() => setExpandedYear(expanded ? null : year)}
                    >
                      {t("pickMonths")}
                    </Button>
                  </div>
                  {expanded && (
                    <div className="period-months" id={`period-year-${year}`}>
                      {keys.map((key, i) => {
                        const chosen = draft[key];
                        const weeksOpen = expandedMonth === key;
                        const toggleMonth = (checked: boolean) => {
                          const next = { ...draft };
                          if (checked) next[key] = null;
                          else delete next[key];
                          setDraft(next);
                        };
                        return (
                          <div key={key} className="period-month">
                            <div className="period-option-row">
                              <PeriodCheckbox
                                label={months[i]}
                                full={chosen === null}
                                partial={Array.isArray(chosen)}
                                onChange={toggleMonth}
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                aria-expanded={weeksOpen}
                                aria-label={`${t("pickWeeks")} · ${months[i]}`}
                                aria-controls={`period-month-${key}`}
                                onClick={() =>
                                  setExpandedMonth(weeksOpen ? null : key)
                                }
                              >
                                {t("pickWeeks")}
                              </Button>
                            </div>
                            {weeksOpen && (
                              <div
                                className="period-weeks"
                                id={`period-month-${key}`}
                              >
                                {monthWeeks(key, calendar, firstDay).map(
                                  ({ from, to }, index, weeks) => {
                                    const indices =
                                      chosen === null
                                        ? weeks.map((_, n) => n)
                                        : (chosen ?? []);
                                    return (
                                      <PeriodCheckbox
                                        key={from}
                                        label={`${t("weekNumber")} ${num(index + 1, locale)} · ${displayDate(from, locale, { year: undefined, weekday: "long" })} – ${displayDate(shiftDate(to, -1), locale, { year: undefined, weekday: "long" })}`}
                                        full={indices.includes(index)}
                                        onChange={(checked) => {
                                          const next = { ...draft };
                                          const selected = checked
                                            ? [...indices, index]
                                            : indices.filter(
                                                (n) => n !== index,
                                              );
                                          if (selected.length)
                                            next[key] =
                                              selected.length === weeks.length
                                                ? null
                                                : selected;
                                          else delete next[key];
                                          setDraft(next);
                                        }}
                                      />
                                    );
                                  },
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
            <div className="form-actions">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDraft({})}
              >
                {t("clearPeriod")}
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={!Object.keys(draft).length}
                onClick={() => {
                  onChange(draft);
                  setDraft(null);
                }}
              >
                {t("applyPeriod")}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
