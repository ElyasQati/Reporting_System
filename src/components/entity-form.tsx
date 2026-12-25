"use client";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  classSchema,
  curriculumSchema,
  personSchema,
  reportSchema,
} from "@/lib/validation";
import { dateKey, weekStart } from "@/lib/dates";
import { errorText, weekdayKeys } from "@/lib/i18n";
import { hasPersonRole } from "@/lib/people";
import { nextTopicId, type PreviousLesson } from "@/lib/report-schedule";
import { num, request, RequestError } from "@/lib/client";
import type {
  Curriculum,
  Person,
  Report,
  SchoolClass,
  Topic,
  Workspace,
} from "@/lib/types";
import { useI18n } from "./providers";
import { Button, Field, IconButton, Modal } from "./ui";
import { DateField, TimeField } from "./date-controls";
import { PlusIcon, TrashIcon } from "./icons";
export type Entity = "classes" | "people" | "curricula" | "reports";
export type Editable = SchoolClass | Person | Curriculum | Report;
export interface Editor {
  entity: Entity;
  record?: Editable;
  kind?: "teacher" | "supervisor";
  classId?: string;
  reportDate?: string;
}
export function EntityForm({
  editor,
  data,
  onClose,
  onSaved,
}: {
  editor: Editor;
  data: Workspace;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const { entity, record, kind } = editor;
  const old = (record ?? {}) as Partial<
    SchoolClass & Person & Curriculum & Report
  >;
  const [form, setForm] = useState({
    name: old.name ?? "",
    number: old.number ?? "",
    teacherId: old.teacherId ?? "",
    supervisorId: old.supervisorId ?? "",
    location: old.location ?? "",
    lessonDay: (record ? old.lessonDay : data.settings.weekStartsOn) as SchoolClass["lessonDay"],
    startTime: old.startTime ?? "08:00",
    endTime: old.endTime ?? "09:00",
    startedOn:
      old.startedOn ??
      (record ? "" : dateKey(new Date(), data.settings.timezone)),
    studentCount: old.studentCount ?? 0,
    kind: old.kind ?? kind ?? "teacher",
    alsoSupervisor: old.alsoSupervisor,
    phone: old.phone ?? "",
    email: old.email ?? "",
    active: old.active ?? true,
    province: old.province,
    educationLevel: old.educationLevel,
    studyBook: old.studyBook,
    ownTeacherName: old.ownTeacherName,
    ownSupervisorName: old.ownSupervisorName,
    studyDuration: old.studyDuration,
    pages: old.pages ?? 100,
    topics: old.topics ?? ([] as Topic[]),
    classId: old.classId ?? editor.classId ?? "",
    curriculumId: old.curriculumId,
    topicIds: old.topicIds,
    lesson: old.lesson,
    totalStudents:
      old.totalStudents ??
      data.classes.find((c) => c._id === editor.classId)?.studentCount ??
      0,
    present: old.present ?? 0,
    reportDate:
      old.reportDate ??
      (record ? "" : editor.reportDate ?? dateKey(new Date(), data.settings.timezone)),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<string[]>([]);
  const [previous, setPrevious] = useState<{ key: string; lesson: PreviousLesson | null }>();
  const reportWeek = entity === "reports" && !record && form.classId && form.reportDate
    ? weekStart(form.reportDate, data.settings.weekStartsOn)
    : "";
  const previousKey = `${form.classId}|${reportWeek}`;
  useEffect(() => {
    if (!reportWeek) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ classId: form.classId, before: reportWeek });
    void request<{ previous: PreviousLesson | null }>(`/api/reports/previous?${params}`, {
      signal: controller.signal,
    }).then((result) => {
      if (!controller.signal.aborted) setPrevious({ key: previousKey, lesson: result.previous });
    }).catch(() => {
      // A report can still be entered manually when the previous one is unavailable.
    });
    return () => controller.abort();
  }, [form.classId, reportWeek, previousKey]);

  const previousLesson = previous?.key === previousKey ? previous.lesson : undefined;
  const previousBook = data.curricula.find((c) => c._id === previousLesson?.curriculumId && !c.archivedAt);
  const curriculumId = form.curriculumId ?? previousBook?._id ?? "";
  const curriculum = data.curricula.find((c) => c._id === curriculumId);
  const suggestedTopic = !record && curriculum && previousLesson !== undefined
    ? nextTopicId(curriculum, previousLesson)
    : undefined;
  const topicIds = form.topicIds ?? (suggestedTopic ? [suggestedTopic] : []);
  const topicSummary = curriculum?.topics.filter((t) => topicIds.includes(t.id)).map((t) => t.title).join("، ") ?? "";
  const lesson = form.lesson ?? topicSummary;
  const reportClass = data.classes.find((c) => c._id === form.classId);
  const update = <K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K],
  ) => {
    setForm((f) => ({ ...f, [key]: value }));
    setInvalid((v) => v.filter((k) => k !== key));
  };
  const schema = {
    classes: classSchema,
    people: personSchema,
    curricula: curriculumSchema,
    reports: reportSchema,
  }[entity];
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const parsed = schema.safeParse(entity === "reports"
      ? { ...form, curriculumId, topicIds, lesson }
      : form);
    if (!parsed.success) {
      setInvalid(parsed.error.issues.map((i) => String(i.path[0])));
      setError(errorText("VALIDATION_ERROR", locale));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await request(`/api/${entity}${record ? `/${record._id}` : ""}`, {
        method: record ? "PUT" : "POST",
        body: JSON.stringify(parsed.data),
      });
      toast.success(t("saved"));
      await onSaved();
      onClose();
    } catch (e) {
      setError(
        errorText(
          e instanceof RequestError ? e.code : "SERVER_UNAVAILABLE",
          locale,
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  const text = (
    key:
      | "name"
      | "number"
      | "location"
      | "phone"
      | "email"
      | "province"
      | "educationLevel"
      | "studyBook"
      | "ownTeacherName"
      | "ownSupervisorName"
      | "studyDuration",
  ) => (
    <input
      required={key === "name" || key === "number" || key === "location"}
      aria-invalid={invalid.includes(key)}
      value={form[key] ?? ""}
      type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
      maxLength={key === "number" ? 30 : key === "phone" ? 40 : 150}
      onChange={(e) => update(key, e.target.value)}
    />
  );
  const count = (
    key: "studentCount" | "pages" | "totalStudents" | "present",
    min = 0,
  ) => (
    <input
      type="number"
      min={min}
      max={100000}
      required
      aria-invalid={invalid.includes(key)}
      value={form[key]}
      onChange={(e) =>
        update(key, e.target.value === "" ? 0 : Number(e.target.value))
      }
    />
  );
  const personSelect = (key: "teacherId" | "supervisorId") => (
    <select
      required
      aria-label={t(key === "teacherId" ? "teacher" : "supervisor")}
      value={form[key]}
      aria-invalid={invalid.includes(key)}
      onChange={(e) => update(key, e.target.value)}
    >
      <option value="">{t("choose")}</option>
      {data.people
        .filter(
          (p) =>
            hasPersonRole(p, key === "teacherId" ? "teacher" : "supervisor") &&
            p.active &&
            !p.archivedAt,
        )
        .map((p) => (
          <option key={p._id} value={p._id}>
            {p.name}
          </option>
        ))}
    </select>
  );
  const title = t(
    record
      ? "edit"
      : entity === "classes"
        ? "addClass"
        : entity === "reports"
          ? "addReport"
          : entity === "curricula"
            ? "addCurriculum"
            : kind === "supervisor"
              ? "addSupervisor"
              : "addTeacher",
  );
  return (
    <Modal
      title={title}
      description={entity === "reports" ? t("reportHint") : undefined}
      onClose={() => !busy && onClose()}
      wide={entity === "reports" || entity === "curricula"}
    >
      <form onSubmit={submit} className="entity-form" noValidate>
        <div className="form-grid">
          {entity === "people" && (
            <>
              <Field label={t("personName")}>{text("name")}</Field>
              <Field label={t("whatsappNumber")}>{text("phone")}</Field>
              <Field label={t("email")}>{text("email")}</Field>
              <Field label={t("status")}>
                <select
                  value={form.active ? "active" : "inactive"}
                  onChange={(e) =>
                    update("active", e.target.value === "active")
                  }
                >
                  <option value="active">{t("active")}</option>
                  <option value="inactive">{t("inactive")}</option>
                </select>
              </Field>
              <Field label={t("province")}>{text("province")}</Field>
              <Field label={t("educationLevel")}>
                {text("educationLevel")}
              </Field>
              <Field label={t("studyBook")}>{text("studyBook")}</Field>
              <Field label={t("ownTeacherName")}>
                {text("ownTeacherName")}
              </Field>
              <Field label={t("ownSupervisorName")}>
                {text("ownSupervisorName")}
              </Field>
              <Field label={t("studyDuration")}>
                {text("studyDuration")}
              </Field>
              {form.kind === "teacher" && (
                <label className="checkbox-label form-full">
                  <input
                    type="checkbox"
                    checked={form.alsoSupervisor ?? false}
                    onChange={(e) => update("alsoSupervisor", e.target.checked)}
                  />
                  {t("alsoSupervisor")}
                </label>
              )}
            </>
          )}
          {entity === "classes" && (
            <>
              <Field label={t("number")}>{text("number")}</Field>
              <Field label={t("name")}>{text("name")}</Field>
              <Field label={t("teacher")}>{personSelect("teacherId")}</Field>
              <Field label={t("supervisor")}>
                {personSelect("supervisorId")}
              </Field>
              <Field label={t("location")}>{text("location")}</Field>
              <Field label={t("studentCount")}>{count("studentCount")}</Field>
              <Field label={t("lessonDay")}>
                <select
                  aria-label={t("lessonDay")}
                  value={form.lessonDay ?? ""}
                  onChange={(e) => update("lessonDay", e.target.value === "" ? null : Number(e.target.value))}
                >
                  <option value="">{t("lessonDayUnset")}</option>
                  {weekdayKeys.map((key, day) => <option key={key} value={day}>{t(key)}</option>)}
                </select>
              </Field>
              <TimeField
                label={t("startTime")}
                value={form.startTime}
                onChange={(v) => update("startTime", v)}
              />
              <TimeField
                label={t("endTime")}
                value={form.endTime}
                onChange={(v) => update("endTime", v)}
              />
              <DateField
                label={t("startedOn")}
                value={form.startedOn}
                onChange={(v) => update("startedOn", v)}
              />
            </>
          )}
          {entity === "curricula" && (
            <>
              <Field label={t("name")}>{text("name")}</Field>
              <Field label={t("pages")}>{count("pages", 1)}</Field>
              <section className="form-full topic-editor">
                <div className="section-heading">
                  <h3>{t("topics")}</h3>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      update("topics", [
                        ...form.topics,
                        {
                          id: crypto.randomUUID(),
                          title: "",
                          startPage: 1,
                          endPage: form.pages,
                        },
                      ])
                    }
                  >
                    <PlusIcon />
                    {t("addTopic")}
                  </Button>
                </div>
                {!form.topics.length && (
                  <p className="muted">{t("noTopics")}</p>
                )}
                {form.topics.map((topic, i) => (
                  <div className="topic-row" key={topic.id}>
                    <Field label={t("topic")}>
                      <input
                        value={topic.title}
                        required
                        onChange={(e) =>
                          update(
                            "topics",
                            form.topics.map((p, j) =>
                              j === i ? { ...p, title: e.target.value } : p,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label={t("startPage")}>
                      <input
                        type="number"
                        min={1}
                        max={form.pages}
                        value={topic.startPage}
                        onChange={(e) =>
                          update(
                            "topics",
                            form.topics.map((p, j) =>
                              j === i
                                ? { ...p, startPage: Number(e.target.value) }
                                : p,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label={t("endPage")}>
                      <input
                        type="number"
                        min={topic.startPage}
                        max={form.pages}
                        value={topic.endPage}
                        onChange={(e) =>
                          update(
                            "topics",
                            form.topics.map((p, j) =>
                              j === i
                                ? { ...p, endPage: Number(e.target.value) }
                                : p,
                            ),
                          )
                        }
                      />
                    </Field>
                    <IconButton
                      label={t("delete")}
                      onClick={() =>
                        update(
                          "topics",
                          form.topics.filter((_, j) => j !== i),
                        )
                      }
                    >
                      <TrashIcon />
                    </IconButton>
                  </div>
                ))}
              </section>
            </>
          )}
          {entity === "reports" && (
            <>
              <Field label={t("class")} hint={reportClass?.lessonDay != null ? `${t("lessonDay")} · ${t(weekdayKeys[reportClass.lessonDay])}` : undefined}>
                <select
                  required
                  aria-label={t("class")}
                  value={form.classId}
                  aria-invalid={invalid.includes("classId")}
                  onChange={(e) => {
                    const c = data.classes.find(
                      (c) => c._id === e.target.value,
                    );
                    setForm((f) => ({
                      ...f,
                      classId: e.target.value,
                      totalStudents: c?.studentCount ?? 0,
                      present: Math.min(f.present, c?.studentCount ?? 0),
                      topicIds: record ? f.topicIds : undefined,
                      lesson: f.lesson === topicSummary ? undefined : f.lesson,
                    }));
                  }}
                >
                  <option value="">{t("choose")}</option>
                  {data.classes
                    .filter((c) => !c.archivedAt)
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.number} · {c.name} ·{" "}
                        {data.people.find((p) => p._id === c.teacherId)?.name}
                      </option>
                    ))}
                </select>
              </Field>
              <DateField
                label={t("reportDate")}
                value={form.reportDate}
                onChange={(v) => update("reportDate", v)}
              />
              <Field label={t("curriculum")}>
                <select
                  required
                  aria-label={t("curriculum")}
                  value={curriculumId}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      curriculumId: e.target.value,
                      topicIds: record ? [] : undefined,
                      lesson: f.lesson === topicSummary ? undefined : f.lesson,
                    }))
                  }
                >
                  <option value="">{t("choose")}</option>
                  {data.curricula
                    .filter((c) => !c.archivedAt)
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label={t("totalStudents")}>{count("totalStudents")}</Field>
              <Field label={t("present")}>{count("present")}</Field>
              <Field label={t("absent")}>
                <output className="calculated-value">
                  {num(Math.max(0, form.totalStudents - form.present), locale)}
                </output>
              </Field>
              {curriculum && (
                <fieldset className="form-full topic-options">
                  <legend className="field-label">{t("topics")}</legend>
                  {suggestedTopic && form.topicIds === undefined && previousLesson?.curriculumId === curriculum._id && (
                    <p className="muted small">{t("nextTopicHint")}</p>
                  )}
                  {!curriculum.topics.length ? (
                    <p className="muted">{t("noTopics")}</p>
                  ) : (
                    curriculum.topics.map((topic) => (
                      <label key={topic.id}>
                        <input
                          type="checkbox"
                          checked={topicIds.includes(topic.id)}
                          onChange={(e) => {
                            const ids = e.target.checked
                              ? [...topicIds, topic.id]
                              : topicIds.filter((v) => v !== topic.id);
                            setForm((f) => ({
                              ...f,
                              topicIds: ids,
                              lesson: !f.lesson || f.lesson === topicSummary ? undefined : f.lesson,
                            }));
                          }}
                        />
                        <span>
                          {topic.title}
                          <small>
                            {num(topic.startPage, locale)}–
                            {num(topic.endPage, locale)} {t("pages")}
                          </small>
                        </span>
                      </label>
                    ))
                  )}
                </fieldset>
              )}
              <Field label={t("lesson")}>
                <textarea
                  value={lesson}
                  maxLength={2000}
                  required
                  aria-invalid={invalid.includes("lesson")}
                  onChange={(e) => update("lesson", e.target.value)}
                  rows={3}
                />
              </Field>
            </>
          )}
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <Button type="button" onClick={onClose} disabled={busy}>
            {t("cancel")}
          </Button>
          <Button variant="primary" disabled={busy} type="submit">
            {t(busy ? "saving" : record ? "save" : "create")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
