import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    if (request.nextUrl.pathname === "/auth" || request.nextUrl.pathname.startsWith("/auth/callback")) return NextResponse.next();
    return NextResponse.redirect(new URL("/auth?setup=required", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      }
    }
  });
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const path = request.nextUrl.pathname;
  const isAuthRoute = path === "/auth" || path.startsWith("/auth/callback");
  if (!claims && !isAuthRoute) {
    const destination = request.nextUrl.clone();
    destination.pathname = "/auth";
    destination.searchParams.set("next", path);
    return NextResponse.redirect(destination);
  }
  if (claims && path === "/auth" && request.nextUrl.searchParams.get("mode") !== "update-password") return NextResponse.redirect(new URL("/", request.url));
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"]
};
