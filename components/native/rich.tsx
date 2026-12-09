import type { ReactNode } from "react";

/** Render the approved copy's [label](href) inline links as real anchors. */
export function rich(text: string, keyBase: string): ReactNode {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!m) return <span key={`${keyBase}-${i}`}>{part}</span>;
    return (
      <a key={`${keyBase}-${i}`} href={m[2]}>
        {m[1]}
      </a>
    );
  });
}
