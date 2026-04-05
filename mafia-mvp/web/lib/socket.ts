"use client";

import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (socket) return socket;
  const url = process.env.NEXT_PUBLIC_SERVER_URL || "http://localhost:4001";
  socket = io(url, { transports: ["websocket"] });
  return socket;
}
