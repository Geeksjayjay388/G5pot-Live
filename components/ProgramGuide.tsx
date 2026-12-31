"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";
import type { ProgramSlot } from "@/lib/types";

interface ProgramGuideProps {
  initialItems: ProgramSlot[];
  /** Optional externally-controlled live state (e.g. from /live page) */
  liveOverride?: { live: boolean; videoId?: string | null; title?: string | null };
  /** Hide the watch CTA links to /live when already on the /live page itself */
  onLivePage?: boolean;
}

function getTodayNairobiWeekday(): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      timeZone: "Africa/Nairobi",
    }).format(new Date());
  } catch {
    return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
      new Date().getDay()
    ];
  }
}

function isExternalUrl(url: string): boolean {
  return url.startsWith("https://") || url.startsWith("http://");
}

export default function ProgramGuide({
  initialItems,
  liveOverride,
  onLivePage = false,
}: ProgramGuideProps) {
  const [items, setItems] = useState<ProgramSlot[]>(initialItems);
  const [liveState, setLiveState] = useState<{
    live: boolean;
    videoId: string | null;
    title: string | null;
  }>({
    live: Boolean(liveOverride?.live),
    videoId: liveOverride?.videoId ?? null,
    title: liveOverride?.title ?? null,
  });
  const [today, setToday] = useState("");

  useEffect(() => {
    setToday(getTodayNairobiWeekday());
  }, []);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  useEffect(() => {
    if (liveOverride) {
      setLiveState({
        live: Boolean(liveOverride.live),
        videoId: liveOverride.videoId ?? null,
        title: liveOverride.title ?? null,
      });
    }
  }, [liveOverride]);

  useEffect(() => {
    let active = true;

    async function refreshGuideAndLive() {
      try {
        const requests: Promise<Response>[] = [fetch("/api/program-guide", { cache: "no-store" })];
        if (!liveOverride) {
          requests.push(fetch("/api/live", { cache: "no-store" }));
        }
        const [guideRes, liveRes] = await Promise.all(requests);
        if (!active) return;

        if (guideRes?.ok) {
          const gData = await guideRes.json();
          if (Array.isArray(gData?.items) && gData.items.length > 0) {
            setItems(gData.items as ProgramSlot[]);
          }
        }
        if (liveRes?.ok) {
          const lData = await liveRes.json();
          setLiveState({
            live: Boolean(lData?.live),
            videoId: lData?.videoId ?? null,
            title: lData?.title ?? null,
          });
        }
      } catch {
        // Keep current guide & status cleanly
      }
    }

    void refreshGuideAndLive();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setToday(getTodayNairobiWeekday());
        void refreshGuideAndLive();
      }
    }, 60_000);

    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [liveOverride]);

  const liveMatchesAnyRow =
    liveState.live &&
    today !== "" &&
    items.some(
      (s) => s.format === "live" && s.day.toLowerCase() === today.toLowerCase(),
    );

  return (
    <div className="guide-panel glass" role="table" aria-label="Programme guide">
      <div className="guide-header" role="row">
        <span role="columnheader">Day</span>
        <span role="columnheader">Programme</span>
        <span role="columnheader" style={{ textAlign: "right" }}>Format</span>
      </div>

      {/* If live right now on a day not in the weekly lineup, show a glowing top alert row */}
      {liveState.live && !liveMatchesAnyRow && (
        <div role="row" className="guide-row guide-row-live-now">
          <span role="cell" className="guide-day guide-day-live">
            {today || "Today"} · Special
          </span>
          <span role="cell" className="guide-show">
            {liveState.title || "Live Broadcast"}
          </span>
          <span role="cell" className="guide-status">
            {onLivePage ? (
              <span className="guide-live-pill" aria-live="polite">
                <i className="guide-live-dot" aria-hidden="true" />
                <span>Live Now</span>
              </span>
            ) : (
              <Link
                href="/live"
                className="guide-live-pill"
                aria-label="Watch live broadcast now"
              >
                <i className="guide-live-dot" aria-hidden="true" />
                <span>Live Now</span>
              </Link>
            )}
          </span>
        </div>
      )}

      {items.map((slot) => {
        const isTodayLive =
          liveState.live &&
          slot.format === "live" &&
          today !== "" &&
          slot.day.toLowerCase() === today.toLowerCase();

        const isPreRecorded = slot.format === "recorded";
        const targetHref = slot.linkUrl || "/episodes";
        const external = isExternalUrl(targetHref);

        return (
          <div
            key={slot.id}
            role="row"
            className={`guide-row ${isTodayLive ? "guide-row-live-now" : ""}`}
          >
            <span role="cell" className={`guide-day ${isTodayLive ? "guide-day-live" : ""}`}>
              <span>{slot.day}</span>
              {slot.time && slot.time !== "Weekly Broadcast" && (
                <small className="guide-time-sub">{slot.time}</small>
              )}
            </span>

            <span role="cell" className="guide-show">
              {slot.show}
            </span>

            <span role="cell" className="guide-status">
              {isTodayLive ? (
                onLivePage ? (
                  <span className="guide-live-pill" aria-live="polite">
                    <i className="guide-live-dot" aria-hidden="true" />
                    <span>Live Now</span>
                  </span>
                ) : (
                  <Link
                    href="/live"
                    className="guide-live-pill"
                    aria-label={`Watch ${slot.show} live now`}
                  >
                    <i className="guide-live-dot" aria-hidden="true" />
                    <span>Live Now</span>
                  </Link>
                )
              ) : isPreRecorded ? (
                external ? (
                  <a
                    href={targetHref}
                    target="_blank"
                    rel="noreferrer"
                    className="guide-watch-btn"
                  >
                    <Play size={11} fill="currentColor" aria-hidden="true" />
                    <span>Watch</span>
                    <ArrowUpRight size={11} aria-hidden="true" />
                  </a>
                ) : (
                  <Link href={targetHref} className="guide-watch-btn">
                    <Play size={11} fill="currentColor" aria-hidden="true" />
                    <span>Watch</span>
                  </Link>
                )
              ) : (
                <span className="guide-format-idle">
                  <span>YouTube Live</span>
                  {slot.linkUrl && (
                    external ? (
                      <a
                        href={slot.linkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="guide-replay-link"
                      >
                        Replay <ArrowUpRight size={10} />
                      </a>
                    ) : (
                      <Link href={slot.linkUrl} className="guide-replay-link">
                        Replay
                      </Link>
                    )
                  )}
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
