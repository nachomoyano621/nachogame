import { AnimatedSprite, Container, Graphics, Text } from "pixi.js";
import { AudioCtl } from "../core/AudioCtl";
import { DIFFICULTIES, HEIGHT, WIDTH, WORLDS } from "../config";
import { Background, LEVEL_NAMES } from "../game/Background";
import { IScene, SceneManager } from "../core/SceneManager";
import { Sfx } from "../core/Sfx";
import { Storage } from "../core/Storage";
import { CHARACTERS, CharacterDef, scaleFor } from "../game/characters";
import { TextButton } from "../ui/Button";
import { RecordsOverlay } from "../ui/RecordsOverlay";
import { AchievementsOverlay } from "../ui/AchievementsOverlay";
import { PlayMenu } from "../ui/PlayMenu";
import { Wardrobe } from "../ui/Wardrobe";
import { bank } from "../game/cosmetics";
import { GameOptions } from "../game/modes";
import { ACHIEVEMENTS, Achievements } from "../core/Achievements";
import { style } from "../ui/styles";
import { IS_ES, L } from "../core/i18n";
import { TOUCH } from "../ui/touch";
import { Keyboard } from "../utils/Keyboard";
import { GameScene } from "./GameScene";

const CARD_W = 340;
const CARD_H = 520;

class CharacterCard extends Container {
  private readonly panel = new Graphics();
  private readonly preview: AnimatedSprite;
  private readonly baseScale: number;
  private selected = false;
  private t = Math.random() * 3;
  private shakeT = 0;
  /** Todavía no se puede elegir (hay que desbloquearlo). */
  public readonly locked: boolean;
  private desc!: Text;

  constructor(public readonly def: CharacterDef) {
    super();
    this.locked = !!def.unlock && !Storage.isUnlocked(def.id);
    this.addChild(this.panel);

    const frames = def.frames();
    this.preview = new AnimatedSprite(frames, false);
    this.preview.anchor.set(0.5, 1);
    this.baseScale = scaleFor(def, frames) * 1.1;
    this.preview.scale.set(this.baseScale);
    this.preview.y = -58;
    this.preview.play();
    this.addChild(this.preview);

    const name = new Text(def.name, style({ fontSize: 32, fill: `#${def.accent.toString(16).padStart(6, "0")}`, strokeThickness: 6 }));
    name.anchor.set(0.5, 0);
    name.y = -44;
    this.addChild(name);

    const desc = new Text(this.locked ? `🔒 ${def.unlock ?? ""}` : def.desc, style({ fontSize: 22, strokeThickness: 0, wordWrap: true, wordWrapWidth: CARD_W - 50, align: "center", fill: "#eceff1" }));
    desc.anchor.set(0.5, 0);
    desc.y = 2;
    this.addChild(desc);
    this.desc = desc;
    if (this.locked) {
      // silueta negra con candado
      this.preview.tint = 0x000000;
      this.preview.alpha = 0.85;
      desc.style.fill = "#ff8a80";
      const lock = new Text("🔒", style({ fontSize: 70, strokeThickness: 0 }));
      lock.anchor.set(0.5);
      lock.position.set(0, -150);
      this.addChild(lock);
    }

    const rows: [string, number][] = [
      [L("VELOCIDAD", "SPEED"), def.stats.velocidad],
      [L("SALTO", "JUMP"), def.stats.salto],
      [L("VIDAS", "LIVES"), def.stats.vidas],
    ];
    rows.forEach(([label, value], i) => {
      const y = 100 + i * 46;
      const l = new Text(label, style({ fontSize: 22, strokeThickness: 4 }));
      l.anchor.set(0, 0.5);
      l.position.set(-CARD_W / 2 + 28, y);
      this.addChild(l);
      const pips = new Graphics();
      for (let p = 0; p < 5; p++) {
        pips.beginFill(p < value ? def.accent : 0xffffff, p < value ? 1 : 0.18);
        pips.drawRoundedRect(p * 30, -10, 25, 20, 6);
        pips.endFill();
      }
      pips.position.set(10, y);
      this.addChild(pips);
    });

    const pw = new Text((TOUCH ? "⚡ " : "⚡ E: ") + def.power.name, style({ fontSize: 21, fill: "#ffe57f", strokeThickness: 4 }));
    pw.anchor.set(0.5);
    pw.y = 232;
    this.addChild(pw);

    this.interactive = true;
    this.cursor = "pointer";
    this.draw();
  }

  /** Intentó jugar con un personaje bloqueado. */
  public deny(): void {
    this.shakeT = 0.45;
  }

  public setSelected(s: boolean): void {
    this.selected = s;
    this.draw();
  }

