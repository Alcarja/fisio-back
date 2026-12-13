import { Request, Response } from "express";
import { sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { logError } from "../lib/logError.js";

export const getRoot = (_req: Request, res: Response) => {
  res.json({ message: "Hello from Express + TypeScript" });
};

// The API process is up. Doesn't touch the database on purpose: uptime
// monitors call it every few minutes, and a query each time would keep Neon
// awake (and billing compute) all day
export const getHealth = (_req: Request, res: Response) => {
  res.json({ status: "ok" });
};

// The database answers. Wakes Neon up: call it by hand, never from a monitor
export const getDbHealth = async (_req: Request, res: Response) => {
  try {
    await db.execute(sql`select 1`);
    res.json({ status: "ok", db: "connected" });
  } catch (error) {
    logError("DB health check failed", error);
    res.status(503).json({ status: "error", db: "disconnected" });
  }
};
