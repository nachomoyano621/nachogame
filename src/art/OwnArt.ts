import { AbstractRenderer, Container, Graphics, LINE_CAP, LINE_JOIN, Rectangle, Texture } from "pixi.js";

/**
 * Dibujos propios que reemplazan las imágenes del curso de 2023 (vikingo, dino, dino patinador,
 * mosquito, moneda y fondo del Mundo 1). Se generan por código al iniciar y se guardan en el
 * caché de texturas con los mismos nombres de antes ("hombre1".."hombre10", "myDino", "dino1",
 * "dino2", "mosquito", "moneda", "fondo"), así el resto del juego no cambia.
 * Tienen el mismo tamaño que las imágenes viejas para que escalas, cajas de golpe y adornos
 * (casco del DINO-X, sombreros) sigan cayendo en el mismo lugar.
 */

let renderer: AbstractRenderer;

function bake(obj: Container, region: Rectangle, resolution = 2): Texture {
  const tex = renderer.generateTexture(obj, { region, resolution });
  obj.destroy({ children: true });
  return tex;
}

function gfx(draw: (g: Graphics) => void): Graphics {
  const g = new Graphics();
  draw(g);
  return g;
}

function line(g: Graphics, x0: number, y0: number, x1: number, y1: number, w: number, color: number, alpha = 1): void {
  g.lineStyle({ width: w, color, alpha, cap: LINE_CAP.ROUND, join: LINE_JOIN.ROUND });
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.lineStyle(0);
}

/** Segmento con ángulo (0 = hacia abajo, positivo hacia adelante). Devuelve la punta. */
function seg(g: Graphics, x: number, y: number, len: number, ang: number, w: number, color: number): [number, number] {
  const ex = x + Math.sin(ang) * len;
  const ey = y + Math.cos(ang) * len;
  line(g, x, y, ex, ey, w, color);
  return [ex, ey];
}

function mix(a: number, b: number, t: number): number {
  const r = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const gg = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bb = (a & 255) + (((b & 255) - (a & 255)) * t);
  return (Math.round(r) << 16) | (Math.round(gg) << 8) | Math.round(bb);
}

function star(cx: number, cy: number, ro: number, ri: number, n = 5, rot = -Math.PI / 2): number[] {
  const pts: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? ro : ri;
    const a = rot + (i * Math.PI) / n;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return pts;
}

// ------------------------------------------------------------------ vikingo (130x150, mira a la derecha)

