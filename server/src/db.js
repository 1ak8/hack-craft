import mongoose from "mongoose";

/**
 * Tiny data layer with a hard guarantee: the demo ALWAYS runs.
 * - MONGODB_URI set  -> real MongoDB via Mongoose
 * - not set          -> in-memory collections with the same async API
 *
 * Only 4 operations are needed by the whole app, so the fallback is ~40 lines
 * instead of a fake database.
 */

const USE_MONGO = Boolean(process.env.MONGODB_URI);

const g = globalThis;
g.__mem = g.__mem || {};

function memCollection(name) {
  if (!g.__mem[name]) g.__mem[name] = [];
  return g.__mem[name];
}

const MONGODB_MODELS = {};

function mongoModel(name) {
  if (!MONGODB_MODELS[name]) {
    if (mongoose.models[name]) {
      MONGODB_MODELS[name] = mongoose.models[name];
    } else {
      const schema = new mongoose.Schema({}, { strict: false, timestamps: true });
      MONGODB_MODELS[name] = mongoose.model(name, schema);
    }
  }
  return MONGODB_MODELS[name];
}

/** Normalise mongo docs to plain objects with `id`. */
function plain(doc) {
  if (!doc) return null;
  const o = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  o.id = String(o._id ?? o.id);
  delete o._id;
  delete o.__v;
  return o;
}

export function collection(name) {
  if (USE_MONGO) {
    const Model = mongoModel(name);
    return {
      async find(filter = {}, { sort = { createdAt: -1 }, limit = 200 } = {}) {
        const docs = await Model.find(filter).sort(sort).limit(limit).lean();
        return docs.map(plain);
      },
      async findOne(filter) {
        return plain(await Model.findOne(filter).lean());
      },
      async insertOne(data) {
        const doc = await Model.create(data);
        return plain(doc);
      },
      async updateOne(filter, patch) {
        return plain(
          await Model.findOneAndUpdate(filter, patch, { new: true }).lean()
        );
      },
      async deleteOne(filter) {
        const r = await Model.deleteOne(filter);
        return r.deletedCount === 1;
      },
      async count(filter = {}) {
        return Model.countDocuments(filter);
      },
    };
  }

  const rows = memCollection(name);
  const matches = (row, filter) =>
    Object.entries(filter).every(([k, v]) => row[k] === v);

  return {
    async find(filter = {}, { limit = 200 } = {}) {
      return rows
        .filter((r) => matches(r, filter))
        .slice()
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, limit)
        .map((r) => ({ ...r }));
    },
    async findOne(filter) {
      const row = rows.find((r) => matches(r, filter));
      return row ? { ...row } : null;
    },
    async insertOne(data) {
      const row = {
        ...data,
        id: data.id ?? crypto.randomUUID(),
        createdAt: data.createdAt ?? new Date().toISOString(),
      };
      rows.unshift(row);
      return { ...row };
    },
    async updateOne(filter, patch) {
      const row = rows.find((r) => matches(r, filter));
      if (!row) return null;
      Object.assign(row, patch);
      return { ...row };
    },
    async deleteOne(filter) {
      const i = rows.findIndex((r) => matches(r, filter));
      if (i === -1) return false;
      rows.splice(i, 1);
      return true;
    },
    async count(filter = {}) {
      return rows.filter((r) => matches(r, filter)).length;
    },
  };
}

export async function connectDB() {
  if (!USE_MONGO) {
    console.log("[db] MONGODB_URI not set -> in-memory store (zero-setup demo mode)");
    return "memory";
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("[db] connected to MongoDB");
  return "mongo";
}

export const dbMode = USE_MONGO ? "mongo" : "memory";
