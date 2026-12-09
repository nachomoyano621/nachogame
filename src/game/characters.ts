import { Texture } from "pixi.js";
import { Art } from "../art/ProceduralArt";
import { L } from "../core/i18n";

export type CharacterId = "vikingo" | "ninja" | "robot" | "astro" | "rojinegro";

export type PowerId = "grito" | "estrellas" | "escudo" | "turbo" | "pelotazo";

export interface SpecialPower {
  id: PowerId;
  name: string;
  /** Segundos de recarga. */
  cooldown: number;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  desc: string;
  /** Velocidad horizontal (px/s). */
  speed: number;
  /** Velocidad inicial de salto (px/s). */
  jump: number;
  /** Saltos totales antes de tocar el piso (2 = doble salto). */
  maxJumps: number;
  lives: number;
  startShield: boolean;
  /** Mantener el salto apretado mientras cae = planear. */
  glide?: boolean;
  /** Alto en pantalla (px). */
  height: number;
  hitbox: { w: number; h: number };
  /** true = frames de "corrida" que se frenan en idle; false = animación continua. */
  runCycle: boolean;
  accent: number;
  stats: { velocidad: number; salto: number; vidas: number };
  frames: () => Texture[];
  /** Poder especial (tecla E). */
  power: SpecialPower;
  /** Si está, hay que desbloquearlo: texto de cómo hacerlo. */
  unlock?: string;
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: "vikingo",
    name: L("TOMI EL VIKINGO", "TOMI THE VIKING"),
    power: { id: "grito", name: L("GRITO VIKINGO", "VIKING ROAR"), cooldown: 12 },
    desc: L("El clásico. Equilibrado, doble salto y 3 vidas.", "The classic. Balanced, double jump and 3 lives."),
    speed: 420,
    jump: 1050,
    maxJumps: 2,
    lives: 3,
    startShield: false,
    height: 175,
    hitbox: { w: 70, h: 130 },
    runCycle: false,
    accent: 0xff7043,
    stats: { velocidad: 3, salto: 3, vidas: 3 },
    frames: () => Array.from({ length: 10 }, (_, i) => Texture.from(`hombre${i + 1}`)),
  },
  {
    id: "ninja",
    name: "NACHO NINJA",
    power: { id: "estrellas", name: L("ESTRELLAS NINJA", "NINJA STARS"), cooldown: 3.5 },
    desc: L("Rapidísimo y con TRIPLE salto. Pero sólo 2 vidas.", "Super fast with a TRIPLE jump. But only 2 lives."),
    speed: 540,
    jump: 1000,
    maxJumps: 3,
    lives: 2,
    startShield: false,
    height: 165,
    hitbox: { w: 54, h: 120 },
    runCycle: true,
    accent: 0xe63946,
    stats: { velocidad: 5, salto: 5, vidas: 2 },
    frames: () => Art.ninja,
  },
  {
    id: "robot",
    name: "ROBO-TOMI",
    power: { id: "escudo", name: L("ESCUDO RÁPIDO", "QUICK SHIELD"), cooldown: 16 },
    desc: L("Lento pero blindado: 4 vidas y arranca con escudo.", "Slow but armored: 4 lives and starts with a shield."),
    speed: 350,
    jump: 980,
    maxJumps: 2,
    lives: 4,
    startShield: true,
    height: 168,
    hitbox: { w: 76, h: 125 },
    runCycle: true,
    accent: 0x00e5ff,
    stats: { velocidad: 2, salto: 2, vidas: 4 },
    frames: () => Art.robot,
  },
  {
    id: "astro",
    name: L("CAPITÁN ASTRO", "CAPTAIN ASTRO"),
    power: { id: "turbo", name: "TURBO", cooldown: 12 },
    desc: L("Mantené el salto en el aire para PLANEAR con su mochila cohete.", "Hold jump in the air to GLIDE with his jetpack."),
    speed: 420,
    jump: 1040,
    maxJumps: 2,
    lives: 3,
    startShield: false,
    glide: true,
    height: 170,
    hitbox: { w: 64, h: 128 },
    runCycle: true,
    accent: 0xffab40,
    stats: { velocidad: 3, salto: 4, vidas: 3 },
    frames: () => Art.astro,
  },
  {
    id: "rojinegro",
    name: L("TOMI ROJINEGRO", "TOMI RED-BLACK"),
    power: { id: "pelotazo", name: L("PELOTAZO", "POWER KICK"), cooldown: 5 },
    desc: L("El premio por vencer al DINO-X: rápido, salta alto y tiene 4 vidas.", "The reward for beating DINO-X: fast, jumps high and has 4 lives."),
    speed: 480,
    jump: 1090,
    maxJumps: 2,
    lives: 4,
    startShield: false,
    height: 172,
    hitbox: { w: 62, h: 126 },
    runCycle: true,
    accent: 0xff1744,
    stats: { velocidad: 4, salto: 4, vidas: 4 },
    frames: () => Art.rojinegro,
    unlock: L("Ganale al DINO-X para desbloquearlo", "Beat DINO-X to unlock him"),
  },
];

export function getCharacter(id: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

/** Escala para que el frame más alto mida `height` px. */
export function scaleFor(def: CharacterDef, frames: Texture[]): number {
  const maxH = Math.max(...frames.map((t) => t.height));
  return def.height / maxH;
}
