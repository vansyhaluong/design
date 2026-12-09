import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { isAdminEmail } from "@/lib/auth";
import type { Profile, UserRole } from "@/types/database";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/";
  }
  return rawNext;
}

function resolveRedirectOrigin(request: NextRequest): string {
  const { origin } = request.nextUrl;
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalHost =
    !forwardedHost ||
    forwardedHost.startsWith("localhost") ||
    forwardedHost.startsWith("127.0.0.1");

  if (process.env.NODE_ENV !== "development" && !isLocalHost) {
    const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
    return `${forwardedProto}://${forwardedHost}`;
  }

  return origin;
}

function extractAvatarUrl(
  metadata: Record<string, unknown> | undefined,
  identityData: Record<string, unknown> | undefined
): string | null {
  const candidates = [
    metadata?.avatar_url,
    metadata?.picture,
    identityData?.avatar_url,
    identityData?.picture,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}

function extractFullName(
  metadata: Record<string, unknown> | undefined,
  identityData: Record<string, unknown> | undefined
): string | null {
  const candidates = [
    metadata?.full_name,
    metadata?.name,
    identityData?.full_name,
    identityData?.name,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const cookieNextRaw = request.cookies.get("auth_next_path")?.value ?? null;
  let decodedCookieNext: string | null = null;
  if (cookieNextRaw) {
    try {
      decodedCookieNext = decodeURIComponent(cookieNextRaw);
    } catch {
      decodedCookieNext = cookieNextRaw;
    }
  }
  const next = sanitizeNextPath(searchParams.get("next") || decodedCookieNext);
  const redirectOrigin = resolveRedirectOrigin(request);

  if (!code) {
    return NextResponse.redirect(`${redirectOrigin}/?auth_error=missing_code`);
  }

  // Create the redirect response upfront so Supabase writes auth cookies directly onto it
  const response = NextResponse.redirect(`${redirectOrigin}${next}`);
  response.cookies.set("auth_next_path", "", { path: "/", maxAge: 0 });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    console.error("[auth/callback] exchangeCodeForSession failed:", error);
    return NextResponse.redirect(`${redirectOrigin}/?auth_error=oauth_failed`);
  }

  const user = data.user;
  const email = user.email ?? "";
  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  const identityData = user.identities?.[0]?.identity_data as
    | Record<string, unknown>
    | undefined;

  const fullName = extractFullName(metadata, identityData);
  const avatarUrl = extractAvatarUrl(metadata, identityData);
  const role: UserRole = isAdminEmail(email) ? "ADMIN" : "VOTER";

  // Non-blocking / bounded DB profile sync so login redirect never stalls
  // Preserve TEACHER role if already assigned in DB
  try {
    await Promise.race([
      query<Profile>(
        `
          INSERT INTO profiles (id, email, full_name, avatar_url, role)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (id) DO UPDATE SET
            email = EXCLUDED.email,
            full_name = EXCLUDED.full_name,
            avatar_url = EXCLUDED.avatar_url,
            role = CASE
              WHEN EXCLUDED.role = 'ADMIN' THEN 'ADMIN'
              WHEN profiles.role = 'TEACHER' THEN 'TEACHER'
              ELSE 'VOTER'
            END
        `,
        [user.id, email, fullName, avatarUrl, role]
      ),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
  } catch (dbError) {
    console.error("[auth/callback] Failed to upsert profile:", dbError);
  }

  return response;
}
