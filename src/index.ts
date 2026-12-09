import * as PIXI from "pixi.js";
import { Application, Graphics, Text } from "pixi.js";
import "@pixi/sound";
import { Art, buildArt } from "./art/ProceduralArt";
import { WArt, buildWorldArt } from "./art/WorldArt";
import { buildOwnArt } from "./art/OwnArt";
import { buildWeaponArt } from "./art/WeaponArt";
import { buildCosmeticArt } from "./art/CosmeticArt";
import { WORLD_ENEMIES } from "./game/worldEnemies";
import { HEIGHT, WIDTH, getDifficulty } from "./config";
import { FINAL_BOSS, WORLD_BOSSES } from "./game/Boss";
import { LEVEL_NAMES } from "./game/Background";
import { AudioCtl } from "./core/AudioCtl";
import { Music, TRACKS, analyzeTrack, trackLength } from "./core/Music";
import { Sfx } from "./core/Sfx";
import { SceneManager } from "./core/SceneManager";
import { TitleScene } from "./Scenas/TitleScene";
import { createPilot, runDemo } from "./demo/Demo";
import { GameScene } from "./Scenas/GameScene";
import { getCharacter } from "./game/characters";
import { style } from "./ui/styles";
import { Keyboard } from "./utils/Keyboard";
import { Install } from "./core/Install";
import { Online } from "./core/Online";
import { Analytics } from "./core/Analytics";
import { Portal } from "./core/Portal";

const app = new Application({
  view: document.getElementById("pixi-canvas") as HTMLCanvasElement,
  resolution: window.devicePixelRatio || 1,
  autoDensity: true,
  backgroundColor: 0x000000,
  width: WIDTH,
  height: HEIGHT,
});

Keyboard.initialize();
// app instalable (el service worker sólo en el build publicado)
// (en los portales no: no se permite ofrecer instalar ni tener service worker propio)
if (!Portal.embedded) {
  Install.init(process.env.NODE_ENV === "production");
}
// portal (CrazyGames): SDK de publicidad; mientras se ve un aviso, el juego se congela
const portalReady = Portal.init();
Portal.onAdPause((p) => {
  SceneManager.frozen = p;
});
// ranking mundial: manda lo que quedó pendiente (partidas jugadas sin internet)
void Online.flush();
// estadísticas: visitas (Firestore) y Google Analytics (sólo en el juego publicado)
Online.startVisit();
Analytics.init(process.env.NODE_ENV === "production");
window.addEventListener("online", () => void Online.flush());

// Escala el canvas para que entre en la ventana manteniendo la relación 16:9 (letterbox).
function resize(): void {
  const scale = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
  const w = Math.round(WIDTH * scale);
  const h = Math.round(HEIGHT * scale);
  // Dibujar a la resolución que realmente se ve (antes un celular con densidad 3 dibujaba 5760x3240 por cuadro)
  const dpr = window.devicePixelRatio || 1;
  const res = Math.max(0.5, Math.min(dpr, (w * dpr) / WIDTH));
  if (Math.abs(app.renderer.resolution - res) > 0.01) {
    app.renderer.resolution = res;
    app.renderer.resize(WIDTH, HEIGHT);
    // los toques se traducen con esta resolución: hay que avisarle también
    const im = app.renderer.plugins.interaction as { resolution: number } | undefined;
    if (im) {
      im.resolution = res;
    }
  }
  app.view.style.width = `${w}px`;
  app.view.style.height = `${h}px`;
  app.view.style.marginLeft = `${Math.floor((window.innerWidth - w) / 2)}px`;
  app.view.style.marginTop = `${Math.floor((window.innerHeight - h) / 2)}px`;
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", resize);
resize();

// Pantalla de carga
const loading = new Graphics();
const loadingText = new Text("CARGANDO...", style({ fontSize: 48 }));
loadingText.anchor.set(0.5);
loadingText.position.set(WIDTH / 2, HEIGHT / 2 - 60);
app.stage.addChild(loading, loadingText);
function drawProgress(p: number): void {
  loading.clear();
  loading.lineStyle(4, 0xffffff);
  loading.drawRoundedRect(WIDTH / 2 - 400, HEIGHT / 2, 800, 40, 20);
  loading.lineStyle(0);
  loading.beginFill(0xffc107);
  loading.drawRoundedRect(WIDTH / 2 - 394, HEIGHT / 2 + 6, Math.max(28, 788 * p), 28, 14);
  loading.endFill();
}
drawProgress(0);

// Todo el arte y el sonido se generan por código (no hay imágenes ni audios que bajar)
void portalReady.then(() => {
  app.stage.removeChild(loading, loadingText);
  loading.destroy();
  loadingText.destroy();

  buildOwnArt(app.renderer);
  buildArt(app.renderer);
  buildWorldArt(app.renderer);
  buildWeaponArt(app.renderer);
  buildCosmeticArt(app.renderer);
  AudioCtl.init();
  SceneManager.init(app);
  SceneManager.change(new TitleScene());
  Portal.loaded();

  // Modo demo automático: ?demo (y ?demo&record para grabar el video)
  const params = new URLSearchParams(window.location.search);
  if (params.has("demo")) {
    void runDemo(app, params.has("record"));
  }
});

// Los navegadores no dejan sonar audio hasta que el usuario interactúa: destrabarlo en la primera tecla/clic
const unlockAudio = (): void => {
  void Sfx.sharedContext()?.resume();
};
window.addEventListener("keydown", unlockAudio);
window.addEventListener("pointerdown", unlockAudio);

// En celulares: pantalla completa y horizontal al primer toque (donde el navegador lo permite)
// (en los portales la pantalla completa la maneja el portal)
if (!Portal.embedded && ("ontouchstart" in window || navigator.maxTouchPoints > 0)) {
  const goFull = (): void => {
    window.removeEventListener("pointerup", goFull);
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    try {
      const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : (el.webkitRequestFullscreen?.(), undefined);
      void Promise.resolve(p)
        .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.("landscape"))
        .catch(() => undefined);
    } catch {
      // sin pantalla completa (ej: iPhone): se juega igual
    }
    setTimeout(resize, 300);
  };
  window.addEventListener("pointerup", goFull);
}

// Mute global con M en cualquier pantalla
Keyboard.down.on("KeyM", () => AudioCtl.toggle());

// Acceso para pruebas en local (no se incluye en el build de producción)
declare const process: { env: { NODE_ENV?: string } };
if (process.env.NODE_ENV !== "production") {
  (window as unknown as { __tomi: unknown }).__tomi = { app, SceneManager, Keyboard, Art, PIXI, WArt, WORLD_ENEMIES, Music, TRACKS, trackLength, analyzeTrack, createPilot, GameScene, getCharacter, getDifficulty, WORLD_BOSSES, FINAL_BOSS, LEVEL_NAMES };
}
