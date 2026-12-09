import { sound } from "@pixi/sound";
import { Music } from "./Music";
import { Sfx } from "./Sfx";
import { Storage } from "./Storage";
import { Portal } from "./Portal";

/** Lo que eligió el jugador (botón / tecla M). */
let userMuted = false;
/** Silencio pedido por el portal (configuración de CrazyGames o un aviso en pantalla). */
let portalMuted = false;
let adMuted = false;

function apply(): void {
  const muted = userMuted || portalMuted || adMuted;
  Sfx.muted = muted;
  if (muted) {
    sound.muteAll();
  } else {
    sound.unmuteAll();
  }
  Music.setMuted(muted);
}

/**
 * Audio del juego: mute global persistido, música por pantalla y efectos.
 * Cada pantalla pide su tema con `AudioCtl.music(nombre)`: todos son temas chiptune generados
 * por código (ver Music.ts), sin archivos de audio.
 */
export const AudioCtl = {
  init(): void {
    portalMuted = Portal.forcedMute;
    Portal.onMute((m) => {
      portalMuted = m;
      apply();
    });
    Portal.onAdPause((p) => {
      adMuted = p;
      apply();
    });
    AudioCtl.set(Storage.muted);
  },
  /** Sonido apagado por el jugador (lo que muestra el HUD). */
  get muted(): boolean {
    return userMuted || portalMuted;
  },
  set(muted: boolean): void {
    userMuted = muted;
    apply();
    Storage.setMuted(muted);
  },
  toggle(): void {
    AudioCtl.set(!userMuted);
  },
  /** Cambia la música de fondo (si ya está sonando ese tema, sigue sin cortarse). */
  music(name: string): void {
    Music.play(name);
  },
  /** Compatibilidad: la música de la partida es la del mundo 1. */
  playMusic(): void {
    AudioCtl.music("world1");
  },
  stopMusic(): void {
    Music.stop();
  },
  pauseMusic(paused: boolean): void {
    Music.pause(paused);
  },
  /** Stream de audio (música + efectos) para grabar la demo. */
  captureStream(): MediaStream | null {
    const ctx = Sfx.sharedContext();
    const out = Sfx.ensure();
    const comp = (sound.context as unknown as { compressor?: AudioNode }).compressor;
    if (!ctx || !out) {
      return null;
    }
    const dest = ctx.createMediaStreamDestination();
    out.connect(dest);
    comp?.connect(dest);
    Music.output()?.connect(dest);
    return dest.stream;
  },
  coin(): void {
    Sfx.coin();
  },
};
