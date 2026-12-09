import { Portal } from "../core/Portal";

/** true en celulares/tablets: cambia textos de teclado por indicaciones táctiles. */
export const TOUCH = typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);

/**
 * Saca las teclas entre paréntesis de un texto ("JUGAR (ENTER)" → "JUGAR") en pantallas táctiles.
 * En los portales también saca "(ESC)": ahí Esc sale de pantalla completa, así que no se anuncia
 * (sigue andando como atajo y el botón se toca igual).
 */
export function keyless(text: string): string {
  if (TOUCH) {
    return text.replace(/\s*\((?:ENTER|ESC|R|C|T|L|F|E|S)\)/g, "");
  }
  return Portal.embedded ? text.replace(/\s*\(ESC\)/g, "") : text;
}
