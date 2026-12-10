"use client";

import { useEffect, useState } from "react";

// "Real results, last 7 days" beside the Pro plans on /pricing: the count
// comes from the site's own backend (/api/_site/results/last7d), which reads
// the events store. Rendered exactly as returned — including 0 — and hidden
// when the fetch fails, never padded, cached or guessed.
export default function RecentResults() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/_site/results/last7d")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { count?: unknown }) => {
        if (!alive) return;
        setCount(typeof d.count === "number" && Number.isFinite(d.count) && d.count >= 0 ? d.count : null);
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
