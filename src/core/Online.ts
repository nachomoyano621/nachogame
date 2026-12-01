import { FIREBASE } from "../firebaseConfig";
import { WORLDS } from "../config";
import { GameStats } from "../game/types";
import { todayKey } from "../game/modes";

/** Una fila del ranking mundial. */
export interface OnlineEntry {
  name: string;
  score: number;
  character: string;
  world: number;
  won: boolean;
}

interface Pending {
  path: string;
  body: unknown;
}

const PENDING_KEY = "tomigame.online.pendientes";
const TIMEOUT_MS = 7000;
/** Versión del juego que se guarda en las estadísticas. */
const VERSION = "2026-12";

const base = (): string => `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;

/** Colección del ranking de cada modo y dificultad (el desafío del día tiene uno por día). */
export function rankingCollection(mode: string, difficulty: string): string {
  return mode === "dia" ? `rk_dia_${todayKey().replace(/-/g, "")}_${difficulty}` : `rk_${mode}_${difficulty}`;
}

async function request(method: string, url: string, body?: unknown): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function readPending(): Pending[] {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) ?? "[]") as Pending[];
  } catch {
    return [];
  }
}

function writePending(list: Pending[]): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-30)));
  } catch {
    // sin almacenamiento: se pierde el envío, el juego sigue igual
  }
}

/** Manda un documento; si no hay internet, queda en espera para mandarlo después. */
async function send(path: string, body: unknown): Promise<boolean> {
  try {
    await request("PATCH", `${base()}/${path}?key=${FIREBASE.apiKey}`, body);
    return true;
  } catch {
    const list = readPending().filter((p) => p.path !== path);
    list.push({ path, body });
    writePending(list);
    return false;
  }
}

const str = (v: string): { stringValue: string } => ({ stringValue: v });
const int = (v: number): { integerValue: string } => ({ integerValue: String(Math.max(0, Math.round(v))) });

/** Ranking mundial y estadísticas en Firestore (por su API REST, sin librerías extra). */
export const Online = {
  get enabled(): boolean {
    return !!FIREBASE.apiKey && !!FIREBASE.projectId;
  },

  /** Sube (o mejora) el puntaje de esta partida en el ranking mundial. Un documento por partida. */
  async submitScore(stats: GameStats, name: string): Promise<boolean> {
    if (!Online.enabled || stats.score <= 0 || !/^[A-Z0-9]{3}$/.test(name)) {
      return false;
    }
    const mode = stats.options?.mode ?? "aventura";
    const world = stats.bossDefeated || stats.reachedBoss ? WORLDS + 1 : stats.level;
    return send(`${rankingCollection(mode, stats.difficulty)}/${stats.runId}`, {
      fields: {
        name: str(name),
        score: int(stats.score),
        character: str(stats.characterId),
        world: int(Math.min(WORLDS + 1, world)),
        won: { booleanValue: stats.bossDefeated },
        date: { timestampValue: new Date().toISOString() },
      },
    });
  },

  /** Estadística anónima de una partida (para ajustar la dificultad con datos reales). */
  async logGame(stats: GameStats, livesLost: number): Promise<boolean> {
    if (!Online.enabled) {
      return false;
    }
    const world = stats.bossDefeated || stats.reachedBoss ? WORLDS + 1 : stats.level;
    return send(`partidas/${stats.runId}-${Math.round(stats.time)}`, {
      fields: {
        mode: str(stats.options?.mode ?? "aventura"),
        difficulty: str(stats.difficulty),
        character: str(stats.characterId),
        world: int(Math.min(WORLDS + 1, world)),
        won: { booleanValue: stats.bossDefeated },
        score: int(stats.score),
        seconds: int(stats.time),
        livesLost: int(livesLost),
        twoPlayers: { booleanValue: !!stats.options?.p2Id },
        version: str(VERSION),
        date: { timestampValue: new Date().toISOString() },
      },
    });
  },

  /** Los mejores del mundo (de mayor a menor). */
  async top(mode: string, difficulty: string, limit = 10): Promise<OnlineEntry[]> {
    if (!Online.enabled) {
      return [];
    }
    const res = (await request("POST", `${base()}:runQuery?key=${FIREBASE.apiKey}`, {
      structuredQuery: {
        from: [{ collectionId: rankingCollection(mode, difficulty) }],
        orderBy: [{ field: { fieldPath: "score" }, direction: "DESCENDING" }],
        limit,
      },
    })) as { document?: { fields: Record<string, { stringValue?: string; integerValue?: string; booleanValue?: boolean }> } }[];
    return res
      .filter((r) => r.document)
      .map((r) => {
        const fl = r.document!.fields;
        return {
          name: fl.name?.stringValue ?? "???",
          score: Number(fl.score?.integerValue ?? 0),
          character: fl.character?.stringValue ?? "vikingo",
          world: Number(fl.world?.integerValue ?? 1),
          won: !!fl.won?.booleanValue,
        };
      });
  },

  /** Reintenta lo que quedó pendiente (por ejemplo, partidas jugadas sin internet). */
  async flush(): Promise<void> {
    if (!Online.enabled) {
      return;
    }
    const list = readPending();
    if (!list.length) {
      return;
    }
    const left: Pending[] = [];
    for (const p of list) {
      try {
        await request("PATCH", `${base()}/${p.path}?key=${FIREBASE.apiKey}`, p.body);
      } catch {
        left.push(p);
      }
    }
    writePending(left);
  },
};
