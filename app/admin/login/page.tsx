import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/admin-auth";
import { isSupabaseConfigured, isSupabaseServerConfigured } from "@/lib/supabase";
import AdminLoginForm from "./AdminLoginForm";

export const metadata = {
  title: "Admin sign-in — G5POT LIVE",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const configured = isSupabaseConfigured();
  if (configured && (await getAdminUser())) redirect("/admin");

  return (
    <div className="admin-shell">
      <p className="eyebrow">G5POT LIVE · Studio only</p>
      <h1 className="admin-title">Admin</h1>
      <p className="admin-muted">
        Sign-in is by email link only — there is no public path in.
      </p>

      {searchParams.error === "forbidden" && (
        <p className="admin-error" role="alert">
          That email is signed in but is not an admin. Sign in with an
          allowlisted admin email.
        </p>
      )}
      {searchParams.error === "auth" && (
        <p className="admin-error" role="alert">
          That sign-in link was invalid or expired. Request a fresh one.
        </p>
      )}

      {configured ? (
        <AdminLoginForm />
      ) : (
        <div className="admin-card">
          <h2>Setup needed</h2>
          <p>Admin auth is not configured yet. To enable email sign-in:</p>
          <ol className="admin-steps">
            <li>Run <code>supabase/schema.sql</code> in the Supabase SQL editor.</li>
            <li>
              In Supabase: <strong>Authentication → Providers → Email</strong> —
              enable Email (magic link).
            </li>
            <li>
              <strong>Authentication → URL Configuration</strong> — add redirect
              URLs <code>http://localhost:3000/auth/callback</code> and{" "}
              <code>https://&lt;your-domain&gt;/auth/callback</code>.
            </li>
            <li>
              Set env vars: <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
              <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>,{" "}
              <code>SUPABASE_SERVICE_ROLE_KEY</code> (server only),{" "}
              <code>ADMIN_EMAILS</code> (comma-separated admin emails, server only),{" "}
              <code>NEXT_PUBLIC_SITE_URL</code>.
            </li>
            <li>Redeploy, then sign in here with an allowlisted email.</li>
          </ol>
          {!isSupabaseServerConfigured() && (
            <p className="admin-muted">
              Note: the service-role key is also missing — the dashboard needs
              it server-side for writes.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