function drawViking(g: Graphics, p: number): void {
  const s = Math.sin(p * Math.PI * 2);
  const b = Math.abs(Math.cos(p * Math.PI * 2)) * 3;
  const tunic = 0x2e7d32;
  const tunicDark = 0x1b5e20;
  const pants = 0x6d4c41;
  const pantsDark = 0x4e342e;
  const boot = 0x3e2723;
  const skin = 0xf0b48a;
  const beard = 0xe65100;
  const beardDark = 0xbf360c;
  const metal = 0x9e9e9e;
  const metalDark = 0x616161;
  const horn = 0xfff3e0;

  const legDraw = (hx: number, k: number, color: number): void => {
    const knee = seg(g, hx, 104 - b, 20, k * 0.7, 14, color);
    const foot = seg(g, knee[0], knee[1], 20, k * 0.7 - 0.15 - Math.max(0, -k) * 0.8, 13, color);
    g.beginFill(boot);
    g.drawRoundedRect(foot[0] - 8, foot[1] - 6, 22, 11, 5);
    g.endFill();
  };
  const armDraw = (sx: number, sy: number, k: number, color: number): [number, number] => {
    const elbow = seg(g, sx, sy, 18, k * 0.8, 11, color);
    const hand = seg(g, elbow[0], elbow[1], 16, k * 0.8 + 1.0, 10, skin);
    g.beginFill(skin);
    g.drawCircle(hand[0], hand[1], 6);
    g.endFill();
    return hand;
  };

  // pierna y brazo de atrás
  legDraw(56, -s, pantsDark);
  armDraw(52, 70 - b, s * 0.6, tunicDark);

  // capa corta de piel
  g.beginFill(0x8d6e63);
  g.drawPolygon([38, 64 - b, 30, 100 - b + s * 2, 44, 98 - b, 48, 66 - b]);
  g.endFill();

  // cuerpo: túnica verde, cinturón y hebilla
  g.beginFill(tunic);
  g.drawRoundedRect(38, 60 - b, 50, 52, 14);
  g.endFill();
  g.beginFill(tunicDark);
  g.drawRect(38, 102 - b, 50, 8);
  g.endFill();
  g.beginFill(0x5d4037);
  g.drawRect(38, 92 - b, 50, 8);
  g.endFill();
  g.beginFill(0xffca28);
  g.drawRoundedRect(58, 91 - b, 12, 10, 2);
  g.endFill();
  // hombreras de piel
  g.beginFill(0xa1887f);
  g.drawEllipse(46, 63 - b, 12, 7);
  g.drawEllipse(80, 63 - b, 12, 7);
  g.endFill();

  // pierna de adelante
  legDraw(68, s, pants);

  // cabeza
  g.beginFill(skin);
  g.drawCircle(64, 46 - b, 17);
  g.endFill();
  // barba grande trenzada
  g.beginFill(beard);
  g.drawPolygon([47, 46 - b, 82, 46 - b, 84, 56 - b, 76, 76 - b, 66, 84 - b, 56, 76 - b, 46, 56 - b]);
  g.endFill();
  g.beginFill(beardDark);
  g.drawPolygon([60, 70 - b, 72, 70 - b, 66, 86 - b]);
  g.endFill();
  g.beginFill(0xffca28);
  g.drawCircle(66, 82 - b, 3);
  g.endFill();
  // bigote, nariz, ojos y cejas
  g.beginFill(beardDark);
  g.drawEllipse(64, 52 - b, 9, 4);
  g.drawEllipse(80, 52 - b, 8, 4);
  g.endFill();
  g.beginFill(0xe57373);
  g.drawCircle(76, 47 - b, 4.5);
  g.endFill();
  g.beginFill(0x000000);
  g.drawCircle(70, 41 - b, 2.6);
  g.drawCircle(80, 41 - b, 2.6);
  g.endFill();
  line(g, 66, 36 - b, 73, 37 - b, 3, beardDark);
  line(g, 77, 37 - b, 84, 36 - b, 3, beardDark);

  // casco con cuernos
  g.beginFill(horn);
  g.drawPolygon([46, 36 - b, 34, 30 - b, 27, 16 - b, 31, 12 - b, 36, 22 - b, 49, 28 - b]);
  g.drawPolygon([80, 36 - b, 92, 30 - b, 99, 16 - b, 95, 12 - b, 90, 22 - b, 77, 28 - b]);
  g.endFill();
  g.beginFill(metal);
  g.arc(63, 38 - b, 19, Math.PI, Math.PI * 2);
  g.closePath();
  g.endFill();
  g.beginFill(0xbdbdbd);
  g.drawEllipse(57, 28 - b, 6, 4);
  g.endFill();
  g.beginFill(metalDark);
  g.drawRect(43, 35 - b, 41, 6);
  g.drawRect(61, 19 - b, 5, 18);
  g.endFill();
  g.beginFill(0xe0e0e0);
  for (const x of [48, 56, 70, 78]) {
    g.drawCircle(x, 38 - b, 1.4);
  }
  g.endFill();

  // brazo de adelante con el hacha
  const hand = armDraw(74, 70 - b, -s * 0.35 + 0.5, tunic);
  const top: [number, number] = [hand[0] + 10, hand[1] - 46];
  line(g, hand[0] - 4, hand[1] + 14, top[0], top[1], 6, 0x6d4c41);
  g.beginFill(metal);
  g.drawPolygon([top[0] - 2, top[1] + 4, top[0] + 18, top[1] - 8, top[0] + 22, top[1] + 10, top[0] + 18, top[1] + 26, top[0] + 1, top[1] + 16]);
  g.drawPolygon([top[0] - 2, top[1] + 4, top[0] - 16, top[1] - 6, top[0] - 18, top[1] + 10, top[0] - 15, top[1] + 24, top[0] + 1, top[1] + 16]);
  g.endFill();
  g.beginFill(0xe0e0e0);
  g.drawPolygon([top[0] + 18, top[1] - 8, top[0] + 22, top[1] + 10, top[0] + 18, top[1] + 26, top[0] + 20, top[1] + 10]);
  g.endFill();
  g.beginFill(skin);
  g.drawCircle(hand[0], hand[1], 6);
  g.endFill();
}

