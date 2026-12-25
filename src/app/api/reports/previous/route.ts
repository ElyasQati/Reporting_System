import { NextResponse } from "next/server";
import { z } from "zod";
import { workspaceOwner } from "@/lib/access";
import { validDate } from "@/lib/dates";
import { api, ApiError } from "@/lib/http";
import { workspaceCollections } from "@/lib/workspace";

export const GET = api(async (request, user) => {
  const params = request.nextUrl.searchParams;
  const classId = z.uuid().parse(params.get("classId"));
  const before = params.get("before");
  if (!before || !validDate(before)) throw new ApiError("INVALID_PERIOD", 422);
  const c = await workspaceCollections(workspaceOwner(user));
  const classroom = await c.classes.findOne({ _id: classId, archivedAt: null });
  if (!classroom) throw new ApiError("NOT_FOUND", 404);
  const previous = await c.reports.findOne(
    { classId, weekStart: { $type: "string", $lt: before }, archivedAt: null },
    {
      sort: { weekStart: -1 },
      projection: { _id: 0, curriculumId: 1, topicIds: 1 },
    },
  );
  return NextResponse.json(
    { previous },
    { headers: { "Cache-Control": "no-store" } },
  );
});
