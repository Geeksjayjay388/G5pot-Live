import { NextRequest, NextResponse } from "next/server";
import { isUserAdmin, requireAuthenticatedCaller } from "@/lib/supabase-auth-server";
import { isEmailInPodList, readOrdersStore } from "@/lib/orders-store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedCaller(req);
  if (!auth.ok) return auth.res;

  const { user, authed } = auth.caller;
  const email = (user.email ?? "").trim().toLowerCase();

  const [store, isAdmin] = await Promise.all([
    readOrdersStore(),
    isUserAdmin(auth.caller),
  ]);

  let dbPodAllowed = false;

  try {
    const { data, error } = await authed
      .from("profiles")
      .select("allow_pay_on_delivery")
      .eq("id", user.id)
      .maybeSingle();
    if (!error && data && Boolean((data as { allow_pay_on_delivery?: boolean }).allow_pay_on_delivery)) {
      dbPodAllowed = true;
    }
  } catch {
    // Profile column not yet migrated; fall back cleanly to orders-store allowlist
  }

  const canPayOnDelivery = dbPodAllowed || isEmailInPodList(store, email);

  // Return strictly only the authenticated user's own orders
  const userOrders = store.orders
    .filter((o) => o.userId === user.id || (email && o.userEmail.toLowerCase() === email))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json(
    {
      userId: user.id,
      email,
      fullName:
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : typeof user.user_metadata?.name === "string"
            ? user.user_metadata.name
            : "",
      isAdmin,
      canPayOnDelivery,
      orders: userOrders,
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