// ------------------------------------------------------------------ dinosaurio (242x171, mira a la derecha)

/**
 * Tiranosaurio propio. Las coordenadas respetan las del dibujo viejo porque el DINO-X le pone
 * encima casco (186,6), ojo (206,19), collar (166,44) y grillete (150,140).
 */
function drawRex(g: Graphics, step = 0, open = 0.5): void {
  const body = 0xef6c00;
  const dark = 0xc43e00;
  const stripe = 0xa83400;
  const belly = 0xffcc80;
  const claw = 0xfff8e1;

  // cola
  g.beginFill(body);
  g.drawPolygon([100, 62, 60, 52, 22, 40, 2, 34, 0, 40, 20, 52, 58, 72, 96, 102]);
  g.endFill();
  // pierna de atrás (más oscura)
  g.beginFill(dark);
  g.drawEllipse(104, 104, 22, 28);
  g.drawPolygon([96, 118, 116, 120, 108 - step * 6, 160, 92 - step * 6, 160]);
  g.drawEllipse(102 - step * 6, 164, 18, 6);
  g.endFill();
  // cuerpo y panza
  g.beginFill(body);
  g.drawEllipse(130, 86, 52, 34);
  g.drawPolygon([150, 62, 168, 30, 192, 36, 186, 74, 168, 92]);
  g.endFill();
  g.beginFill(belly);
  g.drawEllipse(146, 102, 32, 16);
  g.drawPolygon([168, 70, 182, 50, 188, 58, 176, 86]);
  g.endFill();
  // rayas del lomo
  g.beginFill(stripe);
  for (const [x, y] of [[86, 58], [104, 54], [122, 53], [140, 55], [158, 50]]) {
    g.drawPolygon([x, y, x + 9, y, x + 4, y + 18]);
  }
  g.drawPolygon([40, 48, 48, 50, 42, 60]);
  g.drawPolygon([62, 54, 70, 56, 64, 68]);
  g.endFill();
  // bracito
  line(g, 182, 70, 196, 84, 7, dark);
  line(g, 196, 84, 202, 80, 3, claw);
  line(g, 196, 84, 201, 89, 3, claw);

  // cabeza: mandíbula de arriba, boca y mandíbula de abajo
  const jaw = 30 + open * 10;
  g.beginFill(0x7f1d1d);
  g.drawPolygon([186, 30, 238, 30, 232, jaw + 4, 192, 44]);
  g.endFill();
  g.beginFill(0xffffff);
  for (let x = 200; x < 236; x += 7) {
    g.drawPolygon([x, 30, x + 4, 30, x + 2, 35]);
    g.drawPolygon([x - 2, jaw + 3, x + 2, jaw + 3, x, jaw - 2]);
  }
  g.endFill();
  g.beginFill(body);
  g.drawPolygon([174, 14, 196, 3, 226, 5, 240, 14, 242, 26, 236, 31, 196, 31, 178, 40]);
  g.drawPolygon([186, 42, 194, 38, 234, jaw + 2, 230, jaw + 8, 200, 50, 184, 48]);
  g.endFill();
  g.beginFill(dark);
  g.drawPolygon([190, 6, 214, 2, 206, 10]);
  g.drawCircle(236, 15, 2);
  g.endFill();
  // ojo enojado
  g.beginFill(0xffeb3b);
  g.drawCircle(206, 19, 6);
  g.endFill();
  g.beginFill(0x000000);
  g.drawCircle(207, 19, 3);
  g.endFill();
  line(g, 198, 11, 214, 14, 3, stripe);

  // pierna de adelante con garras
  g.beginFill(body);
  g.drawEllipse(152, 106, 24, 30);
  g.drawPolygon([140, 120, 162, 120, 160 + step * 6, 162, 144 + step * 6, 162]);
  g.endFill();
  g.beginFill(dark);
  g.drawEllipse(156 + step * 6, 165, 20, 6);
  g.endFill();
  g.beginFill(claw);
  for (const dx of [8, 16, 23]) {
    g.drawPolygon([150 + dx + step * 6, 162, 156 + dx + step * 6, 166, 150 + dx + step * 6, 169]);
  }
  g.endFill();
}

