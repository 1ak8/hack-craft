import { verify } from "../lib/token.js";
import { collection } from "../db.js";

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  const payload = token && verify(token);

  if (!payload) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const user = await collection("users").findOne({ id: payload.sub });
  if (!user) return res.status(401).json({ error: "User no longer exists" });

  req.user = user;
  next();
}
