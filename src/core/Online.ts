import { FIREBASE } from "../firebaseConfig";
import { WORLDS } from "../config";
import { GameStats } from "../game/types";
import { todayKey } from "../game/modes";
import { Analytics, noTrack } from "./Analytics";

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

async function request(method: string, url: string, body?: unknown, keepalive = false): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
      keepalive,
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
async function send(path: string, body: unknown, keepalive = false): Promise<boolean> {
  try {
    await request("PATCH", `${base()}/${path}?key=${FIREBASE.apiKey}`, body, keepalive);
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

const DEVICE_KEY = "tomigame.dispositivo";
const HEARTBEAT_MS = 60000;
/** Cada cuánto se suma tiempo de juego. */
const TICK_MS = 5000;
/** Sin tocar nada durante este tiempo (30 s), deja de contar (pestaña abierta pero nadie jugando). */
const IDLE_MS = 30000;

/** Identificador anónimo de este celu/compu (al azar, no dice quién es) y cuántas veces entró. */
function deviceInfo(): { id: string; visit: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? "null") as { id: string; visits: number } | null;
    const id = saved?.id ?? Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    const visits = (saved?.visits ?? 0) + 1;
    localStorage.setItem(DEVICE_KEY, JSON.stringify({ id, visits }));
    return { id, visit: visits };
  } catch {
    return { id: Math.random().toString(36).slice(2, 14), visit: 1 };
  }
}

/** La visita actual: cuánto tiempo estuvo (con la pestaña a la vista), partidas y mejor puntaje. */
const visit = {
  started: false,
  device: "",
  number: 1,
  path: "",
  start: new Date(),
  seconds: 0,
  sentSeconds: -1,
  games: 0,
  /** Partidas empezadas (las terminadas son "games"). */
  plays: 0,
  best: 0,
  /** Último toque/tecla (performance.now). */
  lastInput: 0,
};

/** Segundos jugando de verdad: pestaña a la vista y con teclas o toques en el último minuto. */
function activeSeconds(): number {
  return Math.min(86400, Math.round(visit.seconds));
}

function isActive(): boolean {
  return document.visibilityState === "visible" && performance.now() - visit.lastInput < IDLE_MS;
}

function timeZone(): string {
  try {
    return (Intl.DateTimeFormat().resolvedOptions().timeZone || "?").slice(0, 40);
  } catch {
    return "?";
  }
}

function sendVisit(closing = false): void {
  const seconds = activeSeconds();
  // sólo se manda si jugó algo desde la última vez (así una pestaña olvidada no figura "jugando ahora")
  if (!visit.started || seconds === visit.sentSeconds) {
    return;
  }
  visit.sentSeconds = seconds;
  let from = "directo";
  try {
    if (document.referrer) {
      from = new URL(document.referrer).hostname.slice(0, 60) || "directo";
    }
  } catch {
    // referrer raro: queda "directo"
  }
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  void send(
    visit.path,
    {
      fields: {
        device: str(visit.device),
        visit: int(Math.min(100000, visit.number)),
        start: { timestampValue: visit.start.toISOString() },
        last: { timestampValue: new Date().toISOString() },
        seconds: int(seconds),
        games: int(Math.min(10000, visit.games)),
        plays: int(Math.min(10000, visit.plays)),
        best: int(Math.min(500000, visit.best)),
        mobile: { booleanValue: "ontouchstart" in window || navigator.maxTouchPoints > 0 },
        installed: { booleanValue: !!standalone },
        screen: str(`${screen.width}x${screen.height}`.slice(0, 12)),
        lang: str((navigator.language || "?").slice(0, 12)),
        // zona horaria del dispositivo (ej: America/Argentina/Cordoba): de dónde juegan, sin usar la IP
        tz: str(timeZone()),
        from: str(from),
        version: str(VERSION),
      },
    },
    closing,
  );
}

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

  /** Empieza a contar la visita: quién (anónimo), cuánto tiempo está, desde dónde llegó. */
  startVisit(): void {
    if (!Online.enabled || visit.started || noTrack()) {
      return;
    }
    const d = deviceInfo();
    visit.started = true;
    visit.device = d.id;
    visit.number = d.visit;
    visit.start = new Date();
    visit.path = `visitas/${d.id}-${Date.now().toString(36)}`;
    visit.lastInput = performance.now();
    const touched = (): void => {
      visit.lastInput = performance.now();
    };
    window.addEventListener("keydown", touched, true);
    window.addEventListener("pointerdown", touched, true);
    window.addEventListener("touchstart", touched, { capture: true, passive: true });
    sendVisit();
    setInterval(() => {
      if (isActive()) {
        visit.seconds += TICK_MS / 1000;
      }
    }, TICK_MS);
    setInterval(() => sendVisit(), HEARTBEAT_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        sendVisit(true);
      }
    });
    window.addEventListener("pagehide", () => sendVisit(true));
  },

  /** Empezó una partida (aunque después cierre sin terminarla). */
  gameStarted(): void {
    if (!visit.started) {
      return;
    }
    visit.plays++;
    visit.sentSeconds = -1; // que se mande aunque todavía no haya sumado tiempo
    sendVisit();
  },

  /** Identificador anónimo del dispositivo (vacío si no se cuenta). */
  get device(): string {
    return visit.device;
  },

  /** Estadística anónima de una partida (para ajustar la dificultad con datos reales). */
  async logGame(stats: GameStats, livesLost: number): Promise<boolean> {
    const world = stats.bossDefeated || stats.reachedBoss ? WORLDS + 1 : stats.level;
    Analytics.event("game_end", {
      mode: stats.options?.mode ?? "aventura",
      difficulty: stats.difficulty,
      character: stats.characterId,
      world: Math.min(WORLDS + 1, world),
      won: stats.bossDefeated,
      score: Math.round(stats.score),
      seconds: Math.round(stats.time),
    });
    if (!Online.enabled) {
      return false;
    }
    if (visit.started) {
      visit.games++;
      visit.best = Math.max(visit.best, Math.round(stats.score));
      sendVisit();
    }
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
        device: str(visit.device || "-"),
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
