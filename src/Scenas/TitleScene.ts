import { AnimatedSprite, Container, Graphics, Rectangle, Sprite, Text, Texture, TilingSprite } from "pixi.js";
import { AudioCtl } from "../core/AudioCtl";
import { Art } from "../art/ProceduralArt";
import { WArt } from "../art/WorldArt";
import { HEIGHT, WIDTH, WORLDS, getDifficulty } from "../config";
import { Storage } from "../core/Storage";
import { IScene, SceneManager } from "../core/SceneManager";
import { Sfx } from "../core/Sfx";
import { Background, LEVEL_NAMES } from "../game/Background";
import { CHARACTERS, getCharacter } from "../game/characters";
import { START_CREDITS } from "../game/types";
import { Effects } from "../game/Effects";
import { style } from "../ui/styles";
import { TOUCH } from "../ui/touch";
import { Install } from "../core/Install";
import { L } from "../core/i18n";
import { TextButton } from "../ui/Button";
import { Keyboard } from "../utils/Keyboard";
import { GameScene } from "./GameScene";
import { StartScene } from "./StartScene";
import { Portal } from "../core/Portal";

const STRIPE = 140;
const PARADE_Y = 985;

/** Miniaturas de los mundos (se generan una sola vez). */
let thumbs: Texture[] | null = null;

function worldThumbs(): Texture[] {
  if (!thumbs) {
    const bg = new Background();
    thumbs = Array.from({ length: WORLDS }, (_, i) => bg.snapshot(SceneManager.renderer, i, 0.22));
    bg.destroy({ children: true });
  }
  return thumbs;
}

const PARADE_SPEED = 230;

interface Runner {
  spr: AnimatedSprite;
  shadow: Graphics;
  /** Altura de vuelo (murciélago); 0 = corre por el piso. */
  fly: number;
  hero: boolean;
  vy: number;
  hopT: number;
}

/**
 * Pantalla de título: TOMI GAME en rojo y negro (colores de Colón), los 7 mundos,
 * los personajes corriendo perseguidos por monstruos y "PRESIONÁ ENTER".
 */
export class TitleScene extends Container implements IScene {
  private readonly stripes = new Container();
  private readonly cards: Container[] = [];
  private readonly runners: Runner[] = [];
  private readonly dust = new Effects();
  private readonly ground: TilingSprite;
  private readonly title = new Container();
  private readonly press: Text;
  private t = 0;
  private ready = 0.4;

