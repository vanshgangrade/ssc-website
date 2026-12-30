"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** One film each, or every film they'd come for. */
export default function VoteRule({ pollId, initialMulti, locked }: { pollId: string; initialMulti: boolean; locked: boolean }) {
  const router = useRouter();
  const [multi, setMulti] = useState(initialMulti);
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function change(next: boolean) {
    if (next === multi) return;
    setError(null);
    start(async () => {
      try {
        const res = await fetch(`/api/admin/polls/${pollId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ multi: next }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error);
        setMulti(data.poll.multi);
        router.refresh();
      } catch (e) {
        setError((e instanceof Error && e.message) || "Could not change the voting rule. Try again.");
      }
    });
  }

  return (
    <fieldset className="vote-rule" disabled={busy || locked}>
      <legend>What people can pick</legend>
      <label>
        <input type="radio" name="vote-rule" checked={!multi} onChange={() => change(false)} /> One film each
      </label>
      <label>
        <input type="radio" name="vote-rule" checked={multi} onChange={() => change(true)} /> Every film they’d come for
      </label>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
