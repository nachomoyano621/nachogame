import { WEAPONS } from "../game/weapons";
import { L } from "./i18n";
import { Storage } from "./Storage";

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  /** Logro por contador acumulado: clave del contador y meta. */
  counter?: string;
  target?: number;
}

/** Contador especial: armas distintas compradas (se calcula). */
const ARMERO = "armero";

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "pasos", name: L("PRIMEROS PASOS", "FIRST STEPS"), desc: L("Pasá por tu primer portal", "Go through your first portal"), icon: "🌀" },
  { id: "aplastador", name: L("APLASTADOR", "STOMPER"), desc: L("Aplastá 50 monstruos saltándoles encima", "Stomp 50 monsters by jumping on them"), icon: "👟", counter: "stomps", target: 50 },
  { id: "craneo", name: L("CRANEAZO", "SKULL TOSSER"), desc: L("Lanzá 10 cráneos", "Throw 10 skulls"), icon: "💀", counter: "skulls", target: 10 },
  { id: "gatillo", name: L("GATILLO FÁCIL", "TRIGGER HAPPY"), desc: L("Volteá 100 monstruos a los tiros", "Shoot down 100 monsters"), icon: "🔫", counter: "shotKills", target: 100 },
  { id: "kaboom", name: "KABOOM", desc: L("Volteá 3 monstruos con un solo bazookazo", "Take down 3 monsters with one bazooka shot"), icon: "💥" },
  { id: "monedas", name: L("COLECCIONISTA", "COLLECTOR"), desc: L("Juntá 1000 monedas en total", "Collect 1000 coins in total"), icon: "🪙", counter: "coins", target: 1000 },
  { id: "ahorro", name: L("AHORRISTA", "SAVER"), desc: L("Tené 150 monedas en la billetera", "Have 150 coins in your wallet"), icon: "💰" },
  { id: ARMERO, name: L("ARMERO", "GUNSMITH"), desc: L("Comprá las 5 armas de la armería", "Buy all 5 weapons in the armory"), icon: "🛒", counter: ARMERO, target: WEAPONS.length },
  { id: "cazajefes", name: L("CAZAJEFES", "BOSS HUNTER"), desc: L("Vencé a 10 jefes en total", "Defeat 10 bosses in total"), icon: "👑", counter: "bosses", target: 10 },
  { id: "campeon", name: L("CAMPEÓN", "CHAMPION"), desc: L("Vencé al DINO-X", "Defeat DINO-X"), icon: "🏆" },
  { id: "intocable", name: L("INTOCABLE", "UNTOUCHABLE"), desc: L("Ganá sin perder ni una vida ni usar fichas", "Win without losing a life or using tokens"), icon: "🛡️" },
  { id: "leyenda", name: L("LEYENDA", "LEGEND"), desc: L("Ganá en DIFÍCIL", "Win on HARD"), icon: "🔥" },
];

type Listener = (def: AchievementDef) => void;
const listeners: Listener[] = [];

function counterValue(key: string): number {
  if (key === ARMERO) {
    return WEAPONS.filter((w) => Storage.counter(`w_${w.id}`) > 0).length;
  }
  return Storage.counter(key);
}

/** Logros: se guardan en el navegador y avisan al conseguirse. */
export const Achievements = {
  has(id: string): boolean {
    return Storage.achievements.includes(id);
  },

  get count(): number {
    return ACHIEVEMENTS.filter((a) => Achievements.has(a.id)).length;
  },

  /** Avisos (el HUD muestra un cartelito). Devuelve la función para desuscribirse. */
  onUnlock(fn: Listener): () => void {
    listeners.push(fn);
    return () => {
      const i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  },

  unlock(id: string): void {
    if (Achievements.has(id)) {
      return;
    }
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) {
      return;
    }
    Storage.setAchievements([...Storage.achievements, id]);
    for (const fn of [...listeners]) fn(def);
  },

  /** Suma a un contador y desbloquea los logros que lleguen a la meta. */
  add(counter: string, n = 1): void {
    Storage.addCounter(counter, n);
    for (const a of ACHIEVEMENTS) {
      if (a.counter && a.target && !Achievements.has(a.id) && counterValue(a.counter) >= a.target) {
        Achievements.unlock(a.id);
      }
    }
  },

  /** [actual, meta] para la barra de progreso (null si no es por contador). */
  progress(def: AchievementDef): [number, number] | null {
    if (!def.counter || !def.target) {
      return null;
    }
    return [Math.min(def.target, counterValue(def.counter)), def.target];
  },
};
