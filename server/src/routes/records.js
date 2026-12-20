/**
 * DOMAIN LAYER — this is the only file that changes when the hackathon theme
 * arrives. Everything else (auth, realtime, design system) is reusable.
 *
 * Right now it is a generic "record" resource:
 *   GET    /api/records
 *   POST   /api/records
 *   PATCH  /api/records/:id
 *   DELETE /api/records/:id
 */
import { Router } from "express";
import { collection } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

export default function recordsRouter(io) {
  const router = Router();
  const records = collection("records");

  router.get("/", async (req, res) => {
    const rows = await records.find({});
    res.json({ records: rows });
  });

  router.post("/", requireAuth, async (req, res) => {
    const { title, body = "", status = "open", meta = {} } = req.body || {};
    if (!title?.trim()) {
      return res.status(400).json({ error: "title is required" });
    }

    const record = await records.insertOne({
      title: title.trim(),
      body,
      status,
      meta,
      ownerId: req.user.id,
      ownerName: req.user.name,
    });

    req.app.get("io")?.emit("record:created", record);
    res.status(201).json({ record });
  });

  router.patch("/:id", requireAuth, async (req, res) => {
    const updated = await records.updateOne(
      { id: req.params.id },
      { ...req.body, updatedAt: new Date().toISOString() }
    );
    if (!updated) return res.status(404).json({ error: "Not found" });

    req.app.get("io")?.emit("record:updated", updated);
    res.json({ record: updated });
  });

  router.delete("/:id", requireAuth, async (req, res) => {
    const ok = await records.deleteOne({ id: req.params.id });
    if (!ok) return res.status(404).json({ error: "Not found" });

    req.app.get("io")?.emit("record:deleted", { id: req.params.id });
    res.json({ ok: true });
  });

  return router;
}
