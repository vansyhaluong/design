import { getCurrentUser } from "@/lib/auth";
import { loadReport } from "@/lib/reports/data";

export async function GET(request: Request) {
  if ((await getCurrentUser())?.role !== "ADMIN") return new Response(null,{status:403});
  const params = new URL(request.url).searchParams;
  const id = params.get("event") ?? "";
  const format = params.get("format");
  if (!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id) || (format!=="xlsx" && format!=="pdf")) {
    return new Response(null,{status:400});
  }
  try {
    const report = await loadReport(id,format==="pdf" && params.get("compare")==="1");
    if(!report) return new Response(null,{status:404});
    const bytes = format==="xlsx"
      ? await (await import("@/lib/reports/excel")).excelReport(report)
      : await (await import("@/lib/reports/pdf")).pdfReport(report);
    const name = "bao-cao-"+report.event.name.replace(/[^\p{L}\p{N}]+/gu,"-")+"."+format;
    return new Response(new Uint8Array(bytes),{headers:{
      "Content-Type":format==="xlsx"?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"application/pdf",
      "Content-Disposition":`attachment; filename="bao-cao.${format}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control":"private, no-store",
      "X-Content-Type-Options":"nosniff",
    }});
  } catch(error) {
    console.error("Report generation failed", error instanceof Error ? error.name : "unknown");
    return new Response(null,{status:500});
  }
}
