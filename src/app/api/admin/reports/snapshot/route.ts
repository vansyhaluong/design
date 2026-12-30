import { revalidateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { snapshotStatus, SnapshotError, type SnapshotChange } from "@/lib/reports/snapshots";

async function handle(request: Request) {
  const user=await getCurrentUser();
  if(user?.role!=="ADMIN") return new Response(null,{status:403});
  const id=new URL(request.url).searchParams.get("event") ?? "";
  if(!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) return new Response(null,{status:400});
  let change:SnapshotChange|undefined;
  if(request.method==="POST") {
    if(request.headers.get("content-type")?.split(";")[0]!=="application/json")
      return new Response(null,{status:415});
    const body=await request.json().catch(()=>null);
    if(!Number.isSafeInteger(body?.version) || !["finalize","reopen"].includes(body.action)
      || (body.action==="reopen" && typeof body.reason!=="string")) return new Response(null,{status:400});
    change=body;
  }
  try {
    const status = await snapshotStatus(id,user.id,change);
    if (change) revalidateTag("gallery-events", { expire: 0 });
    return Response.json(status,{headers:{"Cache-Control":"private, no-store"}});
  } catch(error) {
    if(error instanceof SnapshotError) return Response.json({error:error.message},{status:error.status});
    console.error("Snapshot request failed",error instanceof Error ? error.name : "unknown");
    return new Response(null,{status:500});
  }
}

export const GET=handle;
export const POST=handle;
