import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { comparisonSql, buildPeriod, type Result } from "@/lib/period-stats";

export async function GET(request: Request) {
  if ((await getCurrentUser())?.role !== "ADMIN") return new Response(null, {status:403});
  const params = new URL(request.url).searchParams;
  const first = params.get("first")?.toLowerCase();
  const second = params.get("second")?.toLowerCase();
  const uuid = /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/;
  if (!first || !second || first===second || !uuid.test(first) || !uuid.test(second)) {
    return new Response(null,{status:400});
  }
  try {
    const rows = await query<Result>(comparisonSql,[first,second,params.get("matched")==="1"]);
    if (rows.length!==2) return new Response(null,{status:404});
    return Response.json(rows.map(buildPeriod),{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return new Response(null,{status:503});
  }
}
