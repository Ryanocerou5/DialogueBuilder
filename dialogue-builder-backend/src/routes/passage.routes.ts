import { Router, Request, Response, NextFunction } from "express";
import { PoolConnection, RowDataPacket, ResultSetHeader } from "mysql2/promise";
import { pool } from "../db/db.js";

export interface Choice {
  text: string;
  destinationId: string;
}

export interface PassageItem {
  id: string;
  destinationId: string;
  text: string;
  choices: Choice[];
  x: number;
  y: number;
}

interface SystemRow extends RowDataPacket {
  id: number;
  name: string;
  created_at: Date;
}

interface PassageRow extends RowDataPacket {
  id: string;
  destination_id: string;
  text: string;
  x: number;
  y: number;
}

interface ChoiceRow extends RowDataPacket {
  passage_id: string;
  choice_order: number;
  choice_text: string;
  choice_destination_id: string;
}

const router = Router();

async function getSystemId(
  connOrPool: PoolConnection | typeof pool,
  systemName: string | string[]
): Promise<number | null> {
  if (typeof systemName !== "string") {
    return null;
  }

  const [rows] = await connOrPool.query<SystemRow[]>(
    "SELECT id FROM dialogue_systems WHERE name = ?",
    [systemName]
  );
  return rows[0]?.id ?? null;
}

async function replaceChoices(
  conn: PoolConnection,
  systemId: number,
  passageId: string,
  choices: Choice[] = []
): Promise<void> {
  await conn.query(
    "DELETE FROM passage_choices WHERE system_id = ? AND passage_id = ?",
    [systemId, passageId]
  );

  for (let i = 0; i < choices.length; i++) {
    const choice = choices[i];
    await conn.query(
      `INSERT INTO passage_choices
         (system_id, passage_id, choice_order, choice_text, choice_destination_id)
       VALUES (?, ?, ?, ?, ?)`,
      [
        systemId,
        passageId,
        i,
        choice.text ?? "",
        choice.destinationId ?? "",
      ]
    );
  }
}

// List all dialogue systems
router.get("/systems", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query<SystemRow[]>(
      "SELECT id, name, created_at FROM dialogue_systems ORDER BY name ASC"
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Create a new dialogue system
router.post("/systems", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name } = req.body as { name?: unknown };
    if (!name || typeof name !== "string") {
      res.status(400).json({ error: "System name is required" });
      return;
    }

    const trimmedName = name.trim();
    await pool.query("INSERT INTO dialogue_systems (name) VALUES (?)", [
      trimmedName,
    ]);

    const [rows] = await pool.query<SystemRow[]>(
      "SELECT id, name, created_at FROM dialogue_systems WHERE name = ?",
      [trimmedName]
    );
    res.status(201).json(rows[0]);
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      err.code === "ER_DUP_ENTRY"
    ) {
      res.status(409).json({ error: "Dialogue system already exists" });
      return;
    }
    next(err);
  }
});

// READ all PassageItem[] for a dialogue system
router.get(
  "/systems/:systemName/passages",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const systemName = req.params.systemName;
      if (typeof systemName !== "string") {
        res.status(400).json({ error: "Invalid dialogue system name" });
        return;
      }

      const systemId = await getSystemId(pool, systemName);
      if (!systemId) {
        res.status(404).json({ error: "Dialogue system not found" });
        return;
      }

      const [passageRows] = await pool.query<PassageRow[]>(
        `SELECT id, destination_id, text, x, y
         FROM passages
         WHERE system_id = ?
         ORDER BY id ASC`,
        [systemId]
      );

      const [choiceRows] = await pool.query<ChoiceRow[]>(
        `SELECT passage_id, choice_order, choice_text, choice_destination_id
         FROM passage_choices
         WHERE system_id = ?
         ORDER BY passage_id ASC, choice_order ASC`,
        [systemId]
      );

      const choicesByPassage = new Map<string, Choice[]>();
      for (const row of choiceRows) {
        if (!choicesByPassage.has(row.passage_id)) {
          choicesByPassage.set(row.passage_id, []);
        }
        choicesByPassage.get(row.passage_id)!.push({
          text: row.choice_text,
          destinationId: row.choice_destination_id,
        });
      }

      const passages: PassageItem[] = passageRows.map((p) => ({
        id: p.id,
        destinationId: p.destination_id,
        text: p.text,
        choices: choicesByPassage.get(p.id) ?? [],
        x: p.x,
        y: p.y,
      }));

      res.json(passages);
    } catch (err) {
      next(err);
    }
  }
);

