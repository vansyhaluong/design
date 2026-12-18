import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/auth";
import { submissionLink } from "@/lib/submission-link";

async function hasReviewerDbRole(userId: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return false;

  try {
    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data } = await admin
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    return data?.role === "ADMIN" || data?.role === "TEACHER";
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  // Safeguard: if Supabase OAuth falls back to Site URL (/?code=...),
  // forward to /auth/callback so the PKCE code is still exchanged cleanly.
  if (
    request.nextUrl.pathname === "/" &&
    request.nextUrl.searchParams.has("code")
  ) {
    const callbackUrl = request.nextUrl.clone();
    callbackUrl.pathname = "/auth/callback";
    return NextResponse.redirect(callbackUrl);
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Làm mới session cookie Supabase trên mỗi request
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminApi =
    pathname === "/api/admin" || pathname.startsWith("/api/admin/");
  const isMyArtworksPage =
    pathname === "/my-artworks" || pathname.startsWith("/my-artworks/");

  if (isMyArtworksPage && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    const params = request.nextUrl.searchParams;
    const next = params.get("submit") === "1" ? submissionLink(params.get("event")) : pathname;
    loginUrl.search = new URLSearchParams({ next }).toString();
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminPage || isAdminApi) {
    const allowed =
      Boolean(user) &&
      (isAdminEmail(user?.email) || (user ? await hasReviewerDbRole(user.id) : false));

    if (!allowed) {
      if (isAdminApi) {
        return NextResponse.json(
          { error: "Forbidden: Reviewer or Admin access required" },
          { status: 403 }
        );
      }

      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/";
      redirectUrl.search = "";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
