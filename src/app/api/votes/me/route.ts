import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({
      authenticated: false,
      likedArtworkIds: [] as string[],
    });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("votes")
      .select("artwork_id")
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({
        authenticated: true,
        likedArtworkIds: [] as string[],
      });
    }

    return NextResponse.json({
      authenticated: true,
      likedArtworkIds: (data ?? []).map((row) => row.artwork_id),
    });
  } catch {
    return NextResponse.json({
      authenticated: true,
      likedArtworkIds: [] as string[],
    });
  }
}
