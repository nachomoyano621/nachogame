/**
 * Proyecto de Firebase donde se guarda el ranking mundial y las estadísticas.
 * Estos datos son públicos por diseño (van dentro del juego): lo que protege la base
 * son las reglas de seguridad de Firestore (ver firestore.rules).
 * Si están vacíos, el juego funciona igual pero sin ranking mundial ni estadísticas.
 */
export const FIREBASE = {
  apiKey: "AIzaSyDRXMz0zhBB7knHT7OOG8bGVW6BImtvCGo",
  projectId: "tomi-game",
  /** Google Analytics (personas, tiempo de juego, país/ciudad, celu o compu). Ej: "G-XXXXXXX". */
  measurementId: "G-MPX0KLCC3F",
};
