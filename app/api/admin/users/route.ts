import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { ADMIN_USERNAME_DOMAIN, resolveAdminIdentity } from "@/lib/admin-identity";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth;

  const { data: profiles, error: profErr } = await supabase
    .from("profiles")
    .select("id, role, created_at")
    .eq("role", "admin")
    .order("created_at", { ascending: true });

  if (profErr) {
    return NextResponse.json({ error: "Failed to load admin profiles." }, { status: 500 });
  }

  const { data: usersPage, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });

  if (listErr) {
    return NextResponse.json({ error: "Failed to load auth directory." }, { status: 500 });
  }

  const userMap = new Map(usersPage.users.map((u) => [u.id, u]));
  const admins = (profiles ?? []).map((p) => {
    const account = userMap.get(p.id);
    const email = account?.email ?? "";
    const metaUsername =
      typeof account?.user_metadata?.username === "string"
        ? account.user_metadata.username
        : null;
    const isAlias = email.endsWith(`@${ADMIN_USERNAME_DOMAIN}`);
    return {
      id: p.id,
      email,
      username: metaUsername ?? (isAlias ? email.split("@")[0] : email),
      isAlias,
      createdAt: p.created_at,
      lastSignInAt: account?.last_sign_in_at ?? null,
      isSelf: p.id === user.id,
    };
  });

  return NextResponse.json({ admins });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const { supabase, user: actor } = auth;

  let body: { username?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const rawIdentifier = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  const identity = resolveAdminIdentity(rawIdentifier);
  if (!identity) {
    return NextResponse.json(
      {
        error:
          "Enter a valid username (3–32 letters, numbers, dots, dashes, underscores) or a valid email address.",
      },
      { status: 400 },
    );
  }

  if (password.length < 8 || password.length > 128) {
    return NextResponse.json(
      { error: "Password must be between 8 and 128 characters." },
      { status: 400 },
    );
  }

  const { data: created, error: createErr } = await supabase.auth.admin.createUser({
    email: identity.email,
    password,
    email_confirm: true,
    user_metadata: {
      username: identity.username,
      created_by: actor.id,
    },
  });

  if (createErr || !created.user) {
    return NextResponse.json(
      { error: createErr?.message || "Could not create admin account." },
      { status: 400 },
    );
  }

  const { error: profErr } = await supabase
    .from("profiles")
    .upsert({ id: created.user.id, role: "admin" }, { onConflict: "id" });

  if (profErr) {
    return NextResponse.json(
      { error: "User created, but failed to assign admin role." },
      { status: 500 },
    );
  }

  await supabase.from("audit_logs").insert({
    actor: actor.id,
    action: "admin_created",
    detail: { target_user_id: created.user.id, username: identity.username },
  });

  return NextResponse.json(
    {
      admin: {
        id: created.user.id,
        email: identity.email,
        username: identity.username,
        isAlias: identity.isUsernameAlias,
        createdAt: created.user.created_at,
        lastSignInAt: null,
        isSelf: false,
      },
    },
    { status: 201 },
  );
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const { supabase, user: actor } = auth;
  const { searchParams } = new URL(req.url);
  const targetId = searchParams.get("id")?.trim() ?? "";

  if (!/^[0-9a-f-]{36}$/i.test(targetId)) {
    return NextResponse.json({ error: "Invalid admin id." }, { status: 400 });
  }

  if (targetId === actor.id) {
    return NextResponse.json(
      { error: "You cannot delete the admin account you are currently signed in with." },
      { status: 400 },
    );
  }

  const { error: delErr } = await supabase.auth.admin.deleteUser(targetId);
  if (delErr) {
    return NextResponse.json(
      { error: delErr.message || "Could not remove admin account." },
      { status: 400 },
    );
  }

  await supabase.from("audit_logs").insert({
    actor: actor.id,
    action: "admin_deleted",
    detail: { target_user_id: targetId },
  });

  return NextResponse.json({ ok: true });
}