// ------------------------------------------------------------------ rey dino patinador (221x228)

function skaterDino(frame: number): Container {
  const c = new Container();
  const flap = frame === 0 ? 0 : 1;
  // capa roja al viento (detrás)
  const cape = new Graphics();
  cape.beginFill(0xc62828);
  cape.drawPolygon([146, 66, 160, 62, 124, 156, 70, 146 - flap * 8, 26, 116 - flap * 16, 8, 72 - flap * 10, 60, 58]);
  cape.endFill();
  cape.beginFill(0x8e0000);
  cape.drawPolygon([146, 66, 124, 156, 100, 152, 120, 84]);
  cape.endFill();
  c.addChild(cape);
  // dino en cuclillas sobre la tabla
  const rex = new Graphics();
  drawRex(rex, flap ? 0.2 : -0.2, 0.2 + flap * 0.5);
  rex.scale.set(0.9);
  rex.position.set(0, 34);
  c.addChild(rex);
  // corona
  const crown = new Graphics();
  crown.beginFill(0xffc107);
  crown.drawPolygon([176, 40, 178, 18, 186, 28, 192, 14, 198, 28, 206, 18, 208, 40]);
  crown.endFill();
  crown.beginFill(0xe53935);
  crown.drawCircle(192, 33, 3);
  crown.endFill();
  crown.beginFill(0x42a5f5);
  crown.drawCircle(182, 35, 2.2);
  crown.drawCircle(202, 35, 2.2);
  crown.endFill();
  c.addChild(crown);
  // patineta
  const board = new Graphics();
  board.beginFill(0x212121);
  board.drawRoundedRect(14, 186, 192, 13, 6);
  board.endFill();
  board.beginFill(0xff5252);
  board.drawRect(30, 190, 160, 4);
  board.endFill();
  board.beginFill(0x9e9e9e);
  board.drawRect(48, 198, 16, 6);
  board.drawRect(158, 198, 16, 6);
  board.endFill();
  for (const wx of [56, 166]) {
    board.beginFill(0xfafafa);
    board.drawCircle(wx, 213, 13);
    board.endFill();
    board.beginFill(0xe53935);
    board.drawCircle(wx, 213, 5);
    board.endFill();
    const a = frame * 1.2;
    line(board, wx + Math.cos(a) * 6, 213 + Math.sin(a) * 6, wx + Math.cos(a) * 11, 213 + Math.sin(a) * 11, 2, 0xbdbdbd);
  }
  c.addChild(board);
  return c;
}

// ------------------------------------------------------------------ mosquito (294x172, mira a la izquierda)

