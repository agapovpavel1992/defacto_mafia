import express from "express";
import cors from "cors";
import { createServer } from "http";
import { Server } from "socket.io";
import {
  assignRoles,
  detectWinner,
  disconnectPlayer,
  getOrCreateRoom,
  getPublicRoomState,
  joinRoom,
  reconnectPlayer,
  resolveNight,
  resolveVoting,
  schedulePhase,
  setPhase,
  startCountdown,
  submitNightAction,
  submitVote,
} from "./game";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/rooms/:code", (req, res) => {
  const room = getOrCreateRoom(req.params.code);
  res.json(getPublicRoomState(room.code));
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: "*" }
});

function broadcastRoom(roomCode: string) {
  io.to(`room:${roomCode}`).emit("room:update", getPublicRoomState(roomCode));
}

function startNight(roomCode: string) {
  setPhase(roomCode, "NIGHT", 30);
  broadcastRoom(roomCode);

  schedulePhase(roomCode, 30, () => {
    const result = resolveNight(roomCode);

    if (result.commissionerId && result.checkResult) {
      io.to(`player:${result.commissionerId}`).emit("night:checkResult", {
        result: result.checkResult === "MAFIA" ? "Это мафия" : "Это не мафия"
      });
    }

    const winnerAfterNight = detectWinner(roomCode);
    if (winnerAfterNight) {
      const room = getOrCreateRoom(roomCode);
      room.phase = "GAME_OVER";
      room.winner = winnerAfterNight;
      broadcastRoom(roomCode);
      io.to(`room:${roomCode}`).emit("game:over", { winner: winnerAfterNight });
      return;
    }

    setPhase(roomCode, "DAY_DISCUSSION", 25);
    broadcastRoom(roomCode);

    schedulePhase(roomCode, 25, () => {
      setPhase(roomCode, "DAY_VOTING", 20);
      broadcastRoom(roomCode);

      schedulePhase(roomCode, 20, () => {
        resolveVoting(roomCode);
        const winnerAfterVote = detectWinner(roomCode);

        if (winnerAfterVote) {
          const room = getOrCreateRoom(roomCode);
          room.phase = "GAME_OVER";
          room.winner = winnerAfterVote;
          broadcastRoom(roomCode);
          io.to(`room:${roomCode}`).emit("game:over", { winner: winnerAfterVote });
          return;
        }

        const room = getOrCreateRoom(roomCode);
        room.round += 1;
        startNight(roomCode);
      });
    });
  });
}

io.on("connection", (socket) => {
  socket.on("room:join", ({ roomCode, teamName, playerName }) => {
    try {
      const { room, player } = joinRoom(roomCode, teamName, playerName, socket.id);
      socket.join(`room:${room.code}`);
      socket.join(`team:${player.teamId}`);
      socket.join(`player:${player.id}`);
      socket.emit("room:joined", { player, hostKey: room.hostKey });
      broadcastRoom(room.code);
    } catch (error) {
      socket.emit("error", { message: error instanceof Error ? error.message : "Не удалось войти" });
    }
  });

  socket.on("player:reconnect", ({ roomCode, playerId }) => {
    const result = reconnectPlayer(roomCode, playerId, socket.id);
    if (!result) {
      socket.emit("error", { message: "Игрок не найден для восстановления" });
      return;
    }
    socket.join(`room:${result.room.code}`);
    socket.join(`team:${result.player.teamId}`);
    socket.join(`player:${result.player.id}`);
    socket.emit("room:joined", { player: result.player, hostKey: result.room.hostKey });
    broadcastRoom(result.room.code);
  });

  socket.on("host:getState", ({ roomCode }) => {
    socket.join(`room:${roomCode.toUpperCase()}`);
    broadcastRoom(roomCode.toUpperCase());
  });

  socket.on("room:start", ({ roomCode, hostKey, countdownSeconds = 15 }) => {
    const room = getOrCreateRoom(roomCode);
    if (room.hostKey !== hostKey) {
      socket.emit("error", { message: "Неверный host key" });
      return;
    }

    startCountdown(room.code, countdownSeconds, () => {
      assignRoles(room);
      io.to(`room:${room.code}`).emit("room:update", getPublicRoomState(room.code));
      for (const player of room.players) {
        io.to(`player:${player.id}`).emit("game:roleAssigned", { role: player.role });
      }
      room.round = 1;
      startNight(room.code);
    });

    broadcastRoom(room.code);
  });

  socket.on("night:submitAction", ({ roomCode, playerId, targetPlayerId }) => {
    try {
      submitNightAction(roomCode, playerId, targetPlayerId);
      broadcastRoom(roomCode.toUpperCase());
    } catch (error) {
      socket.emit("error", { message: error instanceof Error ? error.message : "Ошибка ночного действия" });
    }
  });

  socket.on("day:submitVote", ({ roomCode, playerId, targetPlayerId }) => {
    try {
      submitVote(roomCode, playerId, targetPlayerId);
      broadcastRoom(roomCode.toUpperCase());
    } catch (error) {
      socket.emit("error", { message: error instanceof Error ? error.message : "Ошибка голосования" });
    }
  });

  socket.on("disconnect", () => {
    const result = disconnectPlayer(socket.id);
    if (result) {
      broadcastRoom(result.room.code);
    }
  });
});

const PORT = process.env.PORT || 4001;
httpServer.listen(PORT, () => {
  console.log(`Mafia server listening on http://localhost:${PORT}`);
});
