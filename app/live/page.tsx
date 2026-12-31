"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Send,
  Clock,
  MessageSquare,
  AlertCircle,
  Play,
  ArrowRight,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import YouTubeIcon from "@/components/YouTubeIcon";
import { SCHEDULE } from "@/lib/placeholders";
import { Reveal } from "@/components/MotionPrimitives";
import { getSupabaseBrowser } from "@/lib/supabase";

interface ChatMsg {
  id?: string;
  name: string;
  text: string;
  at: string;
}

function messageKey(m: ChatMsg): string {
  return m.id || `${m.name}|${m.text}|${m.at}`;
}

function mergeChatMessages(existing: ChatMsg[], incoming: ChatMsg[]): ChatMsg[] {
  const seen = new Set<string>();
  const out: ChatMsg[] = [];
  for (const m of [...existing, ...incoming]) {
    if (!m || !m.name || !m.text) continue;
    const key = messageKey(m);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  out.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  return out.slice(-50);
}

interface LiveState {
  live: boolean;
  videoId: string | null;
  title: string | null;
  url: string;
  handle: string;
}

export default function LivePage() {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [msgText, setMsgText] = useState("");
  const [checkingLive, setCheckingLive] = useState(true);
  const [liveState, setLiveState] = useState<LiveState>({
    live: false,
    videoId: null,
    title: null,
    url: "https://www.youtube.com/@hhthepriest",
    handle: "@hhthepriest",
  });
  const supabase = useMemo(() => getSupabaseBrowser(), []);
  const logRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);

  const fetchChat = useCallback(async () => {
    try {
      const r = await fetch("/api/chat", { cache: "no-store" });
      if (!r.ok) return;
      const d = await r.json();
      if (Array.isArray(d?.messages)) {
        setMsgs((prev) => mergeChatMessages(prev, d.messages as ChatMsg[]));
      }
    } catch {
      // Keep existing chat state quietly
    }
  }, []);

  const checkLive = useCallback(async () => {
    setCheckingLive(true);
    try {
      const res = await fetch("/api/live", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setLiveState({
          live: Boolean(data.live),
          videoId: data.videoId ?? null,
          title: data.title ?? null,
          url: data.url || "https://www.youtube.com/@hhthepriest",
          handle: data.handle || "@hhthepriest",
        });
      }
    } catch {
      // Keep previous live state silently
    } finally {
      setCheckingLive(false);
    }
  }, []);

  useEffect(() => {
    void checkLive();
    void fetchChat();

    const liveInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") void checkLive();
    }, 60_000);

    // Visibility-aware polling fallback so chat stays live even without Realtime replication enabled
    const chatInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") void fetchChat();
    }, 8_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkLive();
        void fetchChat();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Instant Supabase Realtime listener when enabled for public.chat_messages
    const channel = supabase
      ? supabase
          .channel("g5pot-studio-chat")
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "chat_messages" },
            (payload) => {
              const row = payload.new as {
                id?: string;
                name?: string;
                text?: string;
                created_at?: string;
              };
              if (!row?.name || !row?.text) return;
              const next: ChatMsg = {
                id: row.id,
                name: row.name,
                text: row.text,
                at: row.created_at || new Date().toISOString(),
              };
              setMsgs((prev) => mergeChatMessages(prev, [next]));
            },
          )
          .subscribe()
      : null;

    return () => {
      window.clearInterval(liveInterval);
      window.clearInterval(chatInterval);
      document.removeEventListener("visibilitychange", onVisibility);
      if (supabase && channel) void supabase.removeChannel(channel);
    };
  }, [supabase, checkLive, fetchChat]);

  useEffect(() => {
    if (logRef.current && stickToBottomRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [msgs]);

  function handleChatScroll() {
    const el = logRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 72;
  }

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const nameVal = String(fd.get("name") ?? "");
    const textVal = String(fd.get("text") ?? "");
    setSending(true);
    setError("");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: nameVal, text: textVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Message rejected.");
        return;
      }
      stickToBottomRef.current = true;
      setMsgs((prev) => mergeChatMessages(prev, [data.message as ChatMsg]));
      setMsgText("");
      const textInput = form.elements.namedItem("text") as HTMLInputElement | null;
      if (textInput) textInput.value = "";
    } catch {
      setError("Network error — could not send message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <header className="page-header">
        <p className="eyebrow">05 · Live Broadcast</p>
        <h1>Live</h1>
        <p className="page-lead">
          Auto-detects YouTube livestreams from{" "}
          <a
            href={liveState.url}
            target="_blank"
            rel="noreferrer"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", textDecoration: "underline", textUnderlineOffset: "3px" }}
          >
            <YouTubeIcon size={16} />
            {liveState.handle}
          </a>{" "}
          with listener chat beside the stream.
        </p>
      </header>

      {/* Auto-Embedded YouTube Live Player OR Sleek Standby Console */}
      <Reveal>
        {liveState.live && liveState.videoId ? (
          <section className="glass live-onair-shell" aria-label="Live YouTube broadcast">
            <div className="live-onair-bar">
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                <span className="status-inline status-live" style={{ fontSize: "0.8rem" }}>
                  <i className="status-live-dot" aria-hidden="true" />
                  On Air · Live Now
                </span>
                <h2 style={{ fontSize: "clamp(1.2rem, 2.2vw, 1.65rem)", color: "var(--white)" }}>
                  {liveState.title || "G5POT LIVE Broadcast"}
                </h2>
              </div>

              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                <a
                  href={liveState.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-glass btn-sm"
                >
                  YouTube <ExternalLink size={13} />
                </a>
                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={checkLive}
                  disabled={checkingLive}
                  aria-label="Refresh live status"
                >
                  <RefreshCw size={13} className={checkingLive ? "spin-icon" : undefined} />
                </button>
              </div>
            </div>

            <div className="live-embed-wrap">
              <iframe
                src={`https://www.youtube.com/embed/${liveState.videoId}?autoplay=1&rel=0&modestbranding=1`}
                title={liveState.title || "G5POT LIVE Stream"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </section>
        ) : (
          <section className="console-hero glass" aria-label="Broadcast deck">
            <img
              src="/images/studio-atmosphere.jpg"
              alt="G5POT broadcasting console"
              className="console-hero-img"
              referrerPolicy="no-referrer"
            />
            <div className="console-hero-scrim" aria-hidden="true" />
            <div className="console-hero-content">
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "1rem",
                }}
              >
                <span
                  className="status-inline status-standby"
                  style={{ fontSize: "0.82rem" }}
                >
                  <i className="status-standby-ring" aria-hidden="true" />
                  Offline · Waiting For Next Live Stream
                </span>

                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={checkLive}
                  disabled={checkingLive}
                >
                  <RefreshCw size={12} className={checkingLive ? "spin-icon" : undefined} />
                  {checkingLive ? "Checking..." : "Check Status"}
                </button>
              </div>

              <h2 style={{ fontSize: "clamp(1.9rem, 4.2vw, 3.1rem)", color: "var(--white)" }}>
                Not Live Right Now
              </h2>

              <p style={{ color: "#cbc8c0", maxWidth: "56ch", fontSize: "0.95rem" }}>
                As soon as {liveState.handle} goes live on YouTube, this deck automatically switches to the live video stream. Meanwhile, catch recent broadcasts or drop a note in chat below.
              </p>

              <div className="console-waveform" aria-hidden="true">
                {Array.from({ length: 48 }).map((_, i) => {
                  const isAccent = i % 7 === 3 || (i >= 18 && i <= 26 && i % 2 === 0);
                  return (
                    <span
                      key={i}
                      className={isAccent ? "console-wave-accent" : undefined}
                      style={{ animationDelay: `${(i % 16) * 110}ms` }}
                    />
                  );
                })}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "1rem" }}>
                <Link href="/episodes" className="btn btn-primary">
                  <Play size={14} fill="currentColor" />
                  Watch Latest Broadcasts
                </Link>
                <a
                  href={liveState.url}
                  target="_blank"
                  rel="noreferrer"
                  className="hero-yt-link"
                >
                  <YouTubeIcon size={19} />
                  <span>{liveState.handle}</span>
                  <ArrowRight size={13} />
                </a>
              </div>
            </div>
          </section>
        )}
      </Reveal>

      {/* Schedule + Studio Chat */}
      <div className="live-grid">
        <Reveal delay={0.06}>
          <section aria-label="Broadcast schedule">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.55rem",
                marginBottom: "1rem",
              }}
            >
              <Clock size={16} color="#929292" />
              <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Schedule</h2>
            </div>

            <div className="guide-panel glass">
              <div className="guide-header">
                <span>Day</span>
                <span>Programme</span>
                <span style={{ textAlign: "right" }}>Format</span>
              </div>
              {SCHEDULE.map((s) => (
                <div key={s.day} className="guide-row">
                  <span className="guide-day">{s.day}</span>
                  <span className="guide-show">{s.show}</span>
                  <span className="guide-status">YouTube Live</span>
                </div>
              ))}
            </div>
          </section>
        </Reveal>

        <Reveal delay={0.12}>
          <section aria-label="Studio chat">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.55rem",
                marginBottom: "1rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                <MessageSquare size={16} color="#929292" />
                <h2 style={{ fontSize: "1.9rem", color: "var(--white)" }}>Studio Chat</h2>
              </div>
              <span className="eyebrow">Live Feed</span>
            </div>

            <div className="chat-panel glass">
              <div className="chat-log" ref={logRef} onScroll={handleChatScroll} aria-live="polite">
                {msgs.length === 0 ? (
                  <div
                    style={{
                      margin: "auto",
                      textAlign: "center",
                      color: "var(--grey)",
                      fontSize: "0.86rem",
                    }}
                  >
                    No messages yet. Start the conversation below.
                  </div>
                ) : (
                  msgs.map((m, i) => (
                    <div key={messageKey(m) || i} className="chat-msg">
                      <div className="chat-msg-head">
                        <strong>{m.name}</strong>
                        <time>
                          {new Date(m.at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </time>
                      </div>
                      <p style={{ color: "var(--off)", overflowWrap: "anywhere" }}>{m.text}</p>
                    </div>
                  ))
                )}
              </div>

              {error && (
                <div
                  className="notice notice-error"
                  role="alert"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    padding: "0.7rem 0.9rem",
                    fontSize: "0.82rem",
                  }}
                >
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={send}>
                <div className="field">
                  <label htmlFor="chat-name">Display Name</label>
                  <input
                    id="chat-name"
                    name="name"
                    required
                    maxLength={40}
                    placeholder="Your handle"
                  />
                </div>
                <div className="field">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <label htmlFor="chat-text">Message</label>
                    <span className="mono" style={{ fontSize: "0.66rem", color: "var(--grey)" }}>
                      {msgText.length}/280
                    </span>
                  </div>
                  <input
                    id="chat-text"
                    name="text"
                    required
                    maxLength={280}
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder="Say something to the studio..."
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                  disabled={sending}
                >
                  <Send size={14} />
                  {sending ? "Sending..." : "Send Message"}
                </button>
              </form>

              <p className="mono" style={{ fontSize: "0.66rem", color: "var(--grey)" }}>
                Keep it respectful · links are not allowed in chat.
              </p>
            </div>
          </section>
        </Reveal>
      </div>
    </>
  );
}