function drawMosquito(g: Graphics): void {
  const body = 0x546e7a;
  const dark = 0x37474f;
  // patas finas
  for (const [x, k] of [[104, -1], [120, 0], [138, 1]] as [number, number][]) {
    line(g, x, 92, x - 20 + k * 14, 126, 3, dark);
    line(g, x - 20 + k * 14, 126, x - 34 + k * 30, 166, 3, dark);
    line(g, x + 4, 92, x + 26 + k * 10, 130, 3, dark);
    line(g, x + 26 + k * 10, 130, x + 40 + k * 18, 168, 3, dark);
  }
  // alas transparentes
  g.beginFill(0xb3e5fc, 0.55);
  g.drawPolygon([128, 66, 186, 12, 262, 10, 284, 24, 200, 54, 140, 78]);
  g.endFill();
  g.beginFill(0xe1bee7, 0.55);
  g.drawPolygon([136, 70, 210, 46, 276, 50, 286, 62, 210, 78, 146, 82]);
  g.endFill();
  line(g, 132, 70, 270, 18, 1.5, 0x81d4fa, 0.9);
  line(g, 140, 76, 280, 56, 1.5, 0xce93d8, 0.9);
  // panza a rayas
  g.beginFill(body);
  g.drawEllipse(200, 96, 62, 20);
  g.endFill();
  g.beginFill(0xb0bec5);
  for (const x of [168, 190, 212, 234]) {
    g.drawRect(x, 80, 7, 32);
  }
  g.endFill();
  g.beginFill(dark);
  g.drawEllipse(258, 98, 8, 7);
  g.endFill();
  // tórax y cabeza
  g.beginFill(0x607d8b);
  g.drawEllipse(124, 84, 30, 24);
  g.endFill();
  g.beginFill(0x78909c);
  g.drawCircle(84, 76, 20);
  g.endFill();
  // trompa
  line(g, 66, 84, 10, 104, 4, 0x263238);
  // ojos grandes
  g.beginFill(0x00c853);
  g.drawCircle(76, 66, 12);
  g.drawCircle(94, 64, 10);
  g.endFill();
  g.beginFill(0x000000);
  g.drawCircle(72, 68, 5);
  g.drawCircle(90, 66, 4);
  g.endFill();
  g.beginFill(0xffffff);
  g.drawCircle(78, 61, 3.5);
  g.drawCircle(96, 60, 3);
  g.endFill();
  // antenas
  line(g, 80, 56, 60, 22, 2.5, dark);
  line(g, 90, 56, 84, 18, 2.5, dark);
  // sonrisa pícara
  g.lineStyle({ width: 2.5, color: 0x263238, cap: LINE_CAP.ROUND });
  g.arc(84, 84, 7, 0.2, Math.PI - 0.4);
  g.lineStyle(0);
}

// ------------------------------------------------------------------ moneda (225x225)

function drawCoin(g: Graphics): void {
  const c = 112.5;
  g.beginFill(0x9a5b00);
  g.drawCircle(c, c + 3, 110);
  g.endFill();
  g.beginFill(0xf9a825);
  g.drawCircle(c, c, 108);
  g.endFill();
  g.beginFill(0xffd54f);
  g.drawCircle(c, c, 92);
  g.endFill();
  g.lineStyle({ width: 5, color: 0xffb300 });
  g.drawCircle(c, c, 80);
  g.lineStyle(0);
  g.beginFill(0xe69500);
  g.drawPolygon(star(c + 3, c + 5, 58, 24));
  g.endFill();
  g.beginFill(0xffee58);
  g.drawPolygon(star(c, c, 58, 24));
  g.endFill();
  g.beginFill(0xffffff, 0.55);
  g.drawPolygon(star(c - 6, c - 8, 18, 8));
  g.endFill();
  // brillo
  g.lineStyle({ width: 9, color: 0xffffff, alpha: 0.45, cap: LINE_CAP.ROUND });
  g.arc(c, c, 98, Math.PI * 1.1, Math.PI * 1.45);
  g.lineStyle(0);
}

// ------------------------------------------------------------------ fondo del Mundo 1 (1200x675)

