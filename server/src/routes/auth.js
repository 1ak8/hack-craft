import { Router } from "express";
import bcrypt from "bcryptjs";
import { collection } from "../db.js";
import { sign } from "../lib/token.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const users = collection("users");

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

router.post("/signup", async (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ error: "Name, email and password are required" });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  }

  const clean = email.trim().toLowerCase();
  if (await users.findOne({ email: clean })) {
    return res.status(409).json({ error: "That email is already registered" });
  }

  const user = await users.insertOne({
    name: name.trim(),
    email: clean,
    passwordHash: await bcrypt.hash(password, 10),
    role: "member",
  });

  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const user = await users.findOne({ email: String(email).trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  res.json({ token: sign(user), user: publicUser(user) });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

export default router;
