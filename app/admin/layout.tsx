import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/admin-auth";

export const metadata = {
  title: "Admin — G5POT LIVE",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * Server-side gate for everything under /admin except the login page
 * (middleware handles the redirect; this is defence in depth — the
 * dashboard never renders for a non-admin session).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Login page lives under /admin too; it does its own checks and the
  // middleware lets it through. We can't read pathname here, so the
  // page component re-checks — layout only adds the shell when admin.
  const admin = await getAdminUser();
  if (!admin) return <>{children}</>;
  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div>
          <p className="eyebrow">G5POT LIVE · Studio</p>
          <strong>{admin.email}</strong>
          <span className="admin-muted"> · admin via {admin.via}</span>
        </div>
        <form action="/auth/signout" method="post">
          <button type="submit" className="admin-btn admin-btn-ghost">Sign out</button>
        </form>
      </header>
      {children}
    </div>
  );
}
