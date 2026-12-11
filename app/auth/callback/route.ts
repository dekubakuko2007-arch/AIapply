import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function safeReason(value: string | null) {
  if (!value) return "";
  return value.replace(/[<>\r\n]/g, " ").slice(0, 160);
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = searchParams.get("next") || "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const providerError = searchParams.get("error_description") || searchParams.get("error");
  if (providerError) {
    const target = new URL("/auth", origin);
    target.searchParams.set("error", "oauth");
    target.searchParams.set("reason", safeReason(providerError) || "Provider sign-in was cancelled or rejected.");
    return NextResponse.redirect(target);
  }

  const code = searchParams.get("code");
  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(safeNext, origin));
      const target = new URL("/auth", origin);
      target.searchParams.set("error", "callback");
      target.searchParams.set("reason", safeReason(error.message) || "The authorization code could not be exchanged.");
      return NextResponse.redirect(target);
    } catch (error) {
      const target = new URL("/auth", origin);
      target.searchParams.set("error", "callback");
      target.searchParams.set("reason", safeReason(error instanceof Error ? error.message : "Session exchange failed."));
      return NextResponse.redirect(target);
    }
  }

  const target = new URL("/auth", origin);
  target.searchParams.set("error", "callback");
  target.searchParams.set("reason", "No authorization code was returned. Check the provider redirect configuration.");
  return NextResponse.redirect(target);
}
