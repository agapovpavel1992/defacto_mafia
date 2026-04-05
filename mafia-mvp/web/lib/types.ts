export type Role = "MAFIA" | "COMMISSIONER" | "DOCTOR" | "CIVILIAN";
export type Phase =
  | "WAITING_FOR_PLAYERS"
  | "COUNTDOWN_TO_START"
  | "ROLE_DISTRIBUTION"
  | "NIGHT"
  | "DAY_DISCUSSION"
  | "DAY_VOTING"
  | "GAME_OVER";

export type Player = {
  id: string;
  name: string;
  teamId: string;
  roomCode: string;
  role?: Role;
  isAlive: boolean;
  isConnected: boolean;
};

export type Team = {
  id: string;
  name: string;
  playerIds: string[];
};

export type RoomState = {
  code: string;
  phase: Phase;
  hostKey: string;
  countdownEndsAt?: number;
  phaseEndsAt?: number;
  round: number;
  winner?: "MAFIA" | "CIVILIANS";
  teams: Team[];
  players: Player[];
  message?: string;
};

export type JoinPayload = {
  roomCode: string;
  teamName: string;
  playerName: string;
};

export type NightActionPayload = {
  roomCode: string;
  playerId: string;
  targetPlayerId: string;
};

export type VotePayload = {
  roomCode: string;
  playerId: string;
  targetPlayerId: string;
};
