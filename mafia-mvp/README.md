# Mafia Quiz MVP

Мобильная веб-версия игры «Мафия» для командного квиза.

## Что внутри
- Next.js frontend
- Socket.IO game server
- TypeScript
- Tailwind-ready frontend
- in-memory game engine для MVP

## Запуск

### 1. Frontend
```bash
cd web
npm install
npm run dev
```

### 2. Backend
```bash
cd server
npm install
npm run dev
```

Frontend по умолчанию использует `NEXT_PUBLIC_SERVER_URL=http://localhost:4001`.

Создайте `.env.local` в `web/`:
```env
NEXT_PUBLIC_SERVER_URL=http://localhost:4001
```

## Маршруты
- `/` — вход в комнату
- `/room/[code]` — игровое лобби/игра
- `/host/[code]` — экран ведущего

## Ограничения MVP
- хранилище в памяти процесса
- без auth
- без БД
- без чата
- без переголосования
