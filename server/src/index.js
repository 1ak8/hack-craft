import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "node:http";
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";

import { connectDB, dbMode, collection } from "./db.js";
import authRouter from "./routes/auth.js";
import recordsRouter from "./routes/records.js";
import { verify } from "./lib/token.js";

const PORT = process.env.PORT || 4000;
const ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: ORIGIN, credentials: true },
});

app.use(cors({ origin: ORIGIN, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.set("io", io);

app.get("/api/health", (_req, res) =>
  res.json({ ok: true, db: dbMode, uptime: process.uptime() })
);

app.use("/api/auth", authRouter);
app.use("/api/records", recordsRouter(io));

// ---- Serve the built client in production (single-service deploy) ----
const clientDist = path.resolve(__dirname, "../../client/dist");
if (existsSync(path.join(clientDist, "index.html"))) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) =>
    res.sendFile(path.join(clientDist, "index.html"))
  );
}


// ---- Realtime presence: instant "wow" in a live demo ----------------
const online = new Map(); // socketId -> user

io.use((socket, next) => {
  const payload = socket.handshake.auth?.token
    ? verify(socket.handshake.auth.token)
    : null;
  socket.user = payload
    ? { id: payload.sub, email: payload.email }
    : { id: `guest-${socket.id.slice(0, 6)}`, email: "guest" };
  next();
});

const presenceList = () => [...online.values()];

io.on("connection", (socket) => {
  online.set(socket.id, { ...socket.user, joinedAt: Date.now() });
  io.emit("presence:update", presenceList());

  socket.on("ping:demo", (msg) => {
    io.emit("demo:echo", { from: socket.user.id, msg, at: Date.now() });
  });

  socket.on("disconnect", () => {
    online.delete(socket.id);
    io.emit("presence:update", presenceList());
  });
});

// ---- Boot ------------------------------------------------------------
await connectDB();

// Seed a couple of rows so the UI is never empty during judging.
const records = collection("records");
if ((await records.count()) === 0) {
  await records.insertOne({
    title: "Welcome to the demo",
    body: "This row lives in the data layer. Replace it with your domain model.",
    status: "open",
    ownerName: "System",
    ownerId: "system",
  });
}

server.listen(PORT, () => {
  console.log(`[api] http://localhost:${PORT}  (db: ${dbMode})`);
});
