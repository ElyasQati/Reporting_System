import { shiftDate, weekStart, type DateRange } from "./dates";
import type { Curriculum, Report, SchoolClass } from "./types";

export type PreviousLesson = Pick<Report, "curriculumId" | "topicIds">;

export function nextTopicId(
  curriculum: Curriculum,
  previous?: PreviousLesson | null,
) {
  const seen =
    previous?.curriculumId === curriculum._id ? previous.topicIds : [];
  const last = curriculum.topics.findLastIndex((topic) =>
    seen.includes(topic.id),
  );
  return curriculum.topics[last + 1]?.id;
}

export function scheduledLessonDate(
  week: string,
  lessonDay: number,
  firstDay: number,
) {
  return shiftDate(week, (lessonDay - firstDay + 7) % 7);
}

export type MissingReport = {
  classroom: SchoolClass;
  week: string;
  date: string;
};

export function reportingStatus(
  classes: SchoolClass[],
  reports: Report[],
  ranges: DateRange[],
  today: string,
  firstDay: number,
) {
  const slices = new Map<string, DateRange[]>();
  const tomorrow = shiftDate(today, 1);
  for (const range of ranges) {
    const to = range.to < tomorrow ? range.to : tomorrow;
    for (
      let week = weekStart(range.from, firstDay);
      week < to && range.from < to;
      week = shiftDate(week, 7)
    ) {
      const weekEnd = shiftDate(week, 7);
      const slice = {
        from: week > range.from ? week : range.from,
        to: weekEnd < to ? weekEnd : to,
      };
      const list = slices.get(week);
      if (list) list.push(slice);
      else slices.set(week, [slice]);
    }
  }
  const submittedKeys = new Set(
    reports
      .filter((r) => !r.archivedAt && r.weekStart)
      .map((r) => `${r.classId}|${r.weekStart}`),
  );
  const active = classes.filter((c) => c.startedOn && !c.archivedAt);
  const missing: MissingReport[] = [];
  let submitted = 0;
  for (const [week, periods] of slices) {
    for (const classroom of active) {
      const start = classroom.startedOn!;
      const scheduled =
        classroom.lessonDay == null
          ? null
          : scheduledLessonDate(week, classroom.lessonDay, firstDay);
      const date = periods
        .map(({ from, to }) => {
          const candidate = scheduled ?? (start > from ? start : from);
          return candidate >= start && candidate >= from && candidate < to
            ? candidate
            : null;
        })
        .find((candidate) => candidate !== null);
      if (!date) continue;
      if (submittedKeys.has(`${classroom._id}|${week}`)) submitted++;
      else missing.push({ classroom, week, date });
    }
  }
  missing.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      a.classroom.number.localeCompare(b.classroom.number),
  );
  return { expected: submitted + missing.length, submitted, missing };
}
