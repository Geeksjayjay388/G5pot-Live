import { NextResponse, type NextRequest } from "next/server";
import { createAuthClient } from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  const auth = createAuthClient();
  if (auth) await auth.auth.signOut();
  return NextResponse.redirect(new URL("/admin/login", request.url), {
    status: 303,
  });
}
