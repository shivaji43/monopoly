"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { savePlayerId } from "@/lib/useRoom";

export default function LandingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createRoom = async () => {
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        code?: string;
        playerId?: string;
        error?: string;
      };
      if (!res.ok || !data.code || !data.playerId) {
        setError(data.error ?? "Could not create room");
        return;
      }
      savePlayerId(data.code, data.playerId);
      router.push(`/room/${data.code}`);
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  };

  const joinRoom = () => {
    const trimmed = code.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!trimmed) return;
    router.push(`/room/${trimmed}`);
  };

  return (
    <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="text-center">
          <h1 className="text-3xl font-black tracking-tight">🎩 Monopoly</h1>
          <p className="text-sm text-slate-400">Play privately with friends</p>
        </div>

        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void createRoom();
          }}
          maxLength={20}
          placeholder="Your name"
          className="w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-indigo-400"
        />

        <button
          onClick={() => void createRoom()}
          disabled={busy || !name.trim()}
          className="w-full rounded-xl bg-emerald-500 py-2.5 font-black text-white hover:bg-emerald-400 disabled:opacity-40"
        >
          {busy ? "Creating…" : "Create a room"}
        </button>

        {error && <p className="text-center text-xs text-rose-300">{error}</p>}

        <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-slate-500">
          <span className="h-px flex-1 bg-slate-700" />
          or join
          <span className="h-px flex-1 bg-slate-700" />
        </div>

        <div className="flex gap-2">
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") joinRoom();
            }}
            maxLength={12}
            placeholder="Room code e.g. 4u4hss"
            className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-400"
          />
          <button
            onClick={joinRoom}
            disabled={!code.trim()}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-400 disabled:opacity-40"
          >
            Join
          </button>
        </div>

        <Link
          href="/play"
          className="text-center text-xs text-slate-400 underline hover:text-slate-200"
        >
          Play locally with bots (pass and play)
        </Link>
      </div>
    </div>
  );
}
