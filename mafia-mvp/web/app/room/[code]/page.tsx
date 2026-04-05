"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { getSocket } from "../../../lib/socket";
import type { Player, RoomState } from "../../../lib/types";
import Timer from "../../../components/Timer";

function roleDescription(role?: string) {
  switch (role) {
    case "MAFIA":
      return "Ночью выбираешь цель для устранения.";
    case "COMMISSIONER":
      return "Ночью проверяешь одного игрока.";
    case "DOCTOR":
      return "Ночью защищаешь одного игрока.";
    case "CIVILIAN":
      return "Участвуешь в обсуждении и голосовании.";
    default:
      return "";
  }
}

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const search = useSearchParams();
  const code = String(params.code).toUpperCase();

  const [playerId, setPlayerId] = useState<string>("");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [message, setMessage] = useState<string>("");
  const teamName = search.get("teamName") || "";
  const playerName = search.get("playerName") || "";

  useEffect(() => {
    const socket = getSocket();

    const saved = localStorage.getItem("mafia_player");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.roomCode === code) {
        socket.emit("player:reconnect", parsed);
      } else {
        socket.emit("room:join", { roomCode: code, teamName, playerName });
      }
    } else {
      socket.emit("room:join", { roomCode: code, teamName, playerName });
    }

    socket.on("room:joined", (payload) => {
      setPlayerId(payload.player.id);
      localStorage.setItem("mafia_player", JSON.stringify({
        roomCode: code,
        playerId: payload.player.id,
        teamId: payload.player.teamId,
        playerName: payload.player.name
      }));
    });

    socket.on("room:update", (state: RoomState) => setRoom(state));
    socket.on("game:roleAssigned", (payload: { role: string }) => {
      setMessage(`Твоя роль: ${payload.role}`);
    });
    socket.on("night:checkResult", (payload: { result: string }) => {
      setMessage(`Результат проверки: ${payload.result}`);
    });
    socket.on("error", (payload: { message: string }) => {
      setMessage(payload.message);
    });

    return () => {
      socket.off("room:joined");
      socket.off("room:update");
      socket.off("game:roleAssigned");
      socket.off("night:checkResult");
      socket.off("error");
    };
  }, [code, playerName, teamName]);

  const me = useMemo<Player | undefined>(
    () => room?.players.find((p) => p.id === playerId),
    [room, playerId]
  );

  const myTeam = useMemo(
    () => room?.teams.find((t) => t.id === me?.teamId),
    [room, me]
  );

  const aliveTargets = room?.players.filter((p) => p.isAlive && p.id !== me?.id) || [];

  const doNightAction = (targetPlayerId: string) => {
    const socket = getSocket();
    socket.emit("night:submitAction", { roomCode: code, playerId, targetPlayerId });
  };

  const doVote = (targetPlayerId: string) => {
    const socket = getSocket();
    socket.emit("day:submitVote", { roomCode: code, playerId, targetPlayerId });
  };

  return (
    <main className="page">
      <div className="card">
        <div className="row">
          <h1 className="title" style={{ marginBottom: 0 }}>Комната {code}</h1>
          {room?.phase && <span className="badge">{room.phase}</span>}
        </div>

        {room?.countdownEndsAt && room.phase === "COUNTDOWN_TO_START" && <Timer endsAt={room.countdownEndsAt} />}
        {room?.phaseEndsAt && room.phase !== "COUNTDOWN_TO_START" && room.phase !== "WAITING_FOR_PLAYERS" && room.phase !== "GAME_OVER" && <Timer endsAt={room.phaseEndsAt} />}

        {me && (
          <div className="item" style={{ marginBottom: 12 }}>
            <div><strong>{me.name}</strong></div>
            <div className="muted">{myTeam?.name}</div>
            {me.role && (
              <>
                <div style={{ marginTop: 8 }}><span className="badge">Роль: {me.role}</span></div>
                <div style={{ marginTop: 8 }} className="muted">{roleDescription(me.role)}</div>
              </>
            )}
          </div>
        )}

        {message && <div className="item" style={{ marginBottom: 12 }}>{message}</div>}

        <div className="grid">
          <div className="item">
            <strong>Команды</strong>
            <div className="list" style={{ marginTop: 8 }}>
              {room?.teams.map((team) => (
                <div key={team.id} className="item">
                  <div><strong>{team.name}</strong></div>
                  <div className="muted">
                    {team.playerIds
                      .map((id) => room.players.find((p) => p.id === id)?.name)
                      .filter(Boolean)
                      .join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(room?.phase === "NIGHT" && me?.isAlive && ["MAFIA", "COMMISSIONER", "DOCTOR"].includes(me.role || "")) && (
            <div className="item">
              <strong>Ночное действие</strong>
              <div className="list" style={{ marginTop: 8 }}>
                {aliveTargets.map((p) => (
                  <button key={p.id} className="button secondary" onClick={() => doNightAction(p.id)}>
                    Выбрать: {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(room?.phase === "DAY_VOTING" && me?.isAlive) && (
            <div className="item">
              <strong>Дневное голосование</strong>
              <div className="list" style={{ marginTop: 8 }}>
                {aliveTargets.map((p) => (
                  <button key={p.id} className="button secondary" onClick={() => doVote(p.id)}>
                    Голосовать против: {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {room?.phase === "GAME_OVER" && (
            <div className="item">
              <strong>Игра окончена</strong>
              <div style={{ marginTop: 8 }}>Победитель: {room.winner === "MAFIA" ? "Мафия" : "Мирные"}</div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
