"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import RoomGame from "@/components/RoomGame";
import RoomLobby from "@/components/RoomLobby";
import { readPlayerId, savePlayerId, useRoom } from "@/lib/useRoom";

export default function RoomClient({ code }: { code: string }) {
  const { snapshot, connected, error, notFound, send } = useRoom(code);
  const [playerId, setPlayerId] = useState<string | null>(() => readPlayerId(code));
  const [name, setName] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const join = useCallback(async () => {
    const trimmed = name.trim();
    if (!trimmed || joining) return;
    setJoining(true);
    setJoinError(null);
    try {
      const res = await fetch(`/api/rooms/${code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        playerId?: string;
        error?: string;
      };
      if (!res.ok || !data.playerId) {
        setJoinError(data.error ?? "Could not join");
        return;
      }
      savePlayerId(code, data.playerId);
      setPlayerId(data.playerId);
    } catch {
      setJoinError("Network error");
    } finally {
      setJoining(false);
    }
  }, [code, name, joining]);

  const sendAs = useCallback(
    (request: Parameters<typeof send>[1]) => {
      if (!playerId) return;
      void send(playerId, request);
    },
    [playerId, send],
  );

  if (!snapshot) {
    if (notFound) {
      return (
        <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center text-slate-100">
            <h1 className="text-lg font-black">Room not found</h1>
            <p className="mt-1 text-xs text-slate-400">
              The link may be wrong, or the room expired.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-lg bg-indigo-500 px-4 py-2 text-sm font-bold text-white"
            >
              Back to start
            </Link>
          </div>
        </div>
      );
    }
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 p-4 text-slate-300">
        {connected || error ? "Loading room…" : "Connecting…"}
      </div>
    );
  }

  const me = snapshot.players.find((p) => p.id === playerId);

  if (!playerId || !me) {
    const inProgress = snapshot.status !== "lobby";
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
          <h1 className="mb-1 text-center text-xl font-black">
            🎩 Join room{" "}
            <span className="font-mono text-indigo-300">{snapshot.code}</span>
          </h1>
          <p className="mb-4 text-center text-xs text-slate-400">
            {inProgress
              ? "This game is already in progress. Ask the host for a new room."
              : "Enter your name to join the table."}
          </p>
          {!inProgress && (
            <>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void join();
                }}
                maxLength={20}
                placeholder="Your name"
                autoFocus
                className="mb-2 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-indigo-400"
              />
              {joinError && (
                <p className="mb-2 text-center text-xs text-rose-300">{joinError}</p>
              )}
              <button
                onClick={() => void join()}
                disabled={joining || !name.trim()}
                className="w-full rounded-lg bg-emerald-500 py-2 font-bold text-white hover:bg-emerald-400 disabled:opacity-40"
              >
                {joining ? "Joining…" : "Join room"}
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (snapshot.status === "lobby") {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
        <RoomLobby snapshot={snapshot} meId={playerId} onSend={sendAs} />
      </div>
    );
  }

  if (!snapshot.game) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 p-4 text-slate-300">
        Waiting for the host…
      </div>
    );
  }

  return (
    <RoomGame
      snapshot={snapshot}
      meId={playerId}
      onSend={sendAs}
      error={error}
    />
  );
}
