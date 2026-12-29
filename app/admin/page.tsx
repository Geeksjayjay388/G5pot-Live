import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/admin-auth";
import { getSupabaseServer } from "@/lib/supabase";
import {
  deleteChatMessage, deleteEpisode, deleteEvent, deleteMessage,
  deleteProduct, deleteRsvp, promoteAdmin, saveEpisode, saveEvent, saveProduct,
} from "./actions";

export const dynamic = "force-dynamic";

type Row = Record<string, unknown>;
const s = (v: unknown) => (v == null ? "" : String(v));
const when = (v: unknown) =>
  v ? new Date(s(v)).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" }) : "—";
const dateInput = (v: unknown) => (v ? new Date(s(v)).toISOString().slice(0, 16) : "");

export default async function AdminPage() {
  const admin = await getAdminUser();
  if (!admin) redirect("/admin/login");

  const db = getSupabaseServer();
  if (!db) {
    return (
      <div className="admin-card">
        <h1 className="admin-title">Almost there</h1>
        <p>
          You are signed in as an admin, but{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code> is not set, so the dashboard
          cannot read or write data. Add it server-side (never{" "}
          <code>NEXT_PUBLIC_</code>) and redeploy.
        </p>
      </div>
    );
  }

  const tables = ["episodes", "events", "products", "messages", "rsvps", "chat_messages"] as const;
  const counts: Record<string, number> = {};
  await Promise.all(tables.map(async (t) => {
    const { count } = await db.from(t).select("*", { count: "exact", head: true });
    counts[t] = count ?? 0;
  }));

  const [episodes, events, products, messages, rsvps, chat] = await Promise.all([
    db.from("episodes").select("*").order("published_at", { ascending: false, nullsFirst: false }).limit(50),
    db.from("events").select("*").order("starts_at", { ascending: true, nullsFirst: false }).limit(50),
    db.from("products").select("*").order("created_at", { ascending: true }).limit(50),
    db.from("messages").select("*").order("created_at", { ascending: false }).limit(50),
    db.from("rsvps").select("*").order("created_at", { ascending: false }).limit(50),
    db.from("chat_messages").select("*").order("created_at", { ascending: false }).limit(50),
  ]);
  const rows = (r: { data: unknown }) => (Array.isArray(r.data) ? (r.data as Row[]) : []);
  const loadError = [episodes, events, products, messages, rsvps, chat]
    .find((r) => r.error)?.error?.message;

  return (
    <>
      <h1 className="admin-title">Dashboard</h1>
      {loadError && (
        <p className="admin-error" role="alert">
          Some data failed to load ({loadError}). Has supabase/schema.sql been run?
        </p>
      )}

      <section className="admin-stats" aria-label="Overview">
        {tables.map((t) => (
          <div key={t} className="admin-stat">
            <strong>{counts[t]}</strong>
            <span>{t.replace("_", " ")}</span>
          </div>
        ))}
      </section>

      <section className="admin-section">
        <h2>Episodes</h2>
        <form action={saveEpisode} className="admin-form">
          <input name="id" required placeholder="YouTube video id" aria-label="YouTube video id" />
          <input name="title" required placeholder="Title" aria-label="Title" />
          <input name="published_at" type="datetime-local" aria-label="Published at" />
          <button className="admin-btn" type="submit">Add / update episode</button>
        </form>
        {rows(episodes).map((r) => (
          <div key={s(r.id)} className="admin-row">
            <div><strong>{s(r.title)}</strong><span className="admin-muted"> · {s(r.id)} · {when(r.published_at)}</span></div>
            <form action={deleteEpisode}><input type="hidden" name="id" value={s(r.id)} />
              <button className="admin-btn admin-btn-ghost" type="submit">Delete</button></form>
          </div>
        ))}
        {rows(episodes).length === 0 && <p className="admin-muted">No episodes in Supabase yet — site falls back to the YouTube import.</p>}
      </section>

      <section className="admin-section">
        <h2>Events</h2>
        <form action={saveEvent} className="admin-form">
          <input name="title" required placeholder="Title" aria-label="Title" />
          <input name="starts_at" type="datetime-local" aria-label="Starts at" />
          <input name="venue" placeholder="Venue" aria-label="Venue" />
          <select name="status" aria-label="Status"><option value="upcoming">Upcoming</option><option value="past">Past</option></select>
          <button className="admin-btn" type="submit">Add event</button>
        </form>
        {rows(events).map((r) => (
          <details key={s(r.id)} className="admin-row-wrap">
            <summary><strong>{s(r.title)}</strong><span className="admin-muted"> · {when(r.starts_at)} · {s(r.venue) || "TBA"} · {s(r.status)}</span></summary>
            <form action={saveEvent} className="admin-form">
              <input type="hidden" name="id" value={s(r.id)} />
              <input name="title" required defaultValue={s(r.title)} aria-label="Title" />
              <input name="starts_at" type="datetime-local" defaultValue={dateInput(r.starts_at)} aria-label="Starts at" />
              <input name="venue" defaultValue={s(r.venue)} aria-label="Venue" />
              <select name="status" defaultValue={s(r.status)} aria-label="Status"><option value="upcoming">Upcoming</option><option value="past">Past</option></select>
              <button className="admin-btn" type="submit">Save</button>
            </form>
            <form action={deleteEvent}><input type="hidden" name="id" value={s(r.id)} />
              <button className="admin-btn admin-btn-ghost" type="submit">Delete event</button></form>
          </details>
        ))}
        {rows(events).length === 0 && <p className="admin-muted">No events yet — site shows marked placeholders.</p>}
      </section>

      <section className="admin-section">
        <h2>Products</h2>
        <form action={saveProduct} className="admin-form">
          <input name="name" required placeholder="Name" aria-label="Name" />
          <input name="price_kes" required type="number" min="0" step="1" placeholder="Price KES" aria-label="Price KES" />
          <input name="sizes" placeholder="Sizes, comma separated" aria-label="Sizes" />
          <label className="admin-check"><input name="active" type="checkbox" defaultChecked /> Active</label>
          <button className="admin-btn" type="submit">Add product</button>
        </form>
        {rows(products).map((r) => (
          <details key={s(r.id)} className="admin-row-wrap">
            <summary><strong>{s(r.name)}</strong><span className="admin-muted"> · KES {s(r.price_kes)} · {Array.isArray(r.sizes) ? r.sizes.join(", ") : ""} · {r.active ? "active" : "hidden"}</span></summary>
            <form action={saveProduct} className="admin-form">
              <input type="hidden" name="id" value={s(r.id)} />
              <input name="name" required defaultValue={s(r.name)} aria-label="Name" />
              <input name="price_kes" required type="number" min="0" step="1" defaultValue={s(r.price_kes)} aria-label="Price KES" />
              <input name="sizes" defaultValue={Array.isArray(r.sizes) ? r.sizes.join(", ") : ""} aria-label="Sizes" />
              <label className="admin-check"><input name="active" type="checkbox" defaultChecked={Boolean(r.active)} /> Active</label>
              <button className="admin-btn" type="submit">Save</button>
            </form>
            <form action={deleteProduct}><input type="hidden" name="id" value={s(r.id)} />
              <button className="admin-btn admin-btn-ghost" type="submit">Delete product</button></form>
          </details>
        ))}
        {rows(products).length === 0 && <p className="admin-muted">No products yet — shop shows marked placeholders.</p>}
      </section>

      <section className="admin-section">
        <h2>Inbox — bookings &amp; sponsorship</h2>
        {rows(messages).map((r) => (
          <div key={s(r.id)} className="admin-row">
            <div>
              <strong>{s(r.type)}</strong> · {s(r.name)} · <a href={`mailto:${s(r.email)}`}>{s(r.email)}</a>
              <span className="admin-muted"> · {when(r.created_at)}</span>
              <p>{s(r.message)}</p>
            </div>
            <form action={deleteMessage}><input type="hidden" name="id" value={s(r.id)} />
              <button className="admin-btn admin-btn-ghost" type="submit">Delete</button></form>
          </div>
        ))}
        {rows(messages).length === 0 && <p className="admin-muted">Inbox empty.</p>}
      </section>

      <section className="admin-section">
        <h2>RSVPs</h2>
        {rows(rsvps).map((r) => (
          <div key={s(r.id)} className="admin-row">
            <div><strong>{s(r.name)}</strong> · <a href={`mailto:${s(r.email)}`}>{s(r.email)}</a>
              <span className="admin-muted"> · event {s(r.event_id)} · {when(r.created_at)}</span></div>
            <form action={deleteRsvp}><input type="hidden" name="id" value={s(r.id)} />
              <button className="admin-btn admin-btn-ghost" type="submit">Delete</button></form>
          </div>
        ))}
        {rows(rsvps).length === 0 && <p className="admin-muted">No RSVPs yet.</p>}
      </section>

      <section className="admin-section">
        <h2>Chat moderation</h2>
        {rows(chat).map((r) => (
          <div key={s(r.id)} className="admin-row">
            <div><strong>{s(r.name)}</strong><span className="admin-muted"> · {when(r.created_at)}</span><p>{s(r.text)}</p></div>
            <form action={deleteChatMessage}><input type="hidden" name="id" value={s(r.id)} />
              <button className="admin-btn admin-btn-ghost" type="submit">Remove</button></form>
          </div>
        ))}
        {rows(chat).length === 0 && <p className="admin-muted">No chat messages.</p>}
      </section>

      <section className="admin-section">
        <h2>Admins</h2>
        <p className="admin-muted">
          Allowlisted emails sign in via <code>ADMIN_EMAILS</code>. Or promote a
          user who has signed in once to <code>profiles.role = &apos;admin&apos;</code>:
        </p>
        <form action={promoteAdmin} className="admin-form">
          <input name="email" type="email" required placeholder="teammate@example.com" aria-label="Email to promote" />
          <button className="admin-btn" type="submit">Promote to admin</button>
        </form>
      </section>
    </>
  );
}
