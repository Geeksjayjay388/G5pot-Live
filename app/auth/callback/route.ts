import { NextResponse, type NextRequest } from "next/server";
import { createAuthClient, getAdminUser } from "@/lib/admin-auth";

/**
 * Magic-link landing: exchanges the code (PKCE) or token_hash for a
 * session cookie, then verifies the email is actually an admin.
 * Non-admins are signed straight back out.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = searchParams.get("next")?.startsWith("/admin")
    ? searchParams.get("next")!
    : "/admin";

  const auth = createAuthClient();
  if (!auth) return NextResponse.redirect(`${origin}/admin/login?error=auth`);

  let ok = false;
  if (code) {
    const { error } = await auth.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type === "email") {
    const { error } = await auth.auth.verifyOtp({
      type: "email",
      token_hash: tokenHash,
    });
    ok = !error;
  }
  if (!ok) return NextResponse.redirect(`${origin}/admin/login?error=auth`);

  const admin = await getAdminUser();
  if (!admin) {
    await auth.auth.signOut();
    return NextResponse.redirect(`${origin}/admin/login?error=forbidden`);
  }
  return NextResponse.redirect(`${origin}${next}`);
}
