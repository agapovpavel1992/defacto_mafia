"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getSocket } from "../../../lib/socket";
import type { RoomState } from "../../../lib/types";

export default function HostPage() {
  const params = useParams<{ code: string }>();
  const code = String(params.code).toUpperCase();
  const [hostKey, setHostKey] = useState("");
  const [room, setRoom] = useState<RoomState | null>(null);

  useEffect(() => {
    const socket = getSocket();
    socket.on("room:update", (state: RoomState) => setRoom(state));
    socket.emit("host:getState", { roomCode: code });

    return () => {
      socket.off("room:update");
    };
  }, [code]);

  const start = () => {
    const socket = getSocket();
    socket.emit("room:start", { roomCode: code, hostKey, countdownSeconds: 15 });
  };

  return (
    <main className="page">
      <div className="card">
        <h1 className="title">Панель ведущего</h1>
        <input className="input" placeholder="Host key" value={hostKey} onChange={(e) => setHostKey(e.target.value)} />
        <button className="button" onClick={start}>Начать игру</button>
        <div style={{ height: 16 }} />
        <div className="item">
          <div><strong>Комната:</strong> {code}</div>
          <div><strong>Фаза:</strong> {room?.phase || "-"}</div>
          <div><strong>Раунд:</strong> {room?.round || 0}</div>
          <div><strong>Игроков:</strong> {room?.players.length || 0}</div>
        </div>
      </div>
    </main>
  );
}