  private draw(): void {
    const g = this.panel;
    g.clear();
    g.lineStyle(this.selected ? 8 : 3, this.selected ? this.def.accent : 0xffffff, this.selected ? 1 : 0.4);
    g.beginFill(0x000000, this.selected ? 0.72 : 0.55);
    g.drawRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 28);
    g.endFill();
    // "piso" de la vista previa
    g.lineStyle(0);
    g.beginFill(this.def.accent, this.selected ? 0.35 : 0.15);
    g.drawEllipse(0, -58, 90, 14);
    g.endFill();
  }

  public update(dt: number): void {
    this.t += dt;
    this.preview.animationSpeed = this.selected ? 0.3 : 0.1;
    this.preview.update(dt * 60);
    const target = this.selected ? 1.06 : 0.93;
    const s = this.scale.x + (target - this.scale.x) * Math.min(1, dt * 10);
    this.scale.set(s);
    this.alpha = this.selected ? 1 : 0.8;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      this.pivot.x = Math.sin(this.t * 60) * 12 * Math.max(0, this.shakeT) * 2;
      this.desc.scale.set(1 + Math.max(0, this.shakeT) * 0.3);
    } else {
      this.pivot.x = 0;
      this.desc.scale.set(1);
    }
    this.preview.y = -58 - (this.selected ? Math.abs(Math.sin(this.t * 3)) * 18 : 0);
  }
}

export class StartScene extends Container implements IScene {
  /** Mundo tocado en la pantalla de título (se usa al abrir la pantalla de modo). */
  public static pendingWorld: number | null = null;
  private readonly cards: CharacterCard[] = [];
  private readonly diffButtons: Graphics[] = [];
  private diffIdx = 1;
  private bestText!: Text;
  private readonly title: Text;
  private selected = 0;
  private t = 0;
  private readonly bg = new Background();
  private readonly worldName: Text;
  private worldIdx = 0;
  private worldT = 0;
  /** Mundo elegido: el fondo se queda fijo en él (si no, van pasando todos). */
  private fixedWorld: number | null = null;
  /** Tabla de récords o de logros abierta encima del menú. */
  private overlay: (Container & { update(dt: number): void }) | null = null;

