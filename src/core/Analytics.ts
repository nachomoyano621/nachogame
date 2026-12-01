import { FIREBASE } from "../firebaseConfig";

type Gtag = (...args: unknown[]) => void;
let gtag: Gtag | null = null;

/**
 * Google Analytics (por medio del proyecto de Firebase): cuenta personas, visitas, tiempo
 * de juego, país/ciudad aproximados y tipo de dispositivo. No guarda la IP.
 * Sólo en el juego publicado (las pruebas locales no ensucian los números).
 */
export const Analytics = {
  init(production: boolean): void {
    const id = FIREBASE.measurementId;
    if (!production || !id || noTrack()) {
      return;
    }
    const w = window as unknown as { dataLayer: unknown[] };
    w.dataLayer = w.dataLayer || [];
    gtag = function (): void {
      // gtag necesita el objeto "arguments" tal cual
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer.push(arguments);
    };
    gtag("js", new Date());
    gtag("config", id);
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(s);
  },

  /** Evento propio (ej: fin de partida con su puntaje). */
  event(name: string, params: Record<string, string | number | boolean>): void {
    gtag?.("event", name, params);
  },
};

/** ?notrack en la dirección (o haberlo usado una vez) deja de contar este dispositivo. */
export function noTrack(): boolean {
  try {
    if (new URLSearchParams(window.location.search).has("notrack")) {
      localStorage.setItem("tomigame.notrack", "1");
    }
    return localStorage.getItem("tomigame.notrack") === "1";
  } catch {
    return false;
  }
}
