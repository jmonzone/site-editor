"use client";

import { useEffect, useState } from "react";

const ZONE = "America/New_York";

/** How far New York's clock is from UTC at `ms`, in ms (negative: behind). */
function zoneOffset(ms: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - ms;
}

/** When "2027-01-15 12:00" (or just the date, at midnight) is in New York, in ms; null if the text isn't one. */
export function dropTime(text: string): number | null {
  const match = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?\s*$/.exec(text);
  if (!match) return null;
  const [year, month, day, hour = "0", minute = "0"] = match.slice(1);
  const clock = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
  if (Number.isNaN(clock)) return null;
  // The clock time less New York's offset then; worked out twice, for a time near a change of the clocks.
  return clock - zoneOffset(clock - zoneOffset(clock));
}

/** "Fri, Jan 15 · 12:00 PM ET", put together from parts so the server and every browser write it the same. */
export function dropDate(ms: number): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(new Date(ms));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("weekday")}, ${get("month")} ${get("day")} · ${get("hour")}:${get("minute")} ${get("dayPeriod").toUpperCase()} ET`;
}

/** What's left of `ms` in days, hours, minutes and seconds. */
export function timeLeft(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
}

const UNITS = [
  ["days", "Days"],
  ["hours", "Hrs"],
  ["minutes", "Min"],
  ["seconds", "Sec"],
] as const;

/**
 * When the next drop opens, and a countdown to it ticking each second, which a button pauses (WCAG 2.2.2). The
 * numbers fill in once the page is in the browser (dashes until then), and they're left out for screen readers,
 * which get the date. Once the time has come it says so.
 */
export default function Countdown({ at }: { at: string }) {
  const time = dropTime(at);
  const [now, setNow] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setNow(Date.now());
    if (paused) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [paused]);

  if (time === null) return null;
  const left = now === null ? null : timeLeft(time - now);
  const over = now !== null && time <= now;
  return (
    <div className="t-countdown">
      <p className="t-countdown-date">
        <span className="t-countdown-label">Next drop</span> {/* Written out from the setting, so it's set in the panel rather than typed over here. */}
        <time dateTime={new Date(time).toISOString()}>{dropDate(time)}</time>
      </p>
      {over ? (
        <p className="t-countdown-now">Opening now</p>
      ) : (
        <>
          <p className="t-countdown-clock" aria-hidden="true">
            {UNITS.map(([unit, name]) => (
              <span key={unit} className="t-countdown-unit">
                <span className="t-countdown-number">{left ? String(left[unit]).padStart(2, "0") : "--"}</span>
                <span className="t-countdown-name">{name}</span>
              </span>
            ))}
          </p>
          <button type="button" className="t-countdown-pause" aria-pressed={paused} onClick={() => setPaused((was) => !was)}>
            {paused ? "Resume countdown" : "Pause countdown"}
          </button>
        </>
      )}
    </div>
  );
}