  constructor() {
    super();
    AudioCtl.music("select");

    // De fondo pasan los mundos del juego, uno tras otro
    this.addChild(this.bg);
    const dim = new Graphics();
    dim.beginFill(0x000000, 0.25);
    dim.drawRect(0, 0, WIDTH, HEIGHT);
    dim.endFill();
    const bands = 20;
    for (let i = 0; i < bands; i++) {
      dim.beginFill(0x000000, (i / bands) * 0.45);
      dim.drawRect(0, 300 + ((HEIGHT - 300) / bands) * i, WIDTH, (HEIGHT - 300) / bands + 1);
      dim.endFill();
    }
    this.addChild(dim);
    this.worldName = new Text("", style({ fontSize: 21, fill: "#ffe082", strokeThickness: 5 }));
    this.worldName.position.set(22, 14);
    this.addChild(this.worldName);
    if (StartScene.pendingWorld) {
      this.fixWorld(StartScene.pendingWorld);
    } else {
      this.showWorld(0);
    }

    this.title = new Text(
      "TOMI GAME",
      style({ fontSize: 150, fill: ["#fff176", "#ff6f00"], stroke: "#3e0000", strokeThickness: 16, dropShadow: true, dropShadowDistance: 8, dropShadowColor: "#000000", dropShadowAlpha: 0.6 }),
    );
    this.title.anchor.set(0.5);
    this.title.position.set(WIDTH / 2, 125);
    this.addChild(this.title);

    const sub = new Text(L("ELEGÍ TU PERSONAJE", "CHOOSE YOUR CHARACTER"), style({ fontSize: 44, strokeThickness: 7 }));
    sub.anchor.set(0.5);
    sub.position.set(WIDTH / 2, 244);
    this.addChild(sub);

    this.bestText = new Text("", style({ fontSize: 34, fill: "#ffd54f" }));
    this.bestText.anchor.set(1, 0);
    this.bestText.position.set(WIDTH - 28, 24);
    this.addChild(this.bestText);
    const top = new TextButton("🏆 TOP 5 (T)", () => this.openRecords(), { width: 270, height: 60, fontSize: 26, color: 0xd32f2f });
    top.position.set(WIDTH - 165, 112);
    this.addChild(top);
    // en inglés las palabras son más largas: letra un poco más chica y botón apenas más ancho
    const ach = new TextButton(L(`🏅 LOGROS ${Achievements.count}/${ACHIEVEMENTS.length} (L)`, `🏅 ACHIEVEMENTS ${Achievements.count}/${ACHIEVEMENTS.length} (L)`), () => this.openAchievements(), { width: IS_ES ? 330 : 360, height: 60, fontSize: IS_ES ? 24 : 19, color: 0xf9a825 });
    ach.position.set(WIDTH - 195, 190);
    this.addChild(ach);
    const ropa = new TextButton(L(`👕 ROPERO · 🪙${bank()} (R)`, `👕 WARDROBE · 🪙${bank()} (R)`), () => this.openWardrobe(), { width: 330, height: 60, fontSize: IS_ES ? 24 : 21, color: 0x8e24aa });
    ropa.position.set(190, 112);
    this.addChild(ropa);

    CHARACTERS.forEach((def, i) => {
      const card = new CharacterCard(def);
      card.position.set(WIDTH / 2 + (i - (CHARACTERS.length - 1) / 2) * 365, 548);
      card.on("pointertap", () => this.onCardTap(i));
      this.cards.push(card);
      this.addChild(card);
    });

    // selector de dificultad
    const diffLabel = new Text(TOUCH ? L("DIFICULTAD", "DIFFICULTY") : L("DIFICULTAD (↑ ↓)", "DIFFICULTY (↑ ↓)"), style({ fontSize: 24, strokeThickness: 5 }));
    diffLabel.anchor.set(1, 0.5);
    diffLabel.position.set(WIDTH / 2 - 400, 858);
    this.addChild(diffLabel);
    DIFFICULTIES.forEach((d, i) => {
      const b = new Graphics();
      b.position.set(WIDTH / 2 - 250 + i * 250, 858);
      const t = new Text(d.name, style({ fontSize: 32, strokeThickness: 6 }));
      t.anchor.set(0.5);
      b.addChild(t);
      const sub = new Text(d.desc, style({ fontSize: 16, strokeThickness: 0, fill: "#eceff1" }));
      sub.anchor.set(0.5, 0);
      sub.y = 36;
      b.addChild(sub);
      b.interactive = true;
      b.cursor = "pointer";
      b.on("pointertap", () => this.selectDiff(i));
      this.diffButtons.push(b);
      this.addChild(b);
    });

    const play = new TextButton(L("▶  JUGAR", "▶  PLAY"), () => this.start(), { width: 380, height: 74, fontSize: 40 });
    play.position.set(WIDTH / 2, 980);
    this.addChild(play);

    const help = new Text(
      TOUCH
        ? L("Tocá un personaje para elegirlo  ·  tocalo de nuevo o JUGAR para empezar  ·  Jugá con el celular acostado", "Tap a character to choose it  ·  tap it again or PLAY to start  ·  Play in landscape")
        : L("← → moverse  ·  ↑ / ESPACIO saltar (¡también en el aire!)  ·  ↓ caer rápido  ·  F disparar / cráneo  ·  E poder  ·  T récords  ·  L logros  ·  P pausa  ·  M sonido", "← → move  ·  ↑ / SPACE jump (in the air too!)  ·  ↓ drop fast  ·  F shoot / skull  ·  E power  ·  T scores  ·  L achievements  ·  P pause  ·  M sound"),
      style({ fontSize: 22, strokeThickness: 4 }),
    );
    help.anchor.set(0.5);
    help.position.set(WIDTH / 2, 1056);
    this.addChild(help);

    const idx = CHARACTERS.findIndex((c) => c.id === Storage.character);
    this.select(idx >= 0 ? idx : 0, false);
    const di = DIFFICULTIES.findIndex((d) => d.id === Storage.difficulty);
    this.selectDiff(di >= 0 ? di : 1, false);

    Keyboard.down.on("key", this.onKey, this);
  }

  private closeOverlay(): void {
    const o = this.overlay;
    if (o) {
      this.removeChild(o);
      o.destroy({ children: true });
    }
    // se suelta un ratito después: el ENTER que cerró la tabla no arranca la partida
    setTimeout(() => (this.overlay = null), 250);
  }

  private openRecords(): void {
    if (this.overlay) {
      return;
    }
    this.overlay = new RecordsOverlay({ difficulty: DIFFICULTIES[this.diffIdx].id, switchable: true, onClose: () => this.closeOverlay() });
    this.addChild(this.overlay);
  }

  private openWardrobe(): void {
    if (this.overlay) {
      return;
    }
    const def = CHARACTERS[this.selected];
    // se recuerda lo elegido (al cerrar se rearma el menú con las monedas al día)
    if (!this.cards[this.selected].locked) Storage.setCharacter(def.id);
    Storage.setDifficulty(DIFFICULTIES[this.diffIdx].id);
    this.overlay = new Wardrobe(this.cards[this.selected].locked ? CHARACTERS[0] : def, () => {
      this.closeOverlay();
      // el botón muestra las monedas que quedan
      SceneManager.change(new StartScene());
    });
    this.addChild(this.overlay);
  }

  private openAchievements(): void {
    if (this.overlay) {
      return;
    }
    this.overlay = new AchievementsOverlay(() => this.closeOverlay());
    this.addChild(this.overlay);
  }

