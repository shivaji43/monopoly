"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import RoomGame from "@/components/RoomGame";
import RoomLobby from "@/components/RoomLobby";
import { useOnlineGame } from "@/lib/useOnlineGame";

export default function RoomClient({ code }: { code: string }) {
  const { state, wire, seatId, online, away, status, error, join, send, sendRaw } =
    useOnlineGame(code);
  const initialName = useMemo(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("name")?.slice(0, 20) ?? "";
  }, []);
  const [name, setName] = useState(initialName);
  const [joining, setJoining] = useState(false);
  const autoJoined = useRef(false);

  const submit = useCallback(() => {
    const trimmed = name.trim();
    if (!trimmed || joining) return;
    setJoining(true);
    join(trimmed);
    // The welcome frame clears this once the seat exists.
    window.setTimeout(() => setJoining(false), 1500);
  }, [join, joining, name]);

  // Arriving from "Create a room" carries the name, so the seat is claimed immediately.
  useEffect(() => {
    if (autoJoined.current || !wire || seatId || wire.phase !== "lobby") return;
    if (!initialName) return;
    autoJoined.current = true;
    join(initialName);
  }, [initialName, join, seatId, wire]);

  const reconnecting = status === "reconnecting";

  if (!wire) {
    if (error) {
      return (
        <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center text-slate-100">
            <h1 className="text-lg font-black">Cannot reach the game server</h1>
            <p className="mt-1 text-xs text-rose-300">{error}</p>
            <p className="mt-2 text-xs text-slate-400">
              Check that the backend is running and that this site&apos;s origin is allowed.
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
        {reconnecting ? "Reconnecting…" : "Connecting…"}
      </div>
    );
  }

  if (!seatId) {
    const inProgress = wire.phase !== "lobby";
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
          <h1 className="mb-1 text-center text-xl font-black">
            🎩 Join room <span className="font-mono text-indigo-300">{code}</span>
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
                  if (event.key === "Enter") submit();
                }}
                maxLength={20}
                placeholder="Your name"
                autoFocus
                className="mb-2 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-indigo-400"
              />
              {error && <p className="mb-2 text-center text-xs text-rose-300">{error}</p>}
              <button
                onClick={submit}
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

  if (wire.phase === "lobby") {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
        {reconnecting && (
          <div className="fixed left-1/2 top-2 z-50 -translate-x-1/2 rounded-md bg-amber-500 px-3 py-1 text-xs font-bold text-slate-900">
            Reconnecting…
          </div>
        )}
        <RoomLobby
          code={code}
          players={wire.players}
          settings={wire.settings}
          hostSeat={wire.hostSeat}
          seatId={seatId}
          online={online}
          away={away}
          onSend={sendRaw}
        />
      </div>
    );
  }

  if (!state) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 p-4 text-slate-300">
        Waiting for the first update…
      </div>
    );
  }

  return (
    <>
      {reconnecting && (
        <div className="fixed left-1/2 top-2 z-50 -translate-x-1/2 rounded-md bg-amber-500 px-3 py-1 text-xs font-bold text-slate-900">
          Reconnecting…
        </div>
      )}
      <RoomGame
        wire={wire}
        game={state}
        seatId={seatId}
        online={online}
        onAction={send}
        onCommand={sendRaw}
        error={error}
      />
    </>
  );
}
