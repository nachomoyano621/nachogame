/**
 * Versión para portales de juegos (CrazyGames). Se activa sólo en el build `npm run build:crazy`
 * (process.env.PORTAL = "crazygames"); en GitHub Pages todo esto queda apagado y el juego no cambia.
 *
 * Usa el SDK v3 de CrazyGames (el <script> lo agrega index.ejs en ese build):
 * - gameplayStart/gameplayStop: cuándo se está jugando (pausas, menús y fin de partida = stop).
 * - requestAd("midgame"): aviso entre partidas; el juego se pausa y se silencia mientras dura.
 * - happytime: festejo cuando se gana.
 * - settings.muteAudio: si CrazyGames pide silencio, manda sobre el botón de sonido del juego.
 * Si el SDK no está (otro dominio, adblock, sin internet) todas las llamadas no hacen nada.
 */
declare const process: { env: { PORTAL?: string } };

interface CgSettings {
  muteAudio?: boolean;
}

/** Igual que localStorage, pero guardado en la cuenta de CrazyGames del jugador. */
export interface CgData {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

interface CgSdk {
  init: () => Promise<void>;
  environment: "uninitialized" | "local" | "crazygames" | "disabled";
  game: {
    gameplayStart: () => void;
    gameplayStop: () => void;
    loadingStart: () => void;
    loadingStop: () => void;
    happytime: () => void;
    settings?: CgSettings;
    addSettingsChangeListener?: (fn: (s: CgSettings) => void) => void;
  };
  data?: CgData;
  ad: {
    requestAd: (type: "midgame" | "rewarded", cb: { adStarted?: () => void; adFinished?: () => void; adError?: (e: { code: string; message: string }) => void }) => void;
  };
}

const NAME = process.env.PORTAL || "";

let sdk: CgSdk | null = null;
let playing = false;
let adOn = false;
const muteListeners: ((muted: boolean) => void)[] = [];
const pauseListeners: ((paused: boolean) => void)[] = [];

function ready(): CgSdk | null {
  return sdk && (sdk.environment === "crazygames" || sdk.environment === "local") ? sdk : null;
}

function safe(fn: () => void): void {
  try {
    fn();
  } catch {
    // el SDK nunca debe romper el juego
  }
}

export const Portal = {
  /** Es el build para portales (esconde instalar, pantalla completa propia, links y compartir). */
  embedded: NAME !== "",
  name: NAME,

  /** Guardado de progreso de CrazyGames (Data Module); null fuera del portal o si el SDK no está. */
  data(): CgData | null {
    return ready()?.data ?? null;
  },

  /** Arranca el SDK. Nunca falla: si no está, el juego sigue sin publicidad. */
  async init(): Promise<void> {
    if (!Portal.embedded) {
      return;
    }
    const w = window as unknown as { CrazyGames?: { SDK?: CgSdk } };
    const s = w.CrazyGames?.SDK;
    if (!s) {
      return;
    }
    try {
      await s.init();
      sdk = s;
    } catch {
      sdk = null;
      return;
    }
    const r = ready();
    if (!r) {
      return;
    }
    safe(() => r.game.loadingStart());
    const settings = r.game.settings;
    if (settings?.muteAudio) {
      muteListeners.forEach((fn) => fn(true));
    }
    safe(() =>
      r.game.addSettingsChangeListener?.((st) => {
        if (typeof st.muteAudio === "boolean") {
          muteListeners.forEach((fn) => fn(!!st.muteAudio));
        }
      }),
    );
  },

  /** Terminó la carga (texturas y música listas). */
  loaded(): void {
    const r = ready();
    if (r) {
      safe(() => r.game.loadingStop());
    }
  },

  /** CrazyGames pide silencio (o lo saca): el juego lo respeta. */
  get forcedMute(): boolean {
    return !!ready()?.game.settings?.muteAudio;
  },
  onMute(fn: (muted: boolean) => void): void {
    muteListeners.push(fn);
  },
  /** Para pausar el juego y la música mientras se ve un aviso. */
  onAdPause(fn: (paused: boolean) => void): void {
    pauseListeners.push(fn);
  },

  /** Se está jugando (partida en curso, sin pausa). */
  gameplayStart(): void {
    const r = ready();
    if (r && !playing && !adOn) {
      playing = true;
      safe(() => r.game.gameplayStart());
    }
  },
  /** Pausa, menú, fin de partida. */
  gameplayStop(): void {
    const r = ready();
    if (r && playing) {
      playing = false;
      safe(() => r.game.gameplayStop());
    }
  },

  /** Festejo (ganar el juego, vencer al DINO-X). */
  happytime(): void {
    const r = ready();
    if (r) {
      safe(() => r.game.happytime());
    }
  },

  /**
   * Aviso entre partidas. `done` se llama siempre (haya aviso o no), cuando el juego puede seguir.
   * CrazyGames decide si hay aviso (como mucho uno cada ~3 minutos).
   */
  midgameAd(done: () => void): void {
    const r = ready();
    if (!r || adOn) {
      done();
      return;
    }
    let finished = false;
    const end = (): void => {
      if (finished) {
        return;
      }
      finished = true;
      if (adOn) {
        adOn = false;
        pauseListeners.forEach((fn) => fn(false));
      }
      done();
    };
    Portal.gameplayStop();
    try {
      r.ad.requestAd("midgame", {
        adStarted: () => {
          adOn = true;
          pauseListeners.forEach((fn) => fn(true));
        },
        adFinished: end,
        adError: end,
      });
    } catch {
      end();
    }
  },
};
