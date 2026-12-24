"use client";

/**
 * The worked receipt's button: hands the exact sample job (the portrait and
 * its 50 KB target) to the real tool on the page, which owns the results.
 */
export function SampleRunButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="receipt-sample-cta"
      onClick={() => window.dispatchEvent(new CustomEvent("iis:sample-run"))}
    >
      {label}
    </button>
  );
}
