import { v4 as uuid } from "uuid";
import type { Player, PublicRoomState, Role, Room, Team } from "./types";

export const rooms = new Map<string, Room>();
const timers = new Map<string, NodeJS.Timeout>();

function shuffle<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5);
}

function createInitialRoom(code: string): Room {
  return {
    code,
    hostKey: "host-" + code.toLowerCase(),
    phase: "WAITING_FOR_PLAYERS",
    round: 0,
    teams: [],
    players: [],
    nightActions: [],
    votes: [],
  };
}

export function getOrCreateRoom(code: string): Room {
  const normalized = code.toUpperCase();
  let room = rooms.get(normalized);
  if (!room) {
    room = createInitialRoom(normalized);
    rooms.set(normalized, room);
  }
  return room;
}

export function joinRoom(roomCode: string, teamName: string, playerName: string, socketId?: string) {
  const room = getOrCreateRoom(roomCode);
  let team = room.teams.find((t) => t.name.toLowerCase() === teamName.trim().toLowerCase());

  if (!team) {
    team = { id: uuid(), name: teamName.trim(), playerIds: [] };
    room.teams.push(team);
  }

  const player: Player = {
    id: uuid(),
    name: playerName.trim(),
    roomCode: room.code,
    teamId: team.id,
    isAlive: true,
    isConnected: true,
    socketId
  };

  room.players.push(player);
  team.playerIds.push(player.id);

  return { room, player, team };
}

export function reconnectPlayer(roomCode: string, playerId: string, socketId?: string) {
  const room = getOrCreateRoom(roomCode);
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return null;
  player.isConnected = true;
  player.socketId = socketId;
  return { room, player };
}

export function disconnectPlayer(socketId: string) {
  for (const room of rooms.values()) {
    const player = room.players.find((p) => p.socketId === socketId);
    if (player) {
      player.isConnected = false;
      return { room, player };
    }
  }
  return null;
}

function buildRoles(count: number): Role[] {
  let mafiaCount = 1;
  if (count >= 7) mafiaCount = 2;
  if (count >= 11) mafiaCount = 3;

  const roles: Role[] = [];
  for (let i = 0; i < mafiaCount; i++) roles.push("MAFIA");
  roles.push("COMMISSIONER");
  roles.push("DOCTOR");
  while (roles.length < count) roles.push("CIVILIAN");
  return shuffle(roles);
}

export function assignRoles(room: Room) {
  const roles = buildRoles(room.players.length);
  room.players = room.players.map((player, index) => ({
    ...player,
    role: roles[index],
    isAlive: true
  }));
}

export function getPublicRoomState(roomCode: string): PublicRoomState {
  const room = getOrCreateRoom(roomCode);
  return {
    code: room.code,
    hostKey: room.hostKey,
    phase: room.phase,
    round: room.round,
    winner: room.winner,
    countdownEndsAt: room.countdownEndsAt,
    phaseEndsAt: room.phaseEndsAt,
    teams: room.teams,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      roomCode: p.roomCode,
      teamId: p.teamId,
      role: p.role,
      isAlive: p.isAlive,
      isConnected: p.isConnected
    })),
    message: room.message
  };
}

export function startCountdown(roomCode: string, countdownSeconds: number, onDone: () => void) {
  const room = getOrCreateRoom(roomCode);
  room.phase = "COUNTDOWN_TO_START";
  room.countdownEndsAt = Date.now() + countdownSeconds * 1000;

  clearRoomTimer(roomCode);
  const timer = setTimeout(() => {
    room.countdownEndsAt = undefined;
    onDone();
  }, countdownSeconds * 1000);

  timers.set(roomCode, timer);
}

export function setPhase(roomCode: string, phase: Room["phase"], durationSeconds?: number) {
  const room = getOrCreateRoom(roomCode);
  room.phase = phase;
  room.phaseEndsAt = durationSeconds ? Date.now() + durationSeconds * 1000 : undefined;
  room.message = undefined;
}

export function schedulePhase(roomCode: string, delaySeconds: number, callback: () => void) {
  clearRoomTimer(roomCode);
  const timer = setTimeout(callback, delaySeconds * 1000);
  timers.set(roomCode, timer);
}

export function clearRoomTimer(roomCode: string) {
  const t = timers.get(roomCode);
  if (t) clearTimeout(t);
  timers.delete(roomCode);
}

