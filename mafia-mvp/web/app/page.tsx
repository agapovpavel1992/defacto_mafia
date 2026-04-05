"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState("MAFIA1");
  const [teamName, setTeamName] = useState("");
  const [playerName, setPlayerName] = useState("");

  const submit = () => {
    if (!roomCode || !teamName || !playerName) return;
    localStorage.setItem("mafia_join", JSON.stringify({ roomCode, teamName, playerName }));
    router.push(`/room/${roomCode}?teamName=${encodeURIComponent(teamName)}&playerName=${encodeURIComponent(playerName)}`);
  };

  return (
    <main className="page">
      <div className="card">
        <h1 className="title">Мафия</h1>
        <div className="subtitle">Вход в комнату для мобильного браузера</div>
        <input className="input" value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} placeholder="Код комнаты" />
        <input className="input" value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="Название команды" />
        <input className="input" value={playerName} onChange={(e) => setPlayerName(e.target.value)} placeholder="Имя игрока" />
        <button className="button" onClick={submit}>Войти в игру</button>
        <div style={{ height: 8 }} />
        <div className="muted">Для демо можно использовать код комнаты: MAFIA1</div>
      </div>
    </main>
  );
}
