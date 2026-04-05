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
  roomCode: string;
  teamId: string;
  role?: Role;
  isAlive: boolean;
  isConnected: boolean;
  socketId?: string;
};

export type Team = {
  id: string;
  name: string;
  playerIds: string[];
};

export type NightAction = {
  actorPlayerId: string;
  targetPlayerId: string;
  actionType: "kill" | "check" | "heal";
};

export type Vote = {
  voterPlayerId: string;
  targetPlayerId: string;
};

export type Room = {
  code: string;
  hostKey: string;
  phase: Phase;
  round: number;
  winner?: "MAFIA" | "CIVILIANS";
  countdownEndsAt?: number;
  phaseEndsAt?: number;
  teams: Team[];
  players: Player[];
  nightActions: NightAction[];
  votes: Vote[];
  message?: string;
};

export type PublicRoomState = Omit<Room, "nightActions" | "votes">;
