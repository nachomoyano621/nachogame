/**
 * Idioma del juego: español para quien tenga el navegador en español, inglés para el resto
 * (CrazyGames exige inglés). Se puede forzar con ?lang=es o ?lang=en (queda recordado).
 *
 * Uso: `L("Texto en español", "English text")`. Los textos quedan juntos en el código,
 * así al cambiar uno se ve el otro. Para textos con datos: L(`Tenés ${n}`, `You have ${n}`).
 */
export type Lang = "es" | "en";

function detect(): Lang {
  try {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (q === "es" || q === "en") {
      localStorage.setItem("tomigame.lang", q);
      return q;
    }
    const saved = localStorage.getItem("tomigame.lang");
    if (saved === "es" || saved === "en") {
      return saved;
    }
  } catch {
    // sin localStorage: sigue con el idioma del navegador
  }
  const langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "en"]).map((l) => l.toLowerCase());
  return langs[0].startsWith("es") ? "es" : "en";
}

export const LANG: Lang = typeof window === "undefined" ? "es" : detect();

export const IS_ES = LANG === "es";

/** Devuelve el texto en el idioma del jugador. */
export function L(es: string, en: string): string {
  return IS_ES ? es : en;
}
