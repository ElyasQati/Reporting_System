import { expect, it, vi } from "vitest";
import { archiveEntity, saveEntity } from "../src/lib/services";
import { workspaceCollections } from "../src/lib/workspace";

vi.mock("../src/lib/workspace", () => ({ workspaceCollections: vi.fn() }));

const teacherId = "25fffeeb-de81-4148-bb56-98f681a73d47";
const staff = { _id: teacherId, kind: "teacher", alsoSupervisor: true };
const classroom = {
  teacherId,
  supervisorId: teacherId,
  name: "Class",
  number: "1",
  location: "Kabul",
  startTime: "08:00",
  endTime: "09:00",
  studentCount: 15,
  startedOn: "2026-06-03",
};

function stubWorkspace(record: object | null = null, assignedClasses = 0) {
  const collection = {
    findOne: vi.fn().mockResolvedValue(record),
    insertOne: vi.fn(),
    updateOne: vi.fn(),
  };
  const find = vi.fn().mockReturnValue({
    toArray: vi.fn().mockResolvedValue([staff]),
  });
  const countDocuments = vi.fn().mockResolvedValue(assignedClasses);
  vi.mocked(workspaceCollections).mockResolvedValue({
    collection: () => collection,
    people: { find },
    classes: { countDocuments },
  } as unknown as Awaited<ReturnType<typeof workspaceCollections>>);
  return { collection, find, countDocuments };
}

it("accepts the same dual-role record for both class assignments", async () => {
  const { collection, find } = stubWorkspace();
  await saveEntity("owner", "classes", classroom);
  expect(find).toHaveBeenCalledWith({
    _id: { $in: [teacherId] },
    active: true,
    archivedAt: null,
  });
  expect(collection.insertOne).toHaveBeenCalledWith(expect.objectContaining({
    teacherId,
    supervisorId: teacherId,
  }));
});

it("restores a class with one person filling both roles", async () => {
  const { collection } = stubWorkspace({ ...classroom, archivedAt: "2026-06-07" });
  await archiveEntity("owner", "classes", "class", "restore");
  expect(collection.updateOne).toHaveBeenCalledWith(
    { _id: "class" },
    { $set: { archivedAt: null, updatedAt: expect.any(String) } },
  );
});

it("keeps the role if the teacher still supervises a class", async () => {
  const { collection, countDocuments } = stubWorkspace(staff, 1);
  await expect(saveEntity("owner", "people", {
    kind: "teacher",
    name: "Teacher",
    alsoSupervisor: false,
  }, teacherId)).rejects.toMatchObject({ code: "PERSON_HAS_SUPERVISION" });
  expect(countDocuments).toHaveBeenCalledWith({ supervisorId: teacherId });
  expect(collection.updateOne).not.toHaveBeenCalled();
});
