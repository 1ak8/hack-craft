import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET || "dev-secret-do-not-ship";

export function sign(user) {
  return jwt.sign({ sub: user.id, email: user.email }, SECRET, {
    expiresIn: "7d",
  });
}

export function verify(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch {
    return null;
  }
}
