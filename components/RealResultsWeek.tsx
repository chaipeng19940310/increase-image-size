"use client";
import { useEffect, useState } from "react";

/**
 * "Real results, last 7 days" beside the Pro cards on /pricing: the site's own
 * backend counts the last 7 days of successful result events and answers
 * {count}. The figure is rendered honestly — including 0 — and hidden entirely
 * when the fetch fails, so the page never guesses or pads a number.
 */
export default function RealResultsWeek() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/stats/results-week")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { count?: unknown }) => {
        if (alive && typeof data.count === "number" && Number.isFinite(data.count)) setCount(data.count);
      })
      .catch(() => {
        if (alive) setCount(null);
      });
    return () => {
      alive = false;
    };
  }, []);
  if (count === null) return null;
  return (
    <p className="tier__real-results">
      Real results, last 7 days: <strong>{count}</strong>
    </p>
  );
}