  constructor() {
    super();
    AudioCtl.music("title");

    // fondo de franjas diagonales rojinegras que se desplazan
    const g = new Graphics();
    for (let x = -HEIGHT - STRIPE * 2; x < WIDTH + STRIPE * 2; x += STRIPE) {
      g.beginFill(Math.round(x / STRIPE) % 2 === 0 ? 0xb71c1c : 0x121212);
      g.drawPolygon([x, 0, x + STRIPE, 0, x + STRIPE + HEIGHT, HEIGHT, x + HEIGHT, HEIGHT]);
      g.endFill();
    }
    this.stripes.addChild(g);
    this.addChild(this.stripes);
    const shade = new Graphics();
    shade.beginFill(0x000000, 0.45);
    shade.drawRect(0, 0, WIDTH, HEIGHT);
    shade.endFill();
    shade.beginFill(0x000000, 0.35);
    shade.drawEllipse(WIDTH / 2, 170, 900, 170);
    shade.endFill();
    this.addChild(shade);

    // TÍTULO: "TOMI" rojo y "GAME" negro, con escudos a los costados
    const tomi = new Text("TOMI", style({ fontSize: 200, fill: ["#ff5252", "#d50000", "#8e0000"], stroke: "#000000", strokeThickness: 20, dropShadow: true, dropShadowColor: "#ffffff", dropShadowBlur: 12, dropShadowDistance: 0, dropShadowAlpha: 0.6 }));
    const game = new Text("GAME", style({ fontSize: 200, fill: ["#3a3a3a", "#000000"], stroke: "#e53935", strokeThickness: 20, dropShadow: true, dropShadowColor: "#ffffff", dropShadowBlur: 12, dropShadowDistance: 0, dropShadowAlpha: 0.6 }));
    tomi.anchor.set(1, 0.5);
    game.anchor.set(0, 0.5);
    tomi.x = -20;
    game.x = 20;
    this.title.addChild(tomi, game);
    for (const side of [-1, 1]) {
      const shield = new Sprite(Art.iconShield);
      shield.anchor.set(0.5);
      shield.scale.set(1.5);
      shield.position.set(side * (Math.max(tomi.width, game.width) + 110), 6);
      this.title.addChild(shield);
    }
    this.title.position.set(WIDTH / 2, 160);
    this.addChild(this.title);

    const sub = new Text(L(`¡Recorré ${WORLDS} mundos, juntá monedas y vencé a ${WORLDS + 1} jefes!`, `Explore ${WORLDS} worlds, collect coins and beat ${WORLDS + 1} bosses!`), style({ fontSize: 46, fill: "#ffffff", strokeThickness: 8 }));
    sub.anchor.set(0.5);
    sub.position.set(WIDTH / 2, 305);
    this.addChild(sub);

    // tarjetas de los 7 mundos
    const tex = worldThumbs();
    const cw = 212;
    const gap = 13;
    const x0 = (WIDTH - (WORLDS * cw + (WORLDS - 1) * gap)) / 2;
    tex.forEach((tx, i) => {
      const c = new Container();
      const frame = new Graphics();
      frame.lineStyle(5, i % 2 === 0 ? 0xe53935 : 0xffffff);
      frame.beginFill(0x000000);
      frame.drawRoundedRect(-4, -4, cw + 8, 138, 12);
      frame.endFill();
      const img = new Sprite(tx);
      img.width = cw;
      img.height = 130;
      const badge = new Graphics();
      badge.lineStyle(3, 0xffffff);
      badge.beginFill(0xd50000);
      badge.drawCircle(18, 18, 20);
      badge.endFill();
      const num = new Text(`${i + 1}`, style({ fontSize: 26, strokeThickness: 4 }));
      num.anchor.set(0.5);
      num.position.set(18, 18);
      const name = new Text(LEVEL_NAMES[i], style({ fontSize: 18, strokeThickness: 5, wordWrap: true, wordWrapWidth: cw, align: "center" }));
      name.anchor.set(0.5, 0);
      name.position.set(cw / 2, 142);
      c.addChild(frame, img, badge, num, name);
      c.position.set(x0 + i * (cw + gap), 400);
      // tocar un mundo: vas a elegir personaje y después arrancás en ese mundo
      c.interactive = true;
      c.cursor = "pointer";
      c.hitArea = new Rectangle(-4, -4, cw + 8, 190);
      c.on("pointertap", (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        StartScene.pendingWorld = i + 1;
        this.go();
      });
      this.cards.push(c);
      this.addChild(c);
    });

    // jefe final
    const boss = new Text(L("…y al final, el DINO-X en el LABORATORIO SECRETO", "…and in the end, DINO-X in the SECRET LAB"), style({ fontSize: 30, fill: "#b2ff59", strokeThickness: 6 }));
    boss.anchor.set(0.5);
    boss.position.set(WIDTH / 2, 625);
    this.addChild(boss);

    this.press = new Text(TOUCH ? L("TOCÁ  LA  PANTALLA  PARA  EMPEZAR", "TAP  THE  SCREEN  TO  START") : L("PRESIONÁ  ENTER  PARA  EMPEZAR", "PRESS  ENTER  TO  START"), style({ fontSize: 58, fill: ["#ffffff", "#ffcdd2"], stroke: "#b71c1c", strokeThickness: 10 }));
    this.press.anchor.set(0.5);
    this.press.position.set(WIDTH / 2, 730);
    this.addChild(this.press);

    // partida guardada para CONTINUAR (después de un Game Over con fichas)
    const run = Storage.run;
    if (run && run.credits > 0) {
      const fichas = "●".repeat(run.credits) + "○".repeat(Math.max(0, START_CREDITS - run.credits));
      const where = run.lab ? L("LABORATORIO", "LAB") : L(`MUNDO ${run.world}`, `WORLD ${run.world}`);
      const cont = new Text(`${TOUCH ? L("▶ TOCÁ ACÁ PARA CONTINUAR", "▶ TAP HERE TO CONTINUE") : L("C: CONTINUAR", "C: CONTINUE")}  ·  ${where}  ·  ${L("FICHAS", "TOKENS")} ${fichas}`, style({ fontSize: 36, fill: "#b9f6ca", strokeThickness: 7 }));
      cont.anchor.set(0.5);
      cont.position.set(WIDTH / 2, 795);
      cont.interactive = true;
      cont.cursor = "pointer";
      cont.on("pointertap", (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        this.continueRun();
      });
      this.addChild(cont);
    }

    // piso rojinegro (damero que se desplaza) con línea blanca arriba
    const tileG = new Graphics();
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        tileG.beginFill((row + col) % 2 === 0 ? 0xb71c1c : 0x121212);
        tileG.drawRect(col * 60, row * 50, 60, 50);
        tileG.endFill();
      }
    }
    const tileTex = SceneManager.renderer.generateTexture(tileG, { region: new Rectangle(0, 0, 120, 100), resolution: 1 });
    tileG.destroy();
    this.ground = new TilingSprite(tileTex, WIDTH, HEIGHT - PARADE_Y);
    this.ground.y = PARADE_Y;
    this.addChild(this.ground);
    const edge = new Graphics();
    edge.beginFill(0xffffff, 0.85);
    edge.drawRect(0, PARADE_Y - 3, WIDTH, 6);
    edge.endFill();
    this.addChild(edge);
    this.addChild(this.dust);

    // desfile: los héroes adelante, saltando; atrás los monstruos de todos los mundos persiguiéndolos.
    // `facesLeft`: el dibujo original mira a la izquierda y hay que darlo vuelta para que corra a la derecha.
    const add = (frames: Texture[], height: number, x: number, o: { facesLeft?: boolean; fly?: number; hero?: boolean } = {}): void => {
      const shadow = new Graphics();
      shadow.beginFill(0x000000, 0.35);
      shadow.drawEllipse(0, 0, height * 0.32, 9);
      shadow.endFill();
      shadow.position.set(x, PARADE_Y + 2);
      this.addChild(shadow);
      const spr = new AnimatedSprite(frames, false);
      spr.anchor.set(0.5, 1);
      const k = height / Math.max(...frames.map((f) => f.height));
      spr.scale.set(o.facesLeft ? -k : k, k);
      spr.animationSpeed = o.hero ? 0.3 : 0.2;
      spr.play();
      spr.position.set(x, PARADE_Y);
      this.addChild(spr);
      this.runners.push({ spr, shadow, fly: o.fly ?? 0, hero: !!o.hero, vy: 0, hopT: Math.random() * 1.5 });
    };
    CHARACTERS.filter((c) => !c.unlock || Storage.isUnlocked(c.id)).forEach((def, i) => add(def.frames(), def.height, 1160 - i * 165, { hero: true }));
    add([Texture.from("dino1"), Texture.from("dino2")], 165, 330);
    add(WArt.scorpion, 80, 160, { facesLeft: true });
    add(WArt.crab, 76, 30);
    add(Art.bat, 64, -90, { fly: 120 });
    add(WArt.salamander, 70, -230, { facesLeft: true });
    add(WArt.alien, 115, -370);
    add(WArt.brickMonster, 95, -500);

    // instalar como app (cuando el navegador lo permite)
    this.installBtn = new TextButton(L("📲 INSTALAR", "📲 INSTALL"), () => void Install.prompt(), { width: 280, height: 60, fontSize: 26, color: 0x2e7d32 });
    this.installBtn.position.set(WIDTH - 170, 44);
    this.installBtn.on("pointertap", (e: { stopPropagation: () => void }) => e.stopPropagation());
    this.addChild(this.installBtn);
    this.iosHint = new Text(L("📲 Instalalo: Compartir → Agregar a inicio", "📲 Install it: Share → Add to Home Screen"), style({ fontSize: 22, strokeThickness: 5 }));
    this.iosHint.anchor.set(1, 0);
    this.iosHint.position.set(WIDTH - 24, 18);
    this.addChild(this.iosHint);
    // política de privacidad (la piden los portales; el juego guarda estadísticas anónimas y el ranking)
    const privacy = new Text(L("Privacidad", "Privacy policy"), style({ fontSize: 22, fill: "#e0e0e0", strokeThickness: 5 }));
    privacy.position.set(24, 18);
    privacy.interactive = true;
    privacy.buttonMode = true;
    privacy.on("pointertap", (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      window.open(new URL("privacy.html", window.location.href).href, "_blank", "noopener");
    });
    this.addChild(privacy);
    // donaciones (Cafecito): ni en los portales (no permiten links externos) ni en GitHub Pages (decisión del usuario)
    if (!Portal.embedded && !window.location.hostname.endsWith("github.io")) {
      const cafe = new Text(L("☕ Apoyá el juego", "☕ Support the game"), style({ fontSize: 22, fill: "#ffd54f", strokeThickness: 5 }));
      cafe.position.set(24, 48);
      cafe.interactive = true;
      cafe.buttonMode = true;
      cafe.on("pointertap", (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        window.open("https://cafecito.app/nachomoyano621", "_blank", "noopener");
      });
      this.addChild(cafe);
    }
    this.refreshInstall();
    this.offInstall = Install.onChange(() => this.refreshInstall());

    Keyboard.down.on("key", this.onKey, this);
    this.interactive = true;
    this.on("pointertap", () => this.go());
  }

  private installBtn!: TextButton;
  private iosHint!: Text;
  private offInstall: () => void = () => undefined;

  private refreshInstall(): void {
    this.installBtn.visible = Install.available && !Install.standalone;
    this.iosHint.visible = Install.isIOS && !Install.standalone && !Portal.embedded;
  }

  private onKey(code: string): void {
    if (code === "Enter" || code === "NumpadEnter" || code === "Space") {
      this.go();
    } else if (code === "KeyC") {
      this.continueRun();
    }
  }

  /** Sigue la partida guardada gastando una ficha. */
  private continueRun(): void {
    const run = Storage.run;
    if (this.ready > 0 || !run || run.credits <= 0) {
      return;
    }
    Sfx.click();
    SceneManager.change(new GameScene(getCharacter(run.characterId), getDifficulty(run.difficulty), { ...run, credits: run.credits - 1 }, { mode: "aventura", startWorld: 1, p2Id: run.p2Id ?? null }));
  }

  private go(): void {
    if (this.ready > 0) {
      return;
    }
    Sfx.click();
    SceneManager.change(new StartScene());
  }

  public update(dtMS: number): void {
    const dt = dtMS / 1000;
    this.t += dt;
    this.ready -= dt;
    this.stripes.x = -((this.t * 40) % (STRIPE * 2));
    this.title.scale.set(1 + Math.sin(this.t * 2.2) * 0.03);
    this.title.rotation = Math.sin(this.t * 1.3) * 0.012;
    this.press.alpha = 0.55 + Math.max(0, Math.sin(this.t * 4)) * 0.45;
    this.press.scale.set(1 + Math.sin(this.t * 4) * 0.02);
    this.cards.forEach((c, i) => {
      c.y = 400 + Math.sin(this.t * 2 + i * 0.7) * 8;
    });
    this.ground.tilePosition.x -= 240 * dt;
    for (const r of this.runners) {
      r.spr.x += PARADE_SPEED * dt;
      if (r.spr.x > WIDTH + 200) {
        r.spr.x -= WIDTH + 900;
      }
      let lift = 0;
      if (r.fly) {
        lift = r.fly + Math.sin(this.t * 4 + r.spr.x * 0.01) * 18;
      } else if (r.hero) {
        // saltitos de festejo con gravedad
        r.hopT -= dt;
        if (r.hopT <= 0 && r.vy === 0 && r.spr.y >= PARADE_Y) {
          r.vy = -620;
          r.hopT = 1.2 + Math.random() * 1.4;
        }
        if (r.vy !== 0) {
          r.vy += 2000 * dt;
          r.spr.y = Math.min(PARADE_Y, r.spr.y + r.vy * dt);
          if (r.spr.y >= PARADE_Y) {
            r.vy = 0;
            this.dust.burst(r.spr.x, PARADE_Y - 4, { count: 6, colors: [0xffffff, 0xffcdd2], speed: 140, life: 0.35, gravity: 500, up: 90, size: 0.7 });
          }
        }
        lift = PARADE_Y - r.spr.y;
        if (lift === 0 && Math.random() < dt * 5) {
          this.dust.burst(r.spr.x - 30, PARADE_Y - 4, { count: 2, colors: [0xffffff, 0xef9a9a], speed: 70, life: 0.3, gravity: 200, up: 40, size: 0.5 });
        }
      } else {
        lift = Math.abs(Math.sin(this.t * 10 + r.spr.x)) * 6;
      }
      r.spr.y = PARADE_Y - lift;
      r.shadow.x = r.spr.x;
      r.shadow.scale.set(Math.max(0.4, 1 - lift / 300));
      r.spr.update(dt * 60);
    }
    this.dust.update(dt);
  }

  public onExit(): void {
    Keyboard.down.off("key", this.onKey, this);
    this.offInstall();
  }
}
