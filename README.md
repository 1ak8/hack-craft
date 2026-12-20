# Hackathon App — MERN realtime foundation

Production-shaped MERN starter built to survive a live demo: JWT auth, a Socket.io
realtime layer, a drag-and-drop board, and a data layer that **falls back to an
in-memory store** if MongoDB is missing. Nothing crashes on stage.

---

## Run it (2 minutes)

```bash
npm run install:all   # once
npm run dev           # api :4000 + web :5173
```

Open http://localhost:5173 → **Get started** → make an account.

No `.env`, no MongoDB, no API keys needed. Optional: copy `server/.env.example`
to `server/.env` and set `MONGODB_URI` to use real MongoDB.

> Frontend talks to the backend through the Vite proxy (`/api`, `/socket.io`),
> so there are no CORS headaches in dev.

---

## The 60-second demo script (say this, in this order)

1. **Landing page** — "Dark, fast, and it's alive." Point at the live socket console.
2. **Open the same URL in a second tab.** Both tabs now show `2 online`.
3. Type a message in one tab's console → **it appears in the other instantly.**
   *"That's the realtime layer — every feature we build rides on it."*
4. **Get started** → sign up in tab A.
5. **+ New item** → add "Judge demo". Card animates in.
6. **Drag it** from Backlog → In progress → Shipped.
   *"Status changes persist through the API and broadcast to every client."*
7. Switch to tab B (signed in as the same user) → **card is already where you left it.**

That's 40 seconds. Judges have seen the whole architecture working.

---

## Stack

| Layer   | Choice                                                        |
|---------|---------------------------------------------------------------|
| Client  | React 18 + Vite, plain CSS design tokens (no UI framework)    |
| Server  | Express + Socket.io + JWT (bcrypt hashed passwords)           |
| Data    | Mongoose if `MONGODB_URI` is set, otherwise in-memory store   |
| Deploy  | One service: `npm run build` then `npm start` in `server/`     |

---

## Project layout

```
hackathon-app/
├─ server/src/
│  ├─ index.js            # express + socket.io + static client serving
│  ├─ db.js               # mongo OR in-memory, same async API
│  ├─ routes/auth.js      # signup / login / me
│  ├─ routes/records.js   # ← THE ONLY FILE YOU SWAP FOR YOUR THEME
│  ├─ middleware/auth.js
│  └─ lib/token.js
└─ client/src/
   ├─ pages/              # Landing, Auth, Dashboard
   ├─ components/         # Nav, Console (live socket log)
   ├─ lib/                # api, auth context, socket singleton
   └─ styles/global.css   # design tokens + all styling
```

---

## Pivoting to a new theme (the important part)

`server/src/routes/records.js` is a generic resource: `title`, `body`, `status`
(`open` / `doing` / `done`), `meta`, `ownerId`.

To make it your product:

1. Rename the fields to your domain (`title` → `patientName`, `status` → `triage`…).
2. Change `COLUMNS` in `client/src/pages/Dashboard.jsx` to your state machine.
3. Keep the socket events (`record:created`, `record:updated`, `record:deleted`)
   — the realtime sync is already wired.

Everything else (auth, tokens, presence, design system, deploy) is reusable.

---

## Deploy (single service, free tier)

1. `npm run build` (creates `client/dist`)
2. Push to GitHub.
3. Render/Railway → **root dir:** `server`, **build:** `npm install`, **start:** `npm start`
4. Env: `JWT_SECRET` (random string), `MONGODB_URI` (MongoDB Atlas free tier),
   `CLIENT_ORIGIN` (your deployed URL).
5. The server auto-serves the built React app on the same URL.

---

## Judging checklist this repo already covers

- [x] Auth that actually works (hashed passwords, JWT, protected routes)
- [x] Realtime, visible in the first 10 seconds
- [x] Persistence story (Mongo ⇄ memory fallback)
- [x] Interface that doesn't look like a template
- [x] Zero-setup local run + one-service deploy
- [x] Clean, readable code a judge can skim in 30 seconds
