import { describe, it, expect } from "vitest";
import {
  calendarDate,
  calendarParts,
  closedWeeks,
  dateKey,
  decodeDateRanges,
  deadline,
  defaultSettings,
  encodeDateRanges,
  inDateRanges,
  monthBounds,
  monthWeeks,
  periodKey,
  rangeWeeks,
  selectedDateRanges,
  shiftDate,
  weekStart,
} from "../src/lib/dates";
describe("Reporting calendar", () => {
  it("separates the same month in different years", () => {
    expect(monthBounds("2025-06")).toEqual({
      from: "2025-06-01",
      to: "2025-07-01",
    });
    expect(monthBounds("2026-06")).toEqual({
      from: "2026-06-01",
      to: "2026-07-01",
    });
    expect(monthBounds("2026-12").to).toBe("2027-01-01");
  });
  it("converts Nowruz and Persian leap months without changing the canonical date", () => {
    expect(calendarDate(1404, 1, 1, "persian")).toBe("2025-03-21");
    expect(calendarDate(1403, 12, 30, "persian")).toBe("2025-03-20");
    expect(calendarParts("2025-03-21", "persian")).toEqual({
      year: 1404,
      month: 1,
      day: 1,
    });
    expect(monthBounds("1403-12", "persian")).toEqual({
      from: "2025-02-19",
      to: "2025-03-21",
    });
    expect(() => calendarDate(1404, 12, 30, "persian")).toThrow("INVALID_DATE");
  });
  it("keeps Friday through Thursday in the same week across a year boundary", () => {
    expect(weekStart("2026-01-01", 5)).toBe("2025-12-26");
    expect(weekStart("2026-01-02", 5)).toBe("2026-01-02");
    expect(weekStart("2026-10-24", 5)).toBe("2026-10-23");
  });
  it("closes the week only after Thursday 11:59 PM in Kabul", () => {
    expect(deadline("2026-10-16", defaultSettings).toISOString()).toBe(
      "2026-10-22T19:29:59.999Z",
    );
    const before = closedWeeks(
      defaultSettings,
      new Date("2026-10-22T19:29:59Z"),
    );
    const after = closedWeeks(
      defaultSettings,
      new Date("2026-10-22T19:30:00Z"),
    );
    expect(before.at(-1)).toBe("2026-10-09");
    expect(after.at(-1)).toBe("2026-10-16");
    expect(dateKey(new Date("2026-10-22T20:00:00Z"))).toBe("2026-10-23");
  });
  it("filters independently chosen weeks across Persian months and years", () => {
    const ranges = selectedDateRanges(
      { "1405-10": [0, 1], "1405-11": [1], "1406-01": [0] },
      "persian",
      5,
    );
    expect(ranges).toHaveLength(3);
    expect(decodeDateRanges(encodeDateRanges(ranges))).toEqual(ranges);
    expect(inDateRanges(calendarDate(1405, 10, 4, "persian"), ranges)).toBe(true);
    expect(inDateRanges(calendarDate(1405, 11, 2, "persian"), ranges)).toBe(false);
    expect(inDateRanges(monthWeeks("1406-01", "persian", 5)[0].from, ranges)).toBe(true);
    expect(inDateRanges(ranges[0].to, ranges)).toBe(false);
    expect(decodeDateRanges("2026-02-30/2026-03-02")).toBeNull();
    expect(decodeDateRanges("2026-03-02/2026-03-01")).toBeNull();
  });

  it("assigns a week crossing a month boundary to the month of its Friday", () => {
    const june = monthWeeks("2026-06", "gregory", 5);
    const july = monthWeeks("2026-07", "gregory", 5);
    const ranges = [june.at(-1)!, july[0]];
    expect(ranges).toEqual([
      { from: "2026-06-26", to: "2026-07-03" },
      { from: "2026-07-03", to: "2026-07-10" },
    ]);
    expect(rangeWeeks(ranges, 5)).toEqual(["2026-06-26", "2026-07-03"]);
    expect(selectedDateRanges({ "2026-06": null }, "gregory", 5)).toEqual([
      { from: "2026-06-05", to: "2026-07-03" },
    ]);
  });

  it("lists 4–10 Jadi as one week and carries the last Dalu week into Hoot", () => {
    const jadi = monthWeeks("1405-10", "persian", 5);
    const dalu = monthWeeks("1405-11", "persian", 5);
    expect(jadi[0].from).toBe(calendarDate(1405, 10, 4, "persian"));
    expect(shiftDate(jadi[0].to, -1)).toBe(calendarDate(1405, 10, 10, "persian"));
    expect(jadi.at(-1)?.to).toBe(dalu[0].from);
    expect(dalu).toHaveLength(5);
    expect(dalu[0].from).toBe(calendarDate(1405, 11, 2, "persian"));
    expect(shiftDate(dalu.at(-1)!.to, -1)).toBe(calendarDate(1405, 12, 6, "persian"));
    for (const range of [...jadi, ...dalu]) {
      expect(weekStart(range.from, 5)).toBe(range.from);
      expect(shiftDate(range.from, 7)).toBe(range.to);
    }
    expect(periodKey(weekStart(calendarDate(1405, 11, 1, "persian"), 5), "persian"))
      .toBe("1405-10");
  });
});