  private onKey(code: string): void {
    if (this.overlay) {
      return;
    }
    if (code === "KeyT") {
      this.openRecords();
    } else if (code === "KeyL") {
      this.openAchievements();
    } else if (code === "KeyR") {
      this.openWardrobe();
    } else if (code === "ArrowLeft" || code === "KeyA") {
      this.select(this.selected - 1);
    } else if (code === "ArrowRight" || code === "KeyD") {
      this.select(this.selected + 1);
    } else if (code === "ArrowUp" || code === "KeyW") {
      this.selectDiff(this.diffIdx - 1);
    } else if (code === "ArrowDown" || code === "KeyS") {
      this.selectDiff(this.diffIdx + 1);
    } else if (code === "Digit1" || code === "Digit2" || code === "Digit3") {
      this.selectDiff(Number(code.slice(-1)) - 1);
    } else if (code === "Enter" || code === "Space" || code === "NumpadEnter") {
      this.start();
    }
  }

  private onCardTap(i: number): void {
    if (i === this.selected) {
      this.start();
    } else {
      this.select(i);
    }
  }

  private select(i: number, sound = true): void {
    const n = this.cards.length;
    this.selected = ((i % n) + n) % n;
    this.cards.forEach((c, k) => c.setSelected(k === this.selected));
    if (sound) {
      Sfx.click();
    }
  }

  private selectDiff(i: number, sound = true): void {
    this.diffIdx = Math.max(0, Math.min(DIFFICULTIES.length - 1, i));
    this.diffButtons.forEach((b, k) => {
      const d = DIFFICULTIES[k];
      const on = k === this.diffIdx;
      b.clear();
      b.lineStyle(on ? 5 : 3, on ? 0xffffff : d.color, on ? 1 : 0.7);
      b.beginFill(on ? d.color : 0x000000, on ? 1 : 0.55);
      b.drawRoundedRect(-110, -30, 220, 60, 18);
      b.endFill();
      b.scale.set(on ? 1.08 : 1);
    });
    const d = DIFFICULTIES[this.diffIdx];
    this.bestText.text = L(`RÉCORD ${d.name}: ${Storage.bestFor(d.id)}`, `BEST ${d.name}: ${Storage.bestFor(d.id)}`);
    if (sound) {
      Sfx.click();
    }
  }

  private start(): void {
    const def = CHARACTERS[this.selected];
    if (this.cards[this.selected].locked) {
      this.cards[this.selected].deny();
      Sfx.hurt();
      return;
    }
    const diff = DIFFICULTIES[this.diffIdx];
    Storage.setCharacter(def.id);
    Storage.setDifficulty(diff.id);
    if (this.overlay) {
      return;
    }
    // ¿cómo querés jugar? (aventura / sin fin / desafío del día, mundo y jugadores)
    const startWorld = StartScene.pendingWorld ?? this.fixedWorld ?? 1;
    StartScene.pendingWorld = null;
    this.overlay = new PlayMenu({
      p1Id: def.id,
      difficulty: diff.id,
      startWorld,
      onWorldChange: (w: number) => this.fixWorld(w),
      onStart: (o: GameOptions) => SceneManager.change(new GameScene(def, diff, undefined, o)),
      onClose: () => this.closeOverlay(),
    });
    this.addChild(this.overlay);
  }

  /** Cambia el mundo que se ve de fondo en el menú. */
/** Deja el fondo quieto en el mundo elegido (1..WORLDS). */
  private fixWorld(w: number): void {
    this.fixedWorld = w;
    this.showWorld(w - 1);
  }

  private showWorld(i: number): void {
    this.worldIdx = i % WORLDS;
    this.bg.setTheme(this.worldIdx, 1.2);
    this.worldName.text = L(`MUNDO ${this.worldIdx + 1}: ${LEVEL_NAMES[this.worldIdx]}`, `WORLD ${this.worldIdx + 1}: ${LEVEL_NAMES[this.worldIdx]}`);
  }

  public update(dtMS: number): void {
    const dt = dtMS / 1000;
    this.t += dt;
    if (this.overlay && !this.overlay.destroyed) {
      this.overlay.update(dt);
    }
    this.bg.update(dt, 240);
    this.worldT += dt;
    if (this.fixedWorld === null && this.worldT >= 4) {
      this.worldT = 0;
      this.showWorld(this.worldIdx + 1);
    }
    this.title.scale.set(1 + Math.sin(this.t * 2.2) * 0.025);
    this.title.rotation = Math.sin(this.t * 1.3) * 0.015;
    for (const c of this.cards) {
      c.update(dt);
    }
  }

  public onExit(): void {
    Keyboard.down.off("key", this.onKey, this);
  }
}
