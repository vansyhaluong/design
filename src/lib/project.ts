import { normalizeStudentId, studentIdError } from "@/lib/author-identity";

export const PROJECT_LABELS = { WEBSITE: "Website", APP: "App" };
export const MAX_MEMBERS = 5;
export type ProjectMember = { name: string; student_id: string };
export type Project = { kind: keyof typeof PROJECT_LABELS; url: string | null; members: ProjectMember[] };
export const emptyProject: Project = {kind:"WEBSITE", url:null, members:[]};

function productLink(value: unknown) {
  if (value == null || value === "") return null;
  if (typeof value === "string" && value.length <= 2048) {
    const raw = value.trim();
    if (!raw) return null;
    if (/^https?:\/\//i.test(raw) && !/[\s\\]/.test(raw) && URL.canParse(raw)) {
      const link = new URL(raw);
      if (!link.username && !link.password) return link.href;
    }
  }
  throw new Error("Link sản phẩm cần bắt đầu bằng https:// hoặc http:// và không chứa thông tin đăng nhập.");
}

// Use the same checks before upload in both editors and in every multipart API.
export function readProject(form: FormData): Project | null {
  if (String(form.get("media_type")).toUpperCase() !== "PROJECT") return null;
  if (!String(form.get("event_id") ?? "").trim() || !String(form.get("department_id") ?? "").trim())
    throw new Error("Chọn sự kiện và khoa cho dự án.");
  if (!String(form.get("concept_description") ?? "").trim()) throw new Error("Vui lòng nhập mô tả dự án.");
  if (form.get("youtube_url")) throw new Error("Dự án chỉ nhận ảnh giao diện, không nhận video.");
  const representative = normalizeStudentId(form.get("student_id"));
  if (!String(form.get("author_name") ?? "").trim() || studentIdError(representative))
    throw new Error("Nhập họ tên và MSSV hợp lệ của người đại diện.");
  let project: Partial<Project> | null;
  try { project = JSON.parse(String(form.get("project"))); }
  catch { throw new Error("Thông tin dự án không hợp lệ."); }
  if (project?.kind !== "WEBSITE" && project?.kind !== "APP") throw new Error("Chọn Website hoặc App.");
  if (!Array.isArray(project.members) || project.members.length >= MAX_MEMBERS)
    throw new Error("Dự án có tối đa 5 người, tính cả người đại diện.");
  const seen = new Set([representative]);
  const members = project.members.map((member, index) => {
    const name = typeof member?.name === "string" ? member.name.trim().replace(/\s+/g, " ") : "";
    const student_id = normalizeStudentId(member?.student_id);
    if (!name || name.length > 120 || student_id.length > 32 || studentIdError(student_id))
      throw new Error("Kiểm tra họ tên và MSSV của thành viên thứ " + (index + 2) + ".");
    if (seen.has(student_id)) throw new Error("Mỗi MSSV chỉ được xuất hiện một lần trong nhóm.");
    seen.add(student_id);
    return {name, student_id};
  });
  return {kind:project.kind, url:productLink(project.url), members};
}

export function appendProject(form: FormData, project: Project) {
  form.set("project", JSON.stringify(project));
  readProject(form);
}
