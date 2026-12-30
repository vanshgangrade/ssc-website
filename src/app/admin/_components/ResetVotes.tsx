"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Clears test votes before a poll is announced. */
export default function ResetVotes({ pollId, pollTitle, count }: { pollId: string; pollTitle: string; count: number }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function reset() {
    if (!confirm(`Delete ${count === 1 ? "the 1 vote" : `all ${count} votes`} in “${pollTitle}”? This can’t be undone. The films stay, and everyone can vote again.`)) return;
    setError(null);
    start(async () => {
      try {
        const res = await fetch(`/api/admin/polls/${pollId}/votes`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expect: count }) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
        router.refresh();
      } catch (e) {
        setError((e instanceof Error && e.message) || "Could not reset the votes. Try again.");
      }
    });
  }

  return (
    <div style={{ marginTop: 16 }}>
      <button className="admin-btn admin-btn-danger" type="button" disabled={busy || count === 0} onClick={reset}>
        {busy ? "Resetting…" : "Reset votes"}
      </button>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