function drawPrehistoric(g: Graphics): void {
  const W = 1200;
  const H = 675;
  // cielo: de violeta a naranja
  const bands = 40;
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    const col = t < 0.6 ? mix(0x3a1c5c, 0xc2185b, t / 0.6) : mix(0xc2185b, 0xffa040, (t - 0.6) / 0.4);
    g.beginFill(col);
    g.drawRect(0, (i * H) / bands, W, H / bands + 1);
    g.endFill();
  }
  // estrellas
  g.beginFill(0xffffff, 0.7);
  for (let i = 0; i < 40; i++) {
    g.drawCircle((i * 293) % W, (i * 97) % 200, 1 + (i % 3) * 0.6);
  }
  g.endFill();
  // sol enorme
  g.beginFill(0xffe082, 0.25);
  g.drawCircle(820, 330, 170);
  g.endFill();
  g.beginFill(0xffcc80);
  g.drawCircle(820, 330, 120);
  g.endFill();
  // meteorito con estela
  for (let i = 12; i >= 1; i--) {
    g.beginFill(i < 4 ? 0xffeb3b : 0xff8a65, 0.08 + (12 - i) * 0.03);
    g.drawCircle(250 + i * 18, 82 - i * 5.5, 20 - i * 1.2);
    g.endFill();
  }
  g.beginFill(0xff7043);
  g.drawCircle(250, 82, 22);
  g.endFill();
  g.beginFill(0xffab91);
  g.drawCircle(244, 76, 8);
  g.endFill();
  // montañas lejanas
  g.beginFill(0x6a1b9a, 0.75);
  g.drawPolygon([0, 470, 90, 360, 180, 420, 300, 300, 420, 410, 520, 340, 640, 430, 760, 320, 880, 420, 1000, 330, 1120, 410, 1200, 360, 1200, 675, 0, 675]);
  g.endFill();
  // volcán con lava y humo
  g.beginFill(0x4a148c);
  g.drawPolygon([380, 520, 520, 250, 580, 250, 740, 520]);
  g.endFill();
  g.beginFill(0xff6d00);
  g.drawPolygon([520, 250, 580, 250, 572, 268, 556, 330, 546, 290, 528, 270]);
  g.endFill();
  g.beginFill(0x5d4b6b, 0.6);
  for (const [x, y, r] of [[550, 220, 30], [570, 180, 38], [540, 132, 46], [580, 86, 52]]) {
    g.drawCircle(x, y, r);
  }
  g.endFill();
  // colinas del medio
  g.beginFill(0x880e4f);
  g.drawPolygon([0, 560, 140, 470, 300, 540, 470, 460, 640, 545, 820, 470, 1000, 540, 1200, 480, 1200, 675, 0, 675]);
  g.endFill();
  // dinos de cuello largo a lo lejos (siluetas)
  g.beginFill(0x4a0e2e);
  for (const [x, k] of [[180, 1], [950, 0.8]] as [number, number][]) {
    g.drawEllipse(x, 488, 46 * k, 20 * k);
    g.drawPolygon([x + 30 * k, 478, x + 62 * k, 410, x + 74 * k, 412, x + 46 * k, 494]);
    g.drawEllipse(x + 74 * k, 410, 12 * k, 7 * k);
    g.drawPolygon([x - 40 * k, 490, x - 100 * k, 500, x - 40 * k, 500]);
    g.drawRect(x - 30 * k, 498, 10 * k, 22 * k);
    g.drawRect(x + 18 * k, 498, 10 * k, 22 * k);
  }
  g.endFill();
  // primer plano: lomas y helechos
  g.beginFill(0x4a1630);
  g.drawPolygon([0, 620, 200, 575, 420, 610, 650, 570, 900, 612, 1200, 580, 1200, 675, 0, 675]);
  g.endFill();
  const fern = (x: number, y: number, h: number): void => {
    line(g, x, y, x + 8, y - h, 5, 0x2e1020);
    for (let i = 1; i <= 5; i++) {
      const yy = y - (h * i) / 6;
      line(g, x + (8 * i) / 6, yy, x - 30 + i * 3, yy - 18, 4, 0x2e1020);
      line(g, x + (8 * i) / 6, yy, x + 38 - i * 3, yy - 16, 4, 0x2e1020);
    }
  };
  for (const [x, h] of [[60, 120], [330, 90], [700, 130], [1080, 110]]) {
    fern(x, 640, h);
  }
}

export function buildOwnArt(r: AbstractRenderer): void {
  renderer = r;
  const add = (tex: Texture, name: string): void => {
    Texture.removeFromCache(name);
    Texture.addToCache(tex, name);
  };
  for (let i = 0; i < 10; i++) {
    add(bake(gfx((g) => drawViking(g, i / 10)), new Rectangle(0, 0, 130, 150)), `hombre${i + 1}`);
  }
  add(bake(gfx((g) => drawRex(g)), new Rectangle(0, 0, 242, 171)), "myDino");
  add(bake(skaterDino(0), new Rectangle(0, 0, 221, 228)), "dino1");
  add(bake(skaterDino(1), new Rectangle(0, 0, 221, 228)), "dino2");
  add(bake(gfx(drawMosquito), new Rectangle(0, 0, 294, 172)), "mosquito");
  add(bake(gfx(drawCoin), new Rectangle(0, 0, 225, 225)), "moneda");
  add(bake(gfx(drawPrehistoric), new Rectangle(0, 0, 1200, 675), 1), "fondo");
}
