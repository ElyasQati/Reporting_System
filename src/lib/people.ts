import type { Person } from "./types";

export function hasPersonRole(
  person: Pick<Person, "kind" | "alsoSupervisor">,
  role: Person["kind"],
) {
  return (
    person.kind === role ||
    (role === "supervisor" &&
      person.kind === "teacher" &&
      person.alsoSupervisor === true)
  );
}