export function submitNightAction(roomCode: string, playerId: string, targetPlayerId: string) {
  const room = getOrCreateRoom(roomCode);
  const player = room.players.find((p) => p.id === playerId);
  const target = room.players.find((p) => p.id === targetPlayerId);
  if (!player || !target) throw new Error("Игрок не найден");
  if (room.phase !== "NIGHT") throw new Error("Сейчас не ночная фаза");
  if (!player.isAlive) throw new Error("Мертвые игроки не ходят");
  if (!target.isAlive) throw new Error("Нельзя выбрать выбывшего игрока");

  let actionType: "kill" | "check" | "heal";
  if (player.role === "MAFIA") actionType = "kill";
  else if (player.role === "COMMISSIONER") actionType = "check";
  else if (player.role === "DOCTOR") actionType = "heal";
  else throw new Error("У этой роли нет ночного действия");

  room.nightActions = room.nightActions.filter((a) => a.actorPlayerId !== playerId);
  room.nightActions.push({ actorPlayerId: playerId, targetPlayerId, actionType });
}

export function resolveNight(roomCode: string) {
  const room = getOrCreateRoom(roomCode);

  const kill = room.nightActions.find((a) => a.actionType === "kill");
  const heal = room.nightActions.find((a) => a.actionType === "heal");
  const check = room.nightActions.find((a) => a.actionType === "check");

  let killedPlayerId: string | null = null;
  let savedPlayerId: string | null = null;
  let checkResult: "MAFIA" | "NOT_MAFIA" | null = null;
  let commissionerId: string | null = null;

  if (kill) {
    if (heal && heal.targetPlayerId === kill.targetPlayerId) {
      savedPlayerId = kill.targetPlayerId;
    } else {
      killedPlayerId = kill.targetPlayerId;
      const killed = room.players.find((p) => p.id === killedPlayerId);
      if (killed) killed.isAlive = false;
    }
  }

  if (check) {
    const target = room.players.find((p) => p.id === check.targetPlayerId);
    commissionerId = check.actorPlayerId;
    checkResult = target?.role === "MAFIA" ? "MAFIA" : "NOT_MAFIA";
  }

  room.nightActions = [];
  room.message = killedPlayerId
    ? `Ночью выбыл игрок ${room.players.find((p) => p.id === killedPlayerId)?.name || ""}`
    : savedPlayerId
    ? "Доктор спас игрока этой ночью"
    : "Ночь прошла без потерь";

  return { killedPlayerId, savedPlayerId, commissionerId, checkResult };
}

export function submitVote(roomCode: string, playerId: string, targetPlayerId: string) {
  const room = getOrCreateRoom(roomCode);
  const player = room.players.find((p) => p.id === playerId);
  const target = room.players.find((p) => p.id === targetPlayerId);
  if (!player || !target) throw new Error("Игрок не найден");
  if (room.phase !== "DAY_VOTING") throw new Error("Сейчас не фаза голосования");
  if (!player.isAlive) throw new Error("Мертвые игроки не голосуют");
  if (!target.isAlive) throw new Error("Нельзя голосовать против выбывшего");

  room.votes = room.votes.filter((v) => v.voterPlayerId !== playerId);
  room.votes.push({ voterPlayerId: playerId, targetPlayerId });
}

export function resolveVoting(roomCode: string) {
  const room = getOrCreateRoom(roomCode);
  const tally = new Map<string, number>();

  for (const vote of room.votes) {
    tally.set(vote.targetPlayerId, (tally.get(vote.targetPlayerId) || 0) + 1);
  }

  const sorted = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  let eliminatedId: string | null = null;

  if (sorted.length > 0) {
    if (sorted.length === 1 || sorted[0][1] > sorted[1][1]) {
      eliminatedId = sorted[0][0];
    }
  }

  if (eliminatedId) {
    const target = room.players.find((p) => p.id === eliminatedId);
    if (target) target.isAlive = false;
    room.message = `Днем исключен игрок ${target?.name || ""}`;
  } else {
    room.message = "Ничья на голосовании. Никто не выбыл.";
  }

  room.votes = [];
  return { eliminatedId };
}

export function detectWinner(roomCode: string): "MAFIA" | "CIVILIANS" | null {
  const room = getOrCreateRoom(roomCode);
  const alive = room.players.filter((p) => p.isAlive);
  const mafiaAlive = alive.filter((p) => p.role === "MAFIA").length;
  const civiliansAlive = alive.filter((p) => p.role !== "MAFIA").length;

  if (mafiaAlive === 0) return "CIVILIANS";
  if (mafiaAlive >= civiliansAlive) return "MAFIA";
  return null;
}
