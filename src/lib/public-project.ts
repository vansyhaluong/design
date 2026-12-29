import type { Project } from "./project";

export type PublicProject = {
  kind: Project["kind"];
  url: string | null;
  teammates: string[];
};

export function projectLabel(kind: PublicProject["kind"]) {
  return kind === "APP" ? "App" : "Website";
}

// Never serialize the private project object (including student IDs) to a public page.
export function publicProject(value?: Project | null): PublicProject | null {
  if (!value || (value.kind !== "WEBSITE" && value.kind !== "APP")) return null;
  let url = null;
  if (typeof value.url === "string" && URL.canParse(value.url)) {
    const link = new URL(value.url);
    if (["http:", "https:"].includes(link.protocol) && !link.username && !link.password) url = link.href;
  }
  const teammates = Array.isArray(value.members)
    ? value.members.flatMap(m => typeof m?.name === "string" && m.name.trim() ? [m.name.trim()] : []).slice(0,4)
    : [];
  return {kind:value.kind, url, teammates};
}

export function authorCredit(work: {studentName: string; project?: PublicProject | null}) {
  const others = work.project?.teammates.length;
  return others ? work.studentName + " +" + others : work.studentName;
}
