/**
 * Proyecto de Firebase donde se guarda el ranking mundial y las estadísticas.
 * Estos datos son públicos por diseño (van dentro del juego): lo que protege la base
 * son las reglas de seguridad de Firestore (ver firestore.rules).
 * Si están vacíos, el juego funciona igual pero sin ranking mundial.
 */
export const FIREBASE = {
  apiKey: "",
  projectId: "",
};
