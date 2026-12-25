import { loginPage, resetCooldown, ADMIN_EMAIL } from "./email-helpers";
import { test, expect } from "@playwright/test";
import { dateKey, shiftDate, weekStart } from "../../src/lib/dates";
import { readBackupWorkbook } from "../../src/lib/backup-workbook";
import type { Workspace } from "../../src/lib/types";
const origin = "http://localhost:3100";
test("Authentication, bilingual forms, weekly uniqueness, archive and theme", async ({
  page,
  request,
}) => {
  expect((await request.get("/api/workspace")).status()).toBe(401);
  await resetCooldown(ADMIN_EMAIL);
  await loginPage(page, ADMIN_EMAIL);
  const api = page.request;
  const post = async (entity: string, data: object) => {
    const response = await api.post(`/api/${entity}`, {
      headers: { origin },
      data,
    });
    expect(response.status(), await response.text()).toBe(201);
    return (await response.json())._id as string;
  };
  const teacher = await post("people", {
    kind: "teacher",
    name: "استاد احمدی",
    phone: "0700000001",
    email: "",
    active: true,
  });
  const supervisor = await post("people", {
    kind: "supervisor",
    name: "نگران کریمی",
    phone: "0700000002",
    email: "",
    active: true,
  });
  const topicId = crypto.randomUUID();
  const book = await post("curricula", {
    name: "اکسیر اندیشه‌ها",
    pages: 100,
    topics: [
      { id: topicId, title: "اندیشه و شناخت", startPage: 1, endPage: 20 },
    ],
  });
  const today = dateKey(new Date());
  const c = await post("classes", {
    number: "101",
    name: "صنف معرفت",
    teacherId: teacher,
    supervisorId: supervisor,
    location: "کابل",
    startTime: "14:00",
    endTime: "15:00",
    studentCount: 30,
    startedOn: shiftDate(today, -70),
  });
  const r = await post("reports", {
    classId: c,
    curriculumId: book,
    topicIds: [topicId],
    lesson: "اندیشه و شناخت",
    totalStudents: 30,
    present: 27,
    reportDate: today,
  });
  const duplicate = await api.post("/api/reports", {
    headers: { origin },
    data: {
      classId: c,
      curriculumId: book,
      topicIds: [],
      lesson: "Duplicate",
      totalStudents: 30,
      present: 27,
      reportDate: today,
    },
  });
  expect(duplicate.status()).toBe(409);
  const invalid = await api.post("/api/reports", {
    headers: { origin },
    data: {
      classId: c,
      curriculumId: book,
      topicIds: [],
      lesson: "Invalid",
      totalStudents: 30,
      present: 31,
      reportDate: shiftDate(today, -7),
    },
  });
  expect(invalid.status()).toBe(422);
  expect(
    (
      await api.post("/api/reports", {
        headers: { origin: "https://another-site.example" },
        data: {},
      })
    ).status(),
  ).toBe(403);
  for (let i = 1; i <= 8; i++)
    await post("reports", {
      classId: c,
      curriculumId: book,
      topicIds: [topicId],
      lesson: "اندیشه و شناخت",
      totalStudents: 30,
      present: 26 + (i % 4),
      reportDate: shiftDate(today, -i * 7),
    });
  await page.getByRole("link", { name: "Classes", exact: true }).click();
  await expect(page.getByText("صنف معرفت", { exact: true })).toBeVisible();
  await expect(page.getByText("2:00 PM", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Current enrollment", { exact: true }).fill("32");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("link", { name: "Curriculum library", exact: true })
    .click();
  await page.getByRole("button", { name: "Details", exact: true }).click();
  await expect(
    page.getByRole("dialog").getByText("اندیشه و شناخت", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("link", { name: "Supervisors", exact: true }).click();
  await expect(page.getByText("نگران کریمی", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Language", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "fa");
  await expect(
    page.getByRole("heading", { name: "نگران‌های صنف", exact: true }),
  ).toBeVisible();
  const studyProfile = {
    "درجهٔ تحصیل": "لیسانس",
    "کتاب مورد مطالعه (نصاب)": "اکسیر اندیشه‌ها",
    "اسم استادش": "استاد نمونه",
    "اسم نگرانش": "نگران نمونه",
    "مدت شرکت در درس‌ها": "۲ سال و ۳ ماه",
  };
  const dialog = page.getByRole("dialog");
  await page
    .getByRole("row", { name: /نگران کریمی/ })
    .getByRole("button", { name: "ویرایش", exact: true })
    .click();
  await expect(dialog.getByLabel("اسم و تخلص", { exact: true })).toHaveValue(
    "نگران کریمی",
  );
  await expect(dialog.getByLabel("نمبر فعال وتساپ")).toHaveValue(
    "0700000002",
  );
  const supervisorProfile = { ولایت: "هرات", ...studyProfile };
  for (const [label, value] of Object.entries(supervisorProfile)) {
    const field = dialog.getByLabel(label, { exact: true });
    await expect(field).toBeEmpty();
    await field.fill(value);
  }
  await dialog
    .getByRole("button", { name: "ذخیرهٔ تغییرات", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole("link", { name: "اساتید", exact: true }).click();
  await page.getByRole("button", { name: "افزودن استاد", exact: true }).click();
  await dialog.getByLabel("اسم و تخلص", { exact: true }).fill("استاد محمدی");
  await dialog.getByLabel("نمبر فعال وتساپ").fill("0700000003");
  const teacherProfile = { ولایت: "كابل", ...studyProfile };
  for (const [label, value] of Object.entries(teacherProfile))
    await dialog.getByLabel(label, { exact: true }).fill(value);
  await dialog.getByRole("button", { name: "ثبت", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const provinceFilter = page.getByLabel("فیلتر بر اساس ولایت");
  await provinceFilter.fill("کابل");
  await expect(page.getByRole("row", { name: /استاد محمدی/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /استاد احمدی/ })).toHaveCount(0);
  await expect(page.getByText("۱ اساتید", { exact: true })).toBeVisible();
  await provinceFilter.clear();
  await expect(page.getByRole("row", { name: /استاد احمدی/ })).toBeVisible();

  const staff: Workspace = await (await api.get("/api/workspace")).json();
  const savedProfile = {
    educationLevel: "لیسانس",
    studyBook: "اکسیر اندیشه‌ها",
    ownTeacherName: "استاد نمونه",
    ownSupervisorName: "نگران نمونه",
    studyDuration: "۲ سال و ۳ ماه",
  };
  expect(staff.people.find((p) => p._id === supervisor)).toMatchObject({
    ...savedProfile,
    province: "هرات",
    name: "نگران کریمی",
    phone: "0700000002",
  });
  expect(staff.people.find((p) => p.name === "استاد محمدی")).toMatchObject({
    ...savedProfile,
    province: "كابل",
    phone: "0700000003",
  });
  expect(staff.people.find((p) => p._id === teacher)).not.toHaveProperty(
    "province",
  );
  await page.getByRole("button", { name: "تم تاریک", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("link", { name: "نمای کلی", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "نمای کلی", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-results/dashboard-fa-dark.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "تم روشن", exact: true }).click();
  await page.screenshot({
    path: "test-results/dashboard-fa-light.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "ثبت گزارش", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByLabel("تاریخ گزارش — ماه", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "بستن", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/dashboard-fa-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("link", { name: "زبان", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "test-results/dashboard-en-light.png",
    fullPage: true,
  });
  const archive = await api.patch(`/api/classes/${c}`, {
    headers: { origin },
    data: { action: "archive" },
  });
  expect(archive.status()).toBe(200);
  expect(
    (await (await api.get("/api/reports?archived=true")).json()).items.some(
      (row: { _id: string }) => row._id === r,
    ),
  ).toBe(true);
  let workspace = await (await api.get("/api/workspace")).json();
  expect(
    workspace.classes.find((row: { _id: string }) => row._id === c).archivedAt,
  ).not.toBeNull();
  expect(workspace.reports.some((row: { _id: string }) => row._id === r)).toBe(
    true,
  );
  expect(
    (
      await api.patch(`/api/classes/${c}`, {
        headers: { origin },
        data: { action: "restore" },
      })
    ).status(),
  ).toBe(200);
  const backup = await api.get("/api/backup");
  expect(backup.ok()).toBe(true);
  const snapshot = (await readBackupWorkbook(await backup.body())) as {
    version: number;
  };
  expect(snapshot.version).toBe(2);
  expect(
    (
      await api.post("/api/backup/restore", {
        headers: { origin },
        data: snapshot,
      })
    ).status(),
  ).toBe(409);
  workspace = await (await api.get("/api/workspace")).json();
  const saved = workspace.reports.find((row: { _id: string }) => row._id === r);
  expect(saved.weekStart).toBe(weekStart(today, 5));
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
});
