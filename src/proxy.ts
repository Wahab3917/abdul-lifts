import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseEnv, supabasePublishableKey, supabaseUrl } from "@/lib/env";

// Paths anyone can open without logging in.
function isPublicPath(path: string) {
  // API routes check their own access (e.g. the cron secret).
  if (path === "/" || path === "/login" || path.startsWith("/api/")) return true;
  // Link previews and home-screen install must work without a login.
  return /^\/(opengraph-image|twitter-image|apple-icon|icon-[\w-]+\.png|manifest\.webmanifest)/.test(path);
}

/**
 * Refreshes the Supabase session cookie on every request and does quick,
 * optimistic redirects. Real access control is RLS plus the checks in
 * src/lib/auth.ts.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!hasSupabaseEnv) return response;

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Validates the JWT and refreshes it if needed. Don't run code between
  // creating the client and this call.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;

  const redirectTo = (target: string) => {
    const url = request.nextUrl.clone();
    url.pathname = target;
    url.search = "";
    const redirect = NextResponse.redirect(url);
    // Keep any refreshed session cookies.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  if (!signedIn && !isPublicPath(path)) return redirectTo("/login");
  if (signedIn && (path === "/" || path === "/login")) return redirectTo("/home");

  return response;
}

export const config = {
  matcher: [
    // Everything except static files, images, the home-screen icons and the app manifest.
    "/((?!_next/static|_next/image|favicon.ico|apple-icon|opengraph-image|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