// CREATE a new passage
router.post(
  "/systems/:systemName/passages",
  async (req: Request, res: Response, next: NextFunction) => {
    const conn = await pool.getConnection();
    try {
      const systemId = await getSystemId(conn, req.params.systemName);
      if (!systemId) {
        res.status(404).json({ error: "Dialogue system not found" });
        return;
      }

      const {
        id,
        destinationId = "",
        text = "",
        choices = [],
        x = 0,
        y = 0,
      } = req.body as Partial<PassageItem>;

      if (!id || typeof id !== "string") {
        res.status(400).json({ error: "Passage id is required" });
        return;
      }

      const posX = Number(x) || 0;
      const posY = Number(y) || 0;

      await conn.beginTransaction();

      await conn.query(
        `INSERT INTO passages (id, system_id, destination_id, text, x, y)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, systemId, destinationId, text, posX, posY]
      );

      await replaceChoices(conn, systemId, id, choices);

      await conn.commit();

      const created: PassageItem = {
        id,
        destinationId,
        text,
        choices,
        x: posX,
        y: posY,
      };
      res.status(201).json(created);
    } catch (err: unknown) {
      await conn.rollback();
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        err.code === "ER_DUP_ENTRY"
      ) {
        res
          .status(409)
          .json({ error: "Passage id already exists in this system" });
        return;
      }
      next(err);
    } finally {
      conn.release();
    }
  }
);

// UPDATE an existing passage (PUT and POST)
async function updatePassageHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const conn = await pool.getConnection();
  try {
    const systemId = await getSystemId(conn, req.params.systemName);
    if (!systemId) {
      res.status(404).json({ error: "Dialogue system not found" });
      return;
    }

    const passageId = req.params.passageId;
    if (typeof passageId !== "string") {
      res.status(400).json({ error: "Invalid passage id" });
      return;
    }

    const {
      destinationId = "",
      text = "",
      choices = [],
      x = 0,
      y = 0,
    } = req.body as Partial<PassageItem>;

    const posX = Number(x) || 0;
    const posY = Number(y) || 0;

    await conn.beginTransaction();

    const [result] = await conn.query<ResultSetHeader>(
      `UPDATE passages
       SET destination_id = ?, text = ?, x = ?, y = ?
       WHERE system_id = ? AND id = ?`,
      [destinationId, text, posX, posY, systemId, passageId]
    );

    if (result.affectedRows === 0) {
      await conn.rollback();
      res.status(404).json({ error: "Passage not found" });
      return;
    }

    await replaceChoices(conn, systemId, passageId, choices);

    await conn.commit();

    const updated: PassageItem = {
      id: passageId,
      destinationId,
      text,
      choices,
      x: posX,
      y: posY,
    };
    res.json(updated);
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

router.put("/systems/:systemName/passages/:passageId", updatePassageHandler);
router.post("/systems/:systemName/passages/:passageId", updatePassageHandler);

// DELETE a passage
router.delete(
  "/systems/:systemName/passages/:passageId",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const systemId = await getSystemId(pool, req.params.systemName);
      if (!systemId) {
        res.status(404).json({ error: "Dialogue system not found" });
        return;
      }

      const [result] = await pool.query<ResultSetHeader>(
        "DELETE FROM passages WHERE system_id = ? AND id = ?",
        [systemId, req.params.passageId]
      );

      if (result.affectedRows === 0) {
        res.status(404).json({ error: "Passage not found" });
        return;
      }

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

export default router;