"use client";

import { useState } from "react";
import { num, displayDate } from "@/lib/client";
import { weekdayKeys } from "@/lib/i18n";
import type { MissingReport } from "@/lib/report-schedule";
import type { Workspace } from "@/lib/types";
import { Button } from "./ui";
import { useI18n } from "./providers";
import type { Editor } from "./entity-form";

export function MissingReports({
  missing,
  people,
  open,
}: {
  missing: MissingReport[];
  people: Workspace["people"];
  open?: (editor: Editor) => void;
}) {
  const { t, locale } = useI18n();
  const [limit, setLimit] = useState(8);
  const names = new Map(people.map((p) => [p._id, p.name]));
  return (
    <section
      className={`missing-reports${missing.length ? " has-missing-reports" : ""}`}
      aria-label={t("missingReports")}
    >
      <div className="section-heading">
        <h2>{t("missingReports")}</h2>
        <span className="missing-count">{num(missing.length, locale)}</span>
      </div>
      {missing.length === 0 ? (
        <p className="muted small">{t("noMissingReports")}</p>
      ) : (
        <ul>
          {missing.slice(0, limit).map(({ classroom, date, week }) => {
            const staff =
              classroom.assignments?.findLast(
                (assignment) => assignment.effectiveOn <= date,
              ) ?? classroom;
            return (
              <li key={`${classroom._id}|${week}`}>
                <div>
                  <strong>
                    {classroom.name} · {classroom.number}
                  </strong>
                  <small>
                    {names.get(staff.teacherId) ?? "—"} ·{" "}
                    {names.get(staff.supervisorId) ?? "—"}
                  </small>
                </div>
                <div>
                  <span>{displayDate(date, locale)}</span>
                  <small>
                    {classroom.lessonDay == null
                      ? t("lessonDayUnset")
                      : t(weekdayKeys[classroom.lessonDay])}
                  </small>
                </div>
                {open && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      open({
                        entity: "reports",
                        classId: classroom._id,
                        reportDate: date,
                      })
                    }
                  >
                    {t("addReport")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {limit < missing.length && (
        <Button type="button" onClick={() => setLimit((n) => n + 8)}>
          {t("showMore")}
        </Button>
      )}
    </section>
  );
}
