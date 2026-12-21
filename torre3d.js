// La torre en 3D: un ordenador de sobremesa que se monta pieza a pieza según avanzas.
// Unidades: centímetros. Miramos el lado izquierdo de la torre (z+); el frontal queda a la izquierda (x−).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const { bin, VIDEO } = window.Juguete;
const FONDO = 0xe8ebf0;
let desplaza = 0.2; // fracción del ancho que se corre la imagen a la derecha (deja sitio al texto)
const COLOR = { entrada: 0x4dd9ff, fisica: 0xffb21e, logica: 0xff4f9a, memoria: 0x2fd6f0, control: 0x4dff6a, salida: 0xa78bff };

let renderer, scene, camera, composer, contenedor, etiqueta, sonda;
const piezas = {};
const ventiladores = [];
const trazasBus = [];
const desvanecibles = new Set();
let sombraPar = false, sombraPend = false, recorte = 0, ajustarLienzo = null, aoFinal = false, ultimaAccion = 0, sombraSucia = true, piezasMoviendo = true;
const accion = () => { ultimaAccion = performance.now(); despertar(300); };
let primerDibujo = false, t0Render = 0;
let cambioCtrl = 0, aoPase = null, quietoDesde = 0, calidad = 0, lentoMs = 0, rapidoMs = 0, ratioBase = 1.6;
let enMontaje = false, movil = false, vistaSigue = null, cambioSigue = 0, pasoAct = 0, bloom, pulsoBloom = 0, dtUlt = 0.016, palancaPivote, giroAct = 0, impulsoHasta = 0, arranqueT0 = 0, vistaId = 'inicio', orbita = 0, progreso = 0, reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pestanas = [];
let pantallaTex, pantallaCtx, chip, regiones = {}, cristalCuarzo;
const camPos = new THREE.Vector3(-46, 38, 62), camTarget = new THREE.Vector3(6, 20, 0);
const camPosDest = camPos.clone(), camTargetDest = camTarget.clone();
const camVel = new THREE.Vector3(), camTargetVel = new THREE.Vector3(), tmpMuelle = new THREE.Vector3();
// Muelle con amortiguación crítica: arranca suave y frena suave, sin rebote ni tirón
function muelle(x, v, dest, w, dt) {
  tmpMuelle.subVectors(dest, x).multiplyScalar(w * w * dt).addScaledVector(v, -2 * w * dt);
  v.add(tmpMuelle); x.addScaledVector(v, dt);
}
let activoHasta = 0, latiendo = false, encendida = false, visible = true, nueva = null, chipVisible = false, regionActual = null;
const raton = new THREE.Vector2();
const tmp = new THREE.Vector3();

// ---------- Utilidades ----------
// Las cajas iguales comparten geometría: menos memoria y menos trabajo al subirlas a la tarjeta
const geoCajas = new Map();
function caja(w, h, d, mat, r = 0.05) {
  const rr = r > 0 ? Math.min(r, Math.min(w, h, d) / 2.2) : 0;
  const clave = [w, h, d, rr].map((v) => +v.toFixed(4)).join('|');
  let g = geoCajas.get(clave);
  if (!g) { g = rr > 0 ? new RoundedBoxGeometry(w, h, d, 2, rr) : new THREE.BoxGeometry(w, h, d); geoCajas.set(clave, g); }
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function en(obj, x, y, z) { obj.position.set(x, y, z); return obj; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texDe(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function ruido(ctx, w, h, a) {
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * a; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
}
const rotulos = new Map();
function rotulo(lineas, w, h, opts = {}) {
  const clave = JSON.stringify([lineas, w, h, opts]);
  if (!rotulos.has(clave)) rotulos.set(clave, rotuloNuevo(lineas, w, h, opts));
  return rotulos.get(clave);
}
function rotuloNuevo(lineas, w, h, { fondo = null, color = 'rgba(215,215,208,.85)', peso = 500 } = {}) {
  const k = 64;
  const [c, x] = canvas(Math.round(w * k), Math.round(h * k));
  if (fondo) { x.fillStyle = fondo; x.fillRect(0, 0, c.width, c.height); }
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
  const tam = Math.min(c.height / (lineas.length + 0.8), c.width / 9);
  lineas.forEach((l, i) => {
    let t = tam * (i === 0 ? 1 : 0.72);
    x.font = `${i === 0 ? peso : 400} ${t}px "IBM Plex Mono", monospace`;
    const ancho = x.measureText(l).width;
    if (ancho > c.width * 0.92) { t *= (c.width * 0.92) / ancho; x.font = `${i === 0 ? peso : 400} ${t}px "IBM Plex Mono", monospace`; }
    x.fillText(l, c.width / 2, c.height / 2 + (i - (lineas.length - 1) / 2) * tam * 1.12);
  });
  return texDe(c);
}
function calcomania(lineas, w, h, opts) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: rotulo(lineas, w, h, opts), alphaTest: opts?.fondo ? 0 : 0.05, alphaToCoverage: !opts?.fondo, roughness: 0.55 }));
  return p;
}

// ---------- Materiales ----------
let M;
function materiales(texturas) {
  M = {
    chapa: new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.42, metalness: 0.75 }),
    chapaMate: new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.75, metalness: 0.4 }),
    aluminio: new THREE.MeshStandardMaterial({ color: 0xbfc3c9, roughness: 0.3, metalness: 1, map: texturas.cepillado }),
    aluminioOscuro: new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.33, metalness: 1, map: texturas.cepillado }),
    cobre: new THREE.MeshStandardMaterial({ color: 0xd9895a, roughness: 0.25, metalness: 1 }),
    niquel: new THREE.MeshStandardMaterial({ color: 0xd3d5d8, roughness: 0.18, metalness: 1 }),
    oro: new THREE.MeshStandardMaterial({ color: 0xe5b45e, roughness: 0.2, metalness: 1 }),
    plastico: new THREE.MeshStandardMaterial({ color: 0x0f0f11, roughness: 0.62, metalness: 0 }),
    plasticoGris: new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.55, metalness: 0 }),
    epoxi: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 }),
    sustrato: new THREE.MeshStandardMaterial({ color: 0x1f5a3a, roughness: 0.5 }),
    pcbNegro: new THREE.MeshStandardMaterial({ color: 0x0e1211, roughness: 0.55, metalness: 0.1 }),
    canto: new THREE.MeshStandardMaterial({ color: 0x8e8a63, roughness: 0.8 }),
    cristal: new THREE.MeshStandardMaterial({ color: 0x9aa4b0, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08, envMapIntensity: 0.2, depthWrite: false }),
    malla: new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.6, metalness: 0.6, map: texturas.malla, alphaMap: texturas.mallaAlfa, transparent: true }),
    cable: new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.7, map: texturas.trenzado }),
    pegatina: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    // Color por función: así se distinguen las piezas dentro de la caja
    cableAtx: new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.6, map: texturas.trenzadoClaro }),
    cableCpu: new THREE.MeshStandardMaterial({ color: 0xc8323a, roughness: 0.55, map: texturas.trenzadoClaro }),
    cableVideo: new THREE.MeshStandardMaterial({ color: 0x3f6fb0, roughness: 0.5, map: texturas.trenzadoClaro }),
    aletas: new THREE.MeshStandardMaterial({ color: 0xe4e8ee, roughness: 0.2, metalness: 1, map: texturas.cepillado }),
    anodizadoRam: new THREE.MeshStandardMaterial({ color: 0x2f5d96, roughness: 0.32, metalness: 0.9, map: texturas.cepillado }),
    carcasaGpu: new THREE.MeshStandardMaterial({ color: 0x80868f, roughness: 0.34, metalness: 0.85, map: texturas.cepillado }),
    cableDatos: new THREE.MeshStandardMaterial({ color: 0x2aa58a, roughness: 0.45 }),
    pcbSsd: new THREE.MeshStandardMaterial({ color: 0x1d6a46, roughness: 0.5 }),
    ventiladorCpu: new THREE.MeshStandardMaterial({ color: 0x5b6470, roughness: 0.5, metalness: 0.1 }),
  };
}

function texturasBase() {
  // Aluminio cepillado
  let [c, x] = canvas(512, 512);
  x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.07})`; x.fillRect(0, Math.random() * 512, 512, 1); }
  const cepillado = texDe(c); cepillado.wrapS = cepillado.wrapT = THREE.RepeatWrapping;
  // Malla frontal
  [c, x] = canvas(256, 256);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
  const [ca, xa] = canvas(256, 256);
  xa.fillStyle = '#fff'; xa.fillRect(0, 0, 256, 256); xa.fillStyle = '#000';
  for (let f = 0; f < 16; f++) for (let k = 0; k < 16; k++) { xa.beginPath(); xa.arc(k * 16 + (f % 2) * 8 + 4, f * 16 + 8, 5.2, 0, 7); xa.fill(); }
  const malla = texDe(c); malla.wrapS = malla.wrapT = THREE.RepeatWrapping; malla.repeat.set(5, 10);
  const mallaAlfa = texDe(ca, false); mallaAlfa.wrapS = mallaAlfa.wrapT = THREE.RepeatWrapping; mallaAlfa.repeat.set(5, 10);
  // Cable trenzado
  [c, x] = canvas(64, 64);
  x.fillStyle = '#2a2a2e'; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#0a0a0b'; x.lineWidth = 3;
  for (let i = -64; i < 64; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); x.beginPath(); x.moveTo(i + 64, 0); x.lineTo(i, 64); x.stroke(); }
  const trenzado = texDe(c); trenzado.wrapS = trenzado.wrapT = THREE.RepeatWrapping; trenzado.repeat.set(30, 1);
  [c, x] = canvas(64, 64);
  x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#9a9a9a'; x.lineWidth = 2.5;
  for (let i = -64; i < 64; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); x.beginPath(); x.moveTo(i + 64, 0); x.lineTo(i, 64); x.stroke(); }
  const trenzadoClaro = texDe(c); trenzadoClaro.wrapS = trenzadoClaro.wrapT = THREE.RepeatWrapping; trenzadoClaro.repeat.set(30, 1);
  return { cepillado, malla, mallaAlfa, trenzado, trenzadoClaro };
}

// ---------- Placa base ----------
// Coordenadas del mundo sobre el plano de la placa (z = Z0). La placa va de x −2.2 a 22.2 y de y 12 a 42.5.
const PB = { x0: -2.2, x1: 22.2, y0: 12, y1: 42.5, z: -8.5 };
const Z0 = PB.z + 0.08;

async function texturaPlacaBase() {
  const S = 48;
  const W = Math.round((PB.x1 - PB.x0) * S), H = Math.round((PB.y1 - PB.y0) * S);
  const cx = (x) => (x - PB.x0) * S, cy = (y) => (PB.y1 - y) * S;
  const [c, x] = canvas(W, H), [cb, b] = canvas(W, H), [cm, m] = canvas(W, H);
  x.fillStyle = '#0d1211'; x.fillRect(0, 0, W, H);
  b.fillStyle = '#000'; b.fillRect(0, 0, W, H);
  m.fillStyle = 'rgb(0,150,0)'; m.fillRect(0, 0, W, H);
  const pista = (pts, w) => {
    for (const [ctx, col] of [[x, '#18231f'], [b, '#aaa']]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); pts.forEach(([a, e], i) => (i ? ctx.lineTo(cx(a), cy(e)) : ctx.moveTo(cx(a), cy(e)))); ctx.stroke();
    }
  };
  const ramo = (x1, y1, x2, y2, n, sep = 0.12, w = 3) => {
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * sep;
      if (Math.abs(x2 - x1) > Math.abs(y2 - y1)) { const xm = (x1 + x2) / 2; pista([[x1, y1 + o], [xm - Math.abs(y2 - y1) / 2, y1 + o], [xm + Math.abs(y2 - y1) / 2, y2 + o], [x2, y2 + o]], w); }
      else { const ym = (y1 + y2) / 2; pista([[x1 + o, y1], [x1 + o, ym - Math.abs(x2 - x1) / 2], [x2 + o, ym + Math.abs(x2 - x1) / 2], [x2 + o, y2]], w); }
    }
  };
  ramo(8.2, 35, 10.6, 35, 24, 0.17, 4); // CPU ↔ RAM
  ramo(13, 32.6, 15, 24.2, 16, 0.14);   // CPU ↔ PCIe
  ramo(11.5, 32.6, 11, 27.6, 10, 0.14); // CPU ↔ M.2
  ramo(5.5, 20, 1, 19.5, 8);            // chipset ↔ SATA
  ramo(7, 20, 12, 25, 10);
  ramo(15.5, 35, 20.4, 36, 12);         // CPU ↔ E/S
  for (let i = 0; i < 90; i++) {
    const a = PB.x0 + 1 + Math.random() * 22, e = PB.y0 + 1 + Math.random() * 28, l = 0.5 + Math.random() * 2.5;
    pista(Math.random() < 0.5 ? [[a, e], [a + l, e], [a + l + 0.4, e + 0.4]] : [[a, e], [a, e - l]], 2.5);
    x.fillStyle = '#b8954f'; x.beginPath(); x.arc(cx(a), cy(e), 3.5, 0, 7); x.fill();
    m.fillStyle = 'rgb(0,60,255)'; m.beginPath(); m.arc(cx(a), cy(e), 3.5, 0, 7); m.fill();
  }
  // Agujeros de montaje
  [[-1.5, 41.8], [9, 41.8], [21.4, 41.8], [-1.5, 28], [9, 28], [21.4, 28], [-1.5, 13], [9, 13], [21.4, 13]].forEach(([a, e]) => {
    x.fillStyle = '#c9a25a'; x.beginPath(); x.arc(cx(a), cy(e), 16, 0, 7); x.fill();
    m.fillStyle = 'rgb(0,60,255)'; m.beginPath(); m.arc(cx(a), cy(e), 16, 0, 7); m.fill();
    x.fillStyle = '#050505'; x.beginPath(); x.arc(cx(a), cy(e), 9, 0, 7); x.fill();
  });
  // Serigrafía
  x.fillStyle = x.strokeStyle = '#e8e5da'; x.lineWidth = 2;
  const seri = (t, a, e, tam = 14) => { x.font = `600 ${tam}px "IBM Plex Mono", monospace`; x.fillText(t, cx(a), cy(e)); };
  seri('CPU', 15.6, 38.4); seri('DIMM_A1  A2  B1  B2', 3.9, 42); seri('PCIE_X16', 13, 22.3); seri('M.2_1  (PCIe 4.0 x4)', 7.4, 26.5);
  seri('ATX_PWR', -1.9, 37.5); seri('SATA', -1.9, 22.1); seri('CLK  Y1', 8.4, 18.4); seri('BIOS', 14.2, 14.2); seri('BAT', 17.4, 18.6);
  x.font = '600 26px "IBM Plex Mono", monospace'; x.fillText('DEL ELECTRÓN AL PÍXEL', cx(1.5), cy(14.6));
  x.font = '400 16px "IBM Plex Mono", monospace'; x.fillText('placa base · rev A · 2026', cx(1.5), cy(13.8));
  ruido(x, W, H, 6);
  // El relieve va en el canal rojo de la textura de rugosidad/metal (que usa verde y azul): una textura menos
  const im = m.getImageData(0, 0, W, H), ib = b.getImageData(0, 0, W, H);
  for (let i = 0; i < im.data.length; i += 4) im.data[i] = ib.data[i];
  m.putImageData(im, 0, 0);
  const mr = texDe(cm, false);
  return { map: texDe(c), bump: mr, mr };
}

function cilindroFlat(r, h, mat, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.rotation.x = Math.PI / 2; m.castShadow = true;
  return m;
}

function condensador(xw, yw, r = 0.32, h = 0.9) {
  const g = new THREE.Group();
  const cuerpo = cilindroFlat(r, h, M.aluminioOscuro); cuerpo.position.z = h / 2; g.add(cuerpo);
  const tapa = cilindroFlat(r * 0.92, 0.02, M.niquel); tapa.position.z = h + 0.01; g.add(tapa);
  return en(g, xw, yw, Z0);
}

function chipPlano(w, h, lineas, alto = 0.12) {
  const g = new THREE.Group();
  const c = caja(w, h, alto, M.epoxi, 0.02); c.position.z = alto / 2; g.add(c);
  const cal = calcomania(lineas, w * 0.9, h * 0.8); cal.position.z = alto + 0.002; g.add(cal);
  return g;
}

function disipadorAletas(w, h, prof, n, mat) {
  const g = new THREE.Group();
  const base = caja(w, h, prof * 0.3, mat, 0.04); base.position.z = prof * 0.15; g.add(base);
  for (let i = 0; i < n; i++) {
    const a = caja(w / n * 0.55, h, prof * 0.7, mat, 0.02);
    a.position.set(-w / 2 + (i + 0.5) * (w / n), 0, prof * 0.3 + prof * 0.35);
    g.add(a);
  }
  return g;
}

function placaBase(tex) {
  const g = new THREE.Group();
  const tapa = new THREE.MeshStandardMaterial({ map: tex.map, bumpMap: tex.bump, bumpScale: 1.2, roughnessMap: tex.mr, metalnessMap: tex.mr, roughness: 1, metalness: 1 });
  const w = PB.x1 - PB.x0, h = PB.y1 - PB.y0;
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), [M.canto, M.canto, M.canto, M.canto, tapa, M.canto]);
  pcb.position.set((PB.x0 + PB.x1) / 2, (PB.y0 + PB.y1) / 2, PB.z);
  pcb.receiveShadow = true; pcb.castShadow = true;
  g.add(pcb);

  // Zócalo de la CPU
  const marco = caja(4.6, 4.6, 0.45, M.plastico, 0.08); g.add(en(marco, 13, 35, Z0 + 0.22));
  const pines = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshStandardMaterial({ color: 0xc9a660, roughness: 0.35, metalness: 1 }));
  g.add(en(pines, 13, 35, Z0 + 0.3));
  const palanca = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 5.2, 10), M.niquel); palanca.rotation.z = Math.PI / 2; palanca.position.x = -2.6;
  const mango = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 10), M.niquel); mango.position.set(-5.2, -0.35, 0); 
  palancaPivote = new THREE.Group(); palancaPivote.add(palanca, mango);
  g.add(en(palancaPivote, 15.6, 37.55, Z0 + 0.25));
  // Disipadores de los VRM
  const vrm1 = disipadorAletas(8, 1.6, 2.2, 10, M.aluminioOscuro); g.add(en(vrm1, 13.4, 40.6, Z0));
  const vrm2 = disipadorAletas(1.6, 7, 2.2, 1, M.aluminioOscuro); g.add(en(vrm2, 18.1, 34.6, Z0));
  for (let i = 0; i < 6; i++) g.add(chipPlano(0.5, 0.5, ['R15'], 0.25).translateX(10 + i * 0.8).translateY(39.2).translateZ(Z0));
  // Cubierta de la E/S trasera
  const es = caja(1.9, 11, 3.8, M.aluminioOscuro, 0.12); g.add(en(es, 21.2, 35.8, Z0 + 1.9));
  // Ranuras DIMM
  [4.9, 5.85, 6.8, 7.75].forEach((xr, i) => {
    const s = caja(0.62, 13.6, 0.75, i % 2 ? M.plasticoGris : M.plastico, 0.04); g.add(en(s, xr, 35, Z0 + 0.37));
    const pest = caja(0.66, 0.6, 1.0, M.plasticoGris, 0.05); g.add(en(pest, xr, 42.2, Z0 + 0.5)); pestanas.push(pest);
  });
  // PCIe x16 con refuerzo metálico
  const pcie = caja(8.9, 0.75, 1.1, M.plastico, 0.04); g.add(en(pcie, 17, 23.8, Z0 + 0.55));
  const refuerzo = caja(9.1, 0.85, 0.9, M.niquel, 0.04); refuerzo.scale.set(1, 1.02, 1); g.add(en(refuerzo, 17, 23.8, Z0 + 0.48));
  const pcie2 = caja(8.9, 0.75, 1.1, M.plastico, 0.04); g.add(en(pcie2, 17, 15.6, Z0 + 0.55));
  // Chipset
  const chs = caja(4.5, 4.5, 0.9, M.aluminioOscuro, 0.3); g.add(en(chs, 4.6, 18.2, Z0 + 0.45));
  const logo = calcomania(['CHIPSET', 'USB · SATA'], 3, 1.2, { color: 'rgba(230,230,230,.5)' }); g.add(en(logo, 4.6, 18.2, Z0 + 0.91));
  // Cristal del reloj de la placa
  cristalCuarzo = caja(1.1, 0.45, 0.35, M.niquel, 0.17); g.add(en(cristalCuarzo, 9.2, 19.6, Z0 + 0.18));
  const marcaCuarzo = calcomania(['25.000'], 0.8, 0.28, { color: 'rgba(40,40,40,.7)' }); g.add(en(marcaCuarzo, 9.2, 19.6, Z0 + 0.36));
  // Pila CMOS
  const pila = cilindroFlat(1.0, 0.32, M.niquel, 40); g.add(en(pila, 18, 17.2, Z0 + 0.16));
  // BIOS
  g.add(en(chipPlano(0.8, 0.6, ['BIOS']), 14.8, 15, Z0));
  // Conector ATX de 24 pines y de CPU de 8 pines
  const atx = caja(1.0, 5.4, 1.4, M.plastico, 0.05); g.add(en(atx, -1.4, 33.5, Z0 + 0.7));
  const cpu8 = caja(1.9, 1.0, 1.2, M.plastico, 0.05); g.add(en(cpu8, 3.0, 41.9, Z0 + 0.6));
  // SATA
  for (let i = 0; i < 4; i++) g.add(en(caja(0.9, 0.7, 1.1, M.plastico, 0.05), -1.5, 19 + i * 0.9, Z0 + 0.55));
  // Condensadores alrededor del zócalo
  for (let i = 0; i < 8; i++) g.add(condensador(9.6 + i * 0.85, 31.6, 0.3, 0.8));
  for (let i = 0; i < 5; i++) g.add(condensador(16.2, 30.6 + i * 0.9, 0.28, 0.75));
  // Pistas CPU ↔ RAM que se iluminan
  for (let i = 0; i < 8; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.01), new THREE.MeshBasicMaterial({ color: 0x2fd6f0, transparent: true, opacity: 0, toneMapped: false }));
    t.position.set(9.4, 33.8 + i * 0.34, Z0 + 0.012);
    g.add(t); trazasBus.push(t);
  }
  // Tornillos
  [[-1.5, 41.8], [9, 41.8], [21.4, 41.8], [-1.5, 28], [9, 28], [21.4, 28], [-1.5, 13], [9, 13], [21.4, 13]].forEach(([a, e]) => {
    const t = cilindroFlat(0.38, 0.12, M.niquel, 20); g.add(en(t, a, e, Z0 + 0.06));
  });
  return g;
}

// ---------- CPU y su silicio ampliado ----------
function cpuEncapsulado() {
  const g = new THREE.Group();
  const sustrato = caja(3.75, 3.75, 0.12, M.sustrato, 0.03); sustrato.position.z = 0.06; g.add(sustrato);
  const ihs = new THREE.Group(); ihs.position.z = 0.28; g.add(ihs);
  ihs.add(caja(3.2, 3.2, 0.32, M.niquel, 0.12));
  const cal = calcomania(['CPU-8 · 4,0 GHz', 'del electrón al píxel', 'Hecho en silicio'], 2.6, 1.3, { color: 'rgba(60,62,66,.85)' });
  cal.position.z = 0.165; ihs.add(cal);
  const silicio = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.08), new THREE.MeshPhysicalMaterial({ map: texturaSilicio(), roughness: 0.2, metalness: 0.6, iridescence: 1 }));
  silicio.position.z = 0.16; g.add(silicio);
  g.userData.ihs = ihs;
  return g;
}

const REGIONES = {
  puertas: { x: -1.9, y: 2.1, w: 3.6, h: 3.4, tipo: 'logica', nombre: 'Lógica general: millones de puertas' },
  sumador: { x: 1.1, y: 2.5, w: 1.6, h: 1.6, tipo: 'logica', nombre: 'Sumadores' },
  alu: { x: 2.0, y: 2.1, w: 3.6, h: 3.4, tipo: 'logica', nombre: 'ALU' },
  registros: { x: -1.9, y: -0.8, w: 3.6, h: 1.8, tipo: 'memoria', nombre: 'Registros' },
  control: { x: 2.0, y: -0.8, w: 3.6, h: 1.8, tipo: 'control', nombre: 'Unidad de control y decodificador' },
  cache: { x: 0, y: -2.9, w: 7.6, h: 1.9, tipo: 'memoria', nombre: 'Memoria caché' },
};

let silicioCache = null;
function texturaSilicio() {
  return (silicioCache ||= texturaSilicioNueva());
}
function texturaSilicioNueva() {
  const N = 1024, k = N / 8;
  const [c, x] = canvas(N, N);
  const g = x.createLinearGradient(0, 0, N, N);
  g.addColorStop(0, '#3b2d6b'); g.addColorStop(0.35, '#1f5e74'); g.addColorStop(0.6, '#6a4a2a'); g.addColorStop(1, '#4a2c62');
  x.fillStyle = g; x.fillRect(0, 0, N, N);
  const zona = (r, patron) => {
    const x0 = (r.x - r.w / 2 + 4) * k, y0 = (4 - (r.y + r.h / 2)) * k, w = r.w * k, h = r.h * k;
    x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
    patron(x0, y0, w, h); x.restore();
    x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2; x.strokeRect(x0, y0, w, h);
  };
  const aleatorio = (x0, y0, w, h, n, tam, alfa) => {
    for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,220,160' : '120,200,255'},${Math.random() * alfa})`; x.fillRect(x0 + Math.random() * w, y0 + Math.random() * h, Math.random() * tam, Math.random() * tam * 0.6); }
  };
  zona(REGIONES.puertas, (a, b, w, h) => aleatorio(a, b, w, h, 6000, 10, 0.35));
  zona(REGIONES.alu, (a, b, w, h) => { aleatorio(a, b, w, h, 4000, 8, 0.4); for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(255,200,120,.12)'; x.fillRect(a + i * w / 16, b, 2, h); } });
  zona(REGIONES.registros, (a, b, w, h) => { for (let i = 0; i < w; i += 6) for (let j = 0; j < h; j += 9) { x.fillStyle = `rgba(160,230,255,${0.12 + ((i * j) % 7) / 40})`; x.fillRect(a + i, b + j, 4, 6); } });
  zona(REGIONES.control, (a, b, w, h) => aleatorio(a, b, w, h, 3000, 18, 0.3));
  zona(REGIONES.cache, (a, b, w, h) => { for (let i = 0; i < w; i += 4) for (let j = 0; j < h; j += 4) { x.fillStyle = `rgba(200,180,255,${0.15 + Math.random() * 0.1})`; x.fillRect(a + i, b + j, 3, 3); } });
  // Rejilla de metalización
  x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 1;
  for (let i = 0; i < N; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, N); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(N, i); x.stroke(); }
  // Anillo de pads
  x.fillStyle = 'rgba(230,200,120,.8)';
  for (let i = 12; i < N - 12; i += 22) { x.fillRect(i, 6, 12, 10); x.fillRect(i, N - 16, 12, 10); x.fillRect(6, i, 10, 12); x.fillRect(N - 16, i, 10, 12); }
  return texDe(c);
}

function silicioAmpliado() {
  const g = new THREE.Group();
  const base = caja(9.6, 9.6, 0.5, M.sustrato, 0.08); base.position.z = -0.3; g.add(base);
  for (let i = 0; i < 60; i++) {
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), M.oro);
    bola.position.set(-4.5 + (i % 10) * 1.0, -4.5 + Math.floor(i / 10) * 1.8, -0.6); g.add(bola);
  }
  const die = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 0.25), [M.epoxi, M.epoxi, M.epoxi, M.epoxi,
    new THREE.MeshPhysicalMaterial({ map: texturaSilicio(), roughness: 0.18, metalness: 0.6, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1, clearcoatRoughness: 0.1 }), M.epoxi]);
  die.position.z = 0.1; die.castShadow = true; g.add(die);
  Object.entries(REGIONES).forEach(([id, r]) => {
    const mat = new THREE.MeshBasicMaterial({ color: COLOR[r.tipo], transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), mat);
    p.position.set(r.x, r.y, 0.24);
    const borde = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(r.w, r.h)), new THREE.LineBasicMaterial({ color: COLOR[r.tipo], transparent: true, opacity: 0, toneMapped: false }));
    borde.position.copy(p.position);
    g.add(p, borde);
    regiones[id] = { mat, borde, objetivo: 0, ...r };
  });
  // Chispas: transistores conmutando
  const pts = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { pts[i * 3] = (Math.random() - 0.5) * 7.6; pts[i * 3 + 1] = (Math.random() - 0.5) * 7.6; pts[i * 3 + 2] = 0.26; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const chispas = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffc860, size: 0.05, transparent: true, opacity: 0, toneMapped: false }));
  g.add(chispas);
  g.userData.chispas = chispas;
  g.position.set(13, 35, 6);
  g.scale.setScalar(0.001);
  g.visible = false;
  return g;
}

// ---------- Ventilador ----------
function ventilador(diam, grosor = 2.5, color = M.plastico) {
  const g = new THREE.Group();
  const marco = new THREE.Group();
  const lado = diam;
  const anillo = new THREE.Mesh(new THREE.TorusGeometry(diam / 2 - 0.35, 0.35, 10, 48), color); anillo.scale.z = grosor / 0.7; marco.add(anillo);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const esq = caja(1.6, 1.6, grosor, color, 0.2); esq.position.set(a * (lado / 2 - 0.8), b * (lado / 2 - 0.8), 0); marco.add(esq);
  }
  for (const s of [-1, 1]) { const barra = caja(lado, 0.5, grosor, color, 0.1); barra.position.y = s * (lado / 2 - 0.25); marco.add(barra); const barra2 = barra.clone(); barra2.rotation.z = Math.PI / 2; barra2.position.set(s * (lado / 2 - 0.25), 0, 0); marco.add(barra2); }
  g.add(marco);
  const rotor = new THREE.Group();
  const buje = new THREE.Mesh(new THREE.CylinderGeometry(diam * 0.17, diam * 0.17, grosor * 0.8, 32), M.plasticoGris); buje.rotation.x = Math.PI / 2; rotor.add(buje);
  const pegat = new THREE.Mesh(new THREE.CircleGeometry(diam * 0.16, 32), new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.4, metalness: 0.4 }));
  pegat.position.z = grosor * 0.41; rotor.add(pegat);
  const pala = new THREE.BoxGeometry(diam * 0.3, diam * 0.16, 0.12);
  pala.translate(diam * 0.31, 0, 0);
  const matPala = new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.45, metalness: 0.1 });
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Mesh(pala, matPala);
    p.rotation.z = (i / 7) * Math.PI * 2; p.rotation.x = 0.45; p.castShadow = true;
    rotor.add(p);
  }
  g.add(rotor);
  g.userData.rotor = rotor;
  ventiladores.push(g);
  return g;
}

// ---------- Piezas ----------
function pieza(id, nombre, tipo, ancla, desde) {
  const grupo = new THREE.Group();
  grupo.visible = false;
  scene.add(grupo);
  piezas[id] = { id, grupo, nombre, tipo, ancla: new THREE.Vector3(...ancla), desde: new THREE.Vector3(...desde), anim: null, on: false };
  return grupo;
}

function cableTubo(puntos, r = 0.35, mat = M.cable) {
  const curva = new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 64, r, 10, false), mat);
  m.castShadow = true;
  return m;
}

function chasis() {
  const g = new THREE.Group();
  const W = 45, H = 45, D = 21;
  // Bandeja (lado lejano), techo, suelo, trasera y frontal
  g.add(en(caja(W, H, 0.4, M.chapaMate, 0.1), 0, H / 2, -D / 2));
  g.add(en(caja(W, 0.4, D, M.chapa, 0.1), 0, H, 0));
  g.add(en(caja(W, 0.4, D, M.chapa, 0.1), 0, 0.2, 0));
  const trasera = new THREE.Group();
  trasera.add(en(caja(0.4, 14, D, M.chapa, 0.05), 0, 37.8, 0));
  trasera.add(en(caja(0.4, 30, 7, M.chapa, 0.05), 0, 15, -7));
  trasera.add(en(caja(0.4, 30, 7, M.chapa, 0.05), 0, 15, 7));
  for (let i = 0; i < 7; i++) if (i !== 2) trasera.add(en(caja(0.5, 1.2, 6.6, M.chapa, 0.04), 0.1, 26 - i * 2.05, 0)); // tapas de ranura
  g.add(en(trasera, W / 2 - 0.2, 0, 0));
  // Frontal: marco + malla
  g.add(en(caja(1.6, H, D, M.chapa, 0.4), -W / 2 - 0.6, H / 2, 0));
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(D - 3, H - 4), M.malla); malla.rotation.y = -Math.PI / 2;
  g.add(en(malla, -W / 2 - 1.42, H / 2, 0));
  const boton = cilindroFlat(0.6, 0.3, M.aluminio, 32); boton.rotation.set(0, 0, Math.PI / 2); boton.geometry = new THREE.CylinderGeometry(0.6, 0.6, 0.3, 32); boton.rotation.set(0, 0, Math.PI / 2);
  g.add(en(boton, -W / 2 - 1.5, H - 2.5, 6.5));
  const ledPower = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.6), new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }));
  g.add(en(ledPower, -W / 2 - 1.43, H - 4, 6.5));
  g.userData.ledPower = ledPower;
  // Patas
  [[-19, -8], [19, -8], [-19, 8], [19, 8]].forEach(([a, b]) => g.add(en(caja(4, 1, 2.4, M.plastico, 0.3), a, -0.5, b)));
  // Marco del lado del cristal
  for (const [w, h, x, y] of [[W, 0.8, 0, H - 0.4], [W, 0.8, 0, 0.4], [0.8, H, -W / 2 + 0.4, H / 2], [0.8, H, W / 2 - 0.4, H / 2]]) g.add(en(caja(w, h, 0.6, M.chapa, 0.1), x, y, D / 2 - 0.3));
  // Ventiladores frontales y trasero (montados de serie)
  const v1 = ventilador(14); v1.rotation.y = Math.PI / 2; g.add(en(v1, -W / 2 + 1.6, 31, 0));
  const v2 = ventilador(14); v2.rotation.y = Math.PI / 2; g.add(en(v2, -W / 2 + 1.6, 16, 0));
  const v3 = ventilador(12); v3.rotation.y = -Math.PI / 2; g.add(en(v3, W / 2 - 1.6, 36, 2));
  return g;
}

function montar(tex) {
  let g;
  // Fuente de alimentación
  g = pieza('fuente', 'Fuente de alimentación', 'fisica', [12, 9.6, 5.8], [24, 0, 0]);
  g.add(en(caja(16, 0.5, 15, M.chapaMate, 0.1), 13.6, 0.85, -2));
  const tapaPsu = new THREE.Group(); g.add(tapaPsu);
  tapaPsu.add(en(caja(16, 8.1, 15, M.chapaMate, 0.25), 13.6, 5.15, -2));
  const peg = calcomania(['FUENTE 650 W', '230 V ~ → 12 V · 5 V · 3,3 V', '80 PLUS'], 9, 4, { fondo: '#a8a69f', color: '#1b1b1b', peso: 600 });
  tapaPsu.add(en(peg, 12.6, 4.9, 5.52));
  piezas.fuente.ref = { tapa: tapaPsu };
  const rejilla = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.12, 8, 48), M.niquel); rejilla.rotation.x = Math.PI / 2; g.add(en(rejilla, 13.6, 0.58, -2));
  // Cables: salen de la cara de la fuente, suben por el canal izquierdo (lejos de la gráfica y de la placa)
  // y entran en su conector: el de 24 pines de lado, el de 8 pines de la CPU desde arriba.
  const zAtx = Z0 + 0.7, zCpu8 = Z0 + 0.6;
  const cab1 = cableTubo([[5.3, 6.2, 0], [3.5, 6.4, 0], [-4, 7.2, -2], [-7.4, 10, -4.8], [-7.6, 20, -6.2], [-7.4, 29, -6.8], [-6.4, 33.5, zAtx], [-3.3, 33.5, zAtx]], 0.8, M.cableAtx);
  const cab2 = cableTubo([[5.3, 7.9, -3], [3.5, 8.1, -3], [-4, 8.9, -4.4], [-9, 12, -6], [-9.2, 25, -7.4], [-8.8, 40, -7.8], [-6, 43.8, zCpu8], [0, 44.1, zCpu8], [2.4, 44.15, zCpu8], [3, 43.9, zCpu8], [3, 43.4, zCpu8]], 0.45, M.cableCpu);
  const clavija24 = caja(1.4, 5.6, 1.5, M.plastico, 0.08); clavija24.position.set(-2.6, 33.5, zAtx);
  const clavija8 = caja(2.1, 1.0, 1.3, M.plastico, 0.08); clavija8.position.set(3.0, 42.9, zCpu8);
  const enchufe1 = caja(0.6, 2.2, 2.4, M.plastico, 0.08); enchufe1.position.set(5.3, 6.2, 0);
  const enchufe2 = caja(0.6, 1.4, 1.6, M.plastico, 0.08); enchufe2.position.set(5.3, 7.9, -3);
  g.add(cab1, cab2, clavija24, clavija8, enchufe1, enchufe2); piezas.fuente.cables = [cab1, cab2];
  piezas.fuente.clavijas = [clavija24, clavija8];

  // Placa base
  g = pieza('placabase', 'Placa base', 'fisica', [4, 20, Z0 + 1], [0, 0, -0.01]);
  g.add(placaBase(tex));
  piezas.placabase.ref = {};
  piezas.placabase.desde.set(-30, 4, 0);

  // CPU
  g = pieza('cpu', 'CPU: miles de millones de transistores', 'logica', [13, 35, Z0 + 1], [0, 0, 8]);
  const enc = cpuEncapsulado(); g.add(en(enc, 13, 35, Z0 + 0.42)); piezas.cpu.ref = { ihs: enc.userData.ihs };

  // Disipador de torre
  g = pieza('disipador', 'Disipador y ventilador de la CPU', 'control', [10, 41.5, 7], [0, 0, 14]);
  const baseCu = caja(4, 4, 0.6, M.cobre, 0.1); g.add(en(baseCu, 13, 35, Z0 + 0.95));
  // Los tubos salen de la base por los lados y suben en U atravesando la pila de aletas
  for (let i = 0; i < 4; i++) {
    const lado = i < 2 ? -1 : 1, x0 = 12.4 + i * 0.4, xs = 13.6 + lado * (1.5 + (i % 2) * 0.7);
    const tubo = cableTubo([[x0, 35, Z0 + 1.0], [(x0 + xs) / 2 + lado * 0.4, 35, Z0 + 1.2], [xs, 35, Z0 + 3], [xs, 35, -2], [xs, 35, 6.6]], 0.3, M.cobre);
    g.add(tubo);
  }
  const matAleta = M.aletas.clone(); matAleta.transparent = true;
  matAleta.userData.pila = true; // 46 capas: en rayos X se apilarían hasta formar una neblina, así que se ocultan
  const aletas = [];
  for (let i = 0; i < 46; i++) {
    const aleta = caja(5.2, 12.5, 0.06, matAleta, 0); g.add(en(aleta, 13.6, 35, -5.2 + i * 0.26)); aletas.push(aleta);
  }
  const matTapaDis = M.niquel.clone(); matTapaDis.transparent = true;
  const tapaDis = caja(5.4, 12.7, 0.3, matTapaDis, 0.1); g.add(en(tapaDis, 13.6, 35, 6.9));
  const vcpu = ventilador(12, 2.5, M.ventiladorCpu); vcpu.rotation.y = Math.PI / 2; g.add(en(vcpu, 9.7, 35, 0.8));
  piezas.disipador.ref = { matAleta, matTapaDis, vcpu, aletas };

  // RAM
  g = pieza('ram', 'Memoria RAM: 2 módulos', 'memoria', [6.3, 42.3, -4.6], [0, 0, 10]);
  const ladosRam = []; piezas.ram.ref = { lados: ladosRam };
  [5.85, 7.75].forEach((xr) => {
    const m = new THREE.Group();
    const pcb = caja(0.12, 13.3, 3.1, M.pcbNegro, 0.02); m.add(en(pcb, 0, 0, 1.55));
    for (const s of [-1, 1]) {
      const lado = new THREE.Group(); lado.userData.s = s; m.add(lado);
      const esp = caja(0.14, 13.4, 3.2, M.anodizadoRam, 0.06); lado.add(en(esp, s * 0.14, 0, 1.75));
      const franja = caja(0.02, 13.4, 0.35, M.aluminio, 0); lado.add(en(franja, s * 0.215, 0, 3.0));
      const etq = calcomania(['DDR5 · 32 GB', '6000 MT/s'], 6, 1.1, { color: 'rgba(230,230,230,.75)' });
      etq.rotation.y = s * Math.PI / 2; lado.add(en(etq, s * 0.212, 0, 1.6));
      ladosRam.push(lado);
      for (let i = 0; i < 8; i++) {
        const ch = chipPlano(1.2, 1.0, ['DRAM'], 0.08); ch.rotation.y = s * Math.PI / 2;
        m.add(en(ch, s * 0.06, -5.6 + i * 1.6, 1.7));
      }
    }
    const contactos = new THREE.Mesh(new THREE.BoxGeometry(0.14, 13, 0.3), M.oro); m.add(en(contactos, 0, 0, 0.1));
    g.add(en(m, xr, 35, Z0 + 0.3));
  });

  // SSD M.2
  g = pieza('ssd', 'SSD M.2: aquí viven los programas', 'memoria', [11.5, 27.5, Z0 + 1.2], [0, 0, 7]);
  const ssd = new THREE.Group();
  ssd.add(en(caja(8, 2.2, 0.08, M.pcbSsd, 0.02), 0, 0, 0.04));
  const nand = chipPlano(2.2, 1.6, ['NAND', '1 TB'], 0.14); ssd.add(en(nand, -1.6, 0, 0.08));
  ssd.add(en(chipPlano(2.2, 1.6, ['NAND', '1 TB'], 0.14), 1.3, 0, 0.08));
  ssd.add(en(chipPlano(1.2, 1.2, ['CTRL'], 0.14), 3.2, 0, 0.08));
  const pegSsd = calcomania(['SSD NVMe 2 TB'], 5.2, 0.9, { fondo: '#1d1f24', color: '#d0d0d0' }); ssd.add(en(pegSsd, 0, 0, 0.235));
  piezas.ssd.ref = { nand, pegSsd, ssd };
  ssd.add(en(new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.0, 0.05), M.oro), -4.1, 0, 0.04));
  g.add(en(ssd, 11.5, 27.5, Z0 + 0.4));

  // Tarjeta gráfica
  g = pieza('grafica', 'Tarjeta gráfica: convierte bytes en píxeles', 'salida', [2, 19.2, 3.6], [0, 0, 16]);
  const gpu = new THREE.Group();
  const carcasa = new THREE.Group(); gpu.add(carcasa);
  const trasera = new THREE.Group(); gpu.add(trasera);
  const cuerpo = caja(27, 3.4, 11.4, M.carcasaGpu, 0.4); carcasa.add(en(cuerpo, 0, -0.4, 0));
  const backplate = caja(26.6, 0.25, 11, M.aluminioOscuro, 0.06); trasera.add(en(backplate, 0, 2.2, 0));
  const tira = new THREE.Mesh(new THREE.BoxGeometry(18, 0.08, 0.18), new THREE.MeshBasicMaterial({ color: 0x241a40, toneMapped: false }));
  trasera.add(en(tira, -3, 2.36, 4.8)); gpu.userData.tira = tira;
  const marcaGpu = calcomania(['GPU · 8 GB'], 6, 0.9, { color: 'rgba(220,220,220,.7)' }); marcaGpu.rotation.x = -Math.PI / 2;
  trasera.add(en(marcaGpu, 6, 2.34, 2));
  for (const xv of [-7, 3.5]) { const v = ventilador(9, 0.9); v.rotation.x = Math.PI / 2; carcasa.add(en(v, xv, -2.3, 0)); }
  const lado = calcomania(['DEL ELECTRÓN AL PÍXEL'], 12, 1.2, { color: 'rgba(200,200,205,.55)' }); carcasa.add(en(lado, -4, -0.4, 5.71));
  const bracket = caja(0.2, 5.5, 12, M.niquel, 0.04); gpu.add(en(bracket, 13.6, -0.2, 0.2));
  gpu.add(en(new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.15, 0.9), M.oro), 4.4, 2.6, -5.9));
  g.add(en(gpu, 8.6, 21.2, -2.6));
  piezas.grafica.ref = { carcasa, trasera, gpu };

  // Monitor
  g = pieza('monitor', 'Monitor', 'salida', [48, 42, 12], [0, -6, -10]);
  {
    const soporte = new THREE.Group(); soporte.position.set(54, 0, 10); soporte.rotation.y = -0.3;
    const ajuste = new THREE.Group(); ajuste.position.set(-52, 0, 5);
    scene.add(soporte); soporte.add(ajuste); ajuste.add(g);
  }
  const pie = caja(18, 0.7, 12, M.aluminio, 0.3); g.add(en(pie, 52, 0.35, -4));
  const cuello = caja(5, 18, 1.4, M.aluminio, 0.4); g.add(en(cuello, 52, 9.5, -7));
  const panel = caja(56, 33, 1.6, M.chapaMate, 0.5); g.add(en(panel, 52, 25, -5));
  const [cs, xs] = canvas(1024, 576);
  pantallaCtx = xs; pantallaTex = texDe(cs);
  const pant = new THREE.Mesh(new THREE.PlaneGeometry(54.4, 30.6), new THREE.MeshBasicMaterial({ map: pantallaTex, toneMapped: false }));
  g.add(en(pant, 52, 25.4, -4.18));
  piezas.monitor.ref = { pant };
  // Del puerto de la gráfica (en el hueco de las ranuras, fuera de la caja) al suelo, rodea el pie y sube a la entrada trasera del monitor
  const cableMon = cableTubo([[22.9, 21.4, -1.2], [24.3, 19.5, -1.6], [25.4, 8, -2], [26.8, 0.6, -0.5], [36, 0.5, 1.4], [44, 1.2, 2.6], [46.5, 2.5, 2.6], [49.2, 8.5, 5], [50.3, 12.6, 7.92]], 0.35, M.cableVideo);
  const conectorMon = caja(1.6, 0.8, 1.2, M.plastico, 0.05); conectorMon.position.set(22.9, 21.4, -1.2);
  const conectorMon2 = caja(1.4, 0.9, 0.7, M.plastico, 0.05); conectorMon2.position.set(50.3, 12.6, 7.92); conectorMon2.rotation.y = -0.3; piezas.grafica.grupo.add(cableMon, conectorMon, conectorMon2);

  // Cristal lateral
  g = pieza('cristal', 'Panel de cristal', 'salida', [0, 44, 10.6], [0, 0, 14]);
  const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), M.cristal); g.add(en(vidrio, 0, 22.5, 10.55));
  vidrio.castShadow = false;
  piezas.cristal.ref = { vidrio };

  // Disco duro de 3,5": abajo a la izquierda, con su cable de datos (SATA) a la placa y el de corriente a la fuente
  g = pieza('hdd', 'Disco duro: platos magnéticos que giran', 'memoria', [-12, 5, 3], [-2, 0, 12]);
  {
    const hdd = new THREE.Group();
    // Carcasa abierta por arriba: fondo y cuatro paredes, para que al levantar la tapa se vea el plato
    hdd.add(en(caja(14.7, 0.8, 10.2, M.aluminio, 0.15), 0, -0.8, 0));
    for (const [w, d, x, z] of [[14.7, 0.4, 0, -4.9], [14.7, 0.4, 0, 4.9], [0.4, 10.2, -7.15, 0], [0.4, 10.2, 7.15, 0]]) hdd.add(en(caja(w, 2.4, d, M.aluminio, 0.1), x, 0, z));
    const tapaHdd = new THREE.Group(); hdd.add(tapaHdd);
    tapaHdd.add(en(caja(14.5, 0.2, 10, M.niquel, 0.08), 0, 1.3, 0));
    const pegHdd = calcomania(['DISCO DURO 4 TB', '7200 rpm · SATA'], 7, 2.2, { fondo: '#e9e7e1', color: '#1b1b1b', peso: 600 });
    pegHdd.rotation.x = -Math.PI / 2; tapaHdd.add(en(pegHdd, -1.5, 1.42, 0));
    const pcbHdd = caja(10, 0.12, 8, M.pcbSsd, 0.02); hdd.add(en(pcbHdd, 0.5, -1.26, 0));
    for (const dz of [-2.4, 0.4]) hdd.add(en(caja(0.3, 0.9, dz < 0 ? 2.2 : 1.4, M.plastico, 0.05), 7.45, -0.3, dz));
    // Interior: plato espejo, eje y brazo lector
    const [cvP, xP] = canvas(512, 512);
    xP.fillStyle = '#b9bec7'; xP.fillRect(0, 0, 512, 512);
    for (let rr = 60; rr < 256; rr += 3) { xP.strokeStyle = `rgba(${rr % 2 ? '255,255,255' : '40,44,52'},${0.06 + (rr % 7) * 0.012})`; xP.lineWidth = 1.5; xP.beginPath(); xP.arc(256, 256, rr, 0, 7); xP.stroke(); }
    const platoMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: texDe(cvP), metalness: 0.85, roughness: 0.16, clearcoat: 1, envMapIntensity: 1.6 });
    const plato = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.12, 64), platoMat); plato.position.set(-2.2, 0.0, 0); hdd.add(plato);
    const eje = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.4, 32), M.niquel); eje.position.set(-2.2, 0.15, 0); hdd.add(eje);
    const brazoPiv = new THREE.Group(); brazoPiv.position.set(4.6, 0.25, 3.6); hdd.add(brazoPiv);
    const brazo = caja(6.4, 0.14, 0.75, M.aluminio, 0.05); brazo.position.set(-3, 0, -1.3); brazo.rotation.y = 0.42; brazoPiv.add(brazo);
    const cabeza = caja(0.5, 0.1, 0.4, M.cobre, 0.02); cabeza.position.set(-5.9, -0.05, -2.6); brazoPiv.add(cabeza);
    brazoPiv.add(en(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.35, 24), M.niquel), 0, 0, 0));
    g.add(en(hdd, -12, 2.2, -2));
    const sataDatos = cableTubo([[-4.65, 1.9, -4.4], [-3.4, 2.2, -5.2], [-1.4, 6, -7.4], [-0.8, 11.5, -8.0], [0.2, 15.5, -8.0], [0.9, 18.6, -7.9]], 0.22, M.cableDatos);
    const sataCorr = cableTubo([[5.3, 3.4, 3.4], [2, 3.2, 3], [-2.5, 2.4, 0.8], [-4.65, 1.9, -1.6]], 0.3, M.cable);
    const clavijaSata = caja(0.8, 0.5, 1.2, M.plastico, 0.05); clavijaSata.position.set(0.9, 18.8, -7.85);
    g.add(sataDatos, sataCorr, clavijaSata);
    piezas.hdd.cables = [sataDatos, sataCorr]; piezas.hdd.clavijas = [clavijaSata];
    piezas.hdd.ref = { tapaHdd, plato, brazoPiv, cabeza, hdd };
  }

  // Teclado: lo que escribes se convierte en bytes
  g = pieza('teclado', 'Teclado: cada tecla es un interruptor', 'entrada', [48, 3, 27], [0, 0, 18]);
  {
    const tec = new THREE.Group(); tec.position.set(48, 0, 28); tec.rotation.y = -0.22;
    const base = caja(37, 1.1, 12.6, M.aluminioOscuro, 0.4); tec.add(en(base, 0, 0.55, 0));
    const capsMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.6 });
    const capsMat2 = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.55 });
    const interMat = new THREE.MeshStandardMaterial({ color: 0xd13a3a, roughness: 0.45 });
    const filas = [
      ['Esc', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', "'", '¡', '⌫', 'Supr'],
      ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '`', '+', '↵'],
      ['Bloq', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ', '´', 'Ç'],
      ['⇧', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '-', '⇧'],
      ['Ctrl', 'Alt', '', 'Alt Gr', 'Ctrl'],
    ];
    // Todas las letras en una sola textura; cada tecla lleva su trozo
    const [cvT, xT] = canvas(1024, 320), celda = 64;
    xT.textAlign = 'center'; xT.textBaseline = 'middle'; xT.fillStyle = '#e8eaee';
    const capas = new THREE.Group(), inters = new THREE.Group(), letras = new THREE.Group(); tec.add(inters, capas, letras);
    const matLetras = new THREE.MeshBasicMaterial({ map: texDe(cvT), alphaTest: 0.05, alphaToCoverage: true });
    let n = 0;
    filas.forEach((fila, f) => {
      const anchos = f === 4 ? [3, 3, 16.2, 3, 3] : fila.map(() => 34.4 / fila.length);
      let x0 = -17.2 + (f === 4 ? (34.4 - 28.2 - 4 * 0.35) / 2 : 0);
      fila.forEach((txt, i) => {
        const ancho = anchos[i], x = x0 + ancho / 2, z = -4.6 + f * 2.3; x0 += ancho + (f === 4 ? 0.35 : 0);
        const especial = txt.length > 1 || i === 0 || i === fila.length - 1;
        const cap = en(caja(ancho - 0.35, 0.7, 1.95, especial ? capsMat2 : capsMat, 0.18), x, 1.55, z); cap.userData.y0 = 1.55; capas.add(cap);
        inters.add(en(caja(0.9, 0.5, 0.9, interMat, 0.06), x, 1.2, z));
        const cx = (n % 16) * celda, cy = Math.floor(n / 16) * celda;
        xT.fillStyle = especial ? '#2a2d33' : '#e8eaee';
        xT.font = `600 ${txt.length > 2 ? 17 : txt.length > 1 ? 22 : 34}px "IBM Plex Sans", sans-serif`;
        xT.fillText(txt, cx + celda / 2, cy + celda / 2 + 1);
        const geo = new THREE.PlaneGeometry(1.3, 1.3), uv = geo.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + uv.getX(k) * celda) / 1024, 1 - (cy + (1 - uv.getY(k)) * celda) / 320);
        const etq = new THREE.Mesh(geo, matLetras); etq.rotation.x = -Math.PI / 2;
        etq.position.set(x - (ancho > 3 ? ancho / 2 - 1 : 0), 1.92, z); etq.userData.y0 = 1.92; letras.add(etq);
        n++;
      });
    });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.4), new THREE.MeshBasicMaterial({ color: 0x4dd9ff, toneMapped: false })); led.position.set(16.5, 1.12, -5.8); tec.add(led);
    // Placa del teclado: las pistas forman una rejilla de filas (horizontales) y columnas (verticales)
    {
      const [cv, x] = canvas(1024, 352);
      x.fillStyle = '#1d6a46'; x.fillRect(0, 0, 1024, 352);
      x.strokeStyle = 'rgba(214,170,90,.85)'; x.lineWidth = 3;
      for (let f = 0; f < 5; f++) { const y = 40 + f * 66; x.beginPath(); x.moveTo(10, y); x.lineTo(1014, y); x.stroke(); }
      x.strokeStyle = 'rgba(120,200,160,.7)'; x.lineWidth = 2;
      for (let c = 0; c < 15; c++) { const xx = 34 + c * 68; x.beginPath(); x.moveTo(xx, 10); x.lineTo(xx, 342); x.stroke(); }
      x.fillStyle = 'rgba(230,230,230,.6)'; x.font = '600 14px "IBM Plex Mono", monospace';
      x.fillText('FILAS ─   COLUMNAS │   matriz 5 × 15', 620, 340);
      const pcbTec = new THREE.Mesh(new THREE.BoxGeometry(35.6, 0.08, 12), new THREE.MeshStandardMaterial({ map: texDe(cv), roughness: 0.5 }));
      pcbTec.position.set(0, 1.14, 0); pcbTec.visible = false; tec.add(pcbTec); tec.userData.pcb = pcbTec;
      const diodo = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });
      capas.children.forEach((c) => { const d = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.25), diodo); d.position.set(c.position.x + 0.75, 1.24, c.position.z + 0.6); inters.add(d); d.userData.diodo = true; });
      const mcu = chipPlano(1.6, 1.6, ['MCU'], 0.15); mcu.rotation.x = -Math.PI / 2; tec.add(en(mcu, 12.5, 1.18, -5.95));
      const usb = caja(1.0, 0.35, 0.8, M.niquel, 0.12); tec.add(en(usb, 14.5, 0.6, -6.45));
    }
    g.add(tec);
    letras.userData.nombres = filas.flat();
    piezas.teclado.ref = { capas, inters, letras, tec };
  }

  // Ratón: un sensor óptico fotografía la mesa miles de veces por segundo
  g = pieza('raton', 'Ratón: una cámara que mira la mesa', 'entrada', [71, 4, 27], [10, 0, 14]);
  {
    const rat = new THREE.Group(); rat.position.set(72, 0, 27); rat.rotation.y = -0.3;
    const baseR = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.5, 32), M.plasticoGris); baseR.scale.z = 1.6; baseR.position.y = 0.3; rat.add(baseR);
    const concha = new THREE.Mesh(new THREE.SphereGeometry(2, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x23262c, roughness: 0.35, clearcoat: 0.8 }));
    concha.scale.set(1, 0.85, 1.6); concha.position.y = 0.5;
    const tapaR = new THREE.Group(); tapaR.add(concha);
    // Botones izquierdo y derecho: dos conchas más claras sobre la mitad delantera, separadas por una ranura
    const matBoton = new THREE.MeshPhysicalMaterial({ color: 0x6b7380, roughness: 0.28, clearcoat: 1, side: THREE.DoubleSide });
    const botones = [];
    for (const [ini, lon] of [[Math.PI * 1.5 + 0.09, Math.PI / 2 - 0.12], [Math.PI + 0.03, Math.PI / 2 - 0.12]]) {
      const piv = new THREE.Group(); piv.position.set(0, 0.5, 0.6); tapaR.add(piv);
      const boton = new THREE.Mesh(new THREE.SphereGeometry(2, 32, 20, ini, lon, 0.12, 1.2), matBoton);
      boton.scale.set(1.04, 0.9, 1.65); boton.position.set(0, 0.02, -0.6); piv.add(boton); botones.push(piv);
    }
    for (const dz of [-0.2, 0.9]) { const lat = caja(0.25, 0.45, 0.8, matBoton, 0.08); lat.position.set(-2.0, 1.0, dz); tapaR.add(lat); }
    // La rueda gira sobre su propio eje (x): el cilindro va dentro de un soporte ya tumbado
    const ejeRueda = new THREE.Group(); ejeRueda.position.set(0, 2.02, -1.3); ejeRueda.rotation.z = Math.PI / 2; tapaR.add(ejeRueda);
    const rueda = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 28), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.85 })); ejeRueda.add(rueda);
    for (let i = 0; i < 14; i++) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.27, 0.05), M.plasticoGris); const a = (i / 14) * Math.PI * 2; d.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34); d.rotation.y = -a; rueda.add(d); }
    rat.add(tapaR);
    const rayo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
    rayo.position.set(0, 0.45, 0.55); rayo.rotation.x = 0.5; rat.add(rayo);
    const punto = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
    punto.rotation.x = -Math.PI / 2; punto.position.set(0, 0.03, 0.3); rat.add(punto);
    // Placa del ratón: microinterruptores bajo cada botón, codificador de la rueda, sensor con lente, chip y pila
    const [cvR, xR] = canvas(256, 384);
    xR.fillStyle = '#1d6a46'; xR.fillRect(0, 0, 256, 384);
    xR.strokeStyle = 'rgba(214,170,90,.85)'; xR.lineWidth = 3;
    [[60, 40, 128, 200], [196, 40, 128, 200], [128, 90, 128, 200], [128, 200, 128, 300], [70, 300, 128, 300]].forEach(([a, b, c, d]) => { xR.beginPath(); xR.moveTo(a, b); xR.lineTo(a, (b + d) / 2); xR.lineTo(c, (b + d) / 2); xR.lineTo(c, d); xR.stroke(); });
    const placaR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 4.4), new THREE.MeshStandardMaterial({ map: texDe(cvR), roughness: 0.5 }));
    placaR.position.set(0, 0.6, 0); rat.add(placaR);
    const microMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 });
    const micros = [-0.75, 0.75].map((x) => {
      const m = new THREE.Group(); m.position.set(x, 0.65, -1.6); rat.add(m);
      m.add(en(caja(0.7, 0.45, 0.55, microMat, 0.05), 0, 0.22, 0));
      const pulsador = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xd13a3a })); pulsador.position.y = 0.52; m.add(pulsador);
      m.userData.pulsador = pulsador; return m;
    });
    const encoder = caja(0.5, 0.55, 0.5, M.plasticoGris, 0.05); rat.add(en(encoder, 0.45, 0.93, -1.3));
    const sensor = caja(0.9, 0.35, 0.9, M.plastico, 0.05); rat.add(en(sensor, 0, 0.82, 0.3));
    const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 24), new THREE.MeshStandardMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.1 })); lente.position.set(0, 0.55, 0.3); rat.add(lente);
    const mcuR = chipPlano(0.8, 0.8, ['MCU'], 0.1); mcuR.rotation.x = -Math.PI / 2; rat.add(en(mcuR, -0.6, 0.66, 1.1));
    const pila = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 1.9, 24), new THREE.MeshStandardMaterial({ color: 0x2f6fd6, roughness: 0.35, metalness: 0.3 })); pila.rotation.x = Math.PI / 2; pila.position.set(0.85, 0.98, 0.9); rat.add(pila);
    const luz = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 24), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0, toneMapped: false })); luz.position.set(0, 0.25, 0.3); luz.rotation.x = Math.PI; rat.add(luz);
    g.add(rat);
    piezas.raton.ref = { tapaR, luz, rueda, rayo, punto, botones, micros };
  }
}

// ---------- Pantalla del monitor ----------
let firmaPantalla = '', barrido = null;
function pintarPantalla(cpu) {
  const x = pantallaCtx, W = 1024, H = 576;
  const tA0 = arranqueT0 ? performance.now() - arranqueT0 : 1e9;
  // En «Móntalo tú» no hay imagen hasta que el monitor y la gráfica están en su sitio
  const sinCable = enMontaje && !(montadas.has('monitor') && montadas.has('grafica'));
  const firma = tA0 < 3000 ? 'b' + Math.floor(tA0 / 300) + '.' + (Math.floor(tA0 / 400) % 2) : (encendida ? 'e' : 'a') + (sinCable ? 'x' : '') + cpu.mem.slice(VIDEO).join(',');
  if (firma === firmaPantalla) return;
  firmaPantalla = firma;
  x.fillStyle = '#04030a'; x.fillRect(0, 0, W, H);
  const hay = !sinCable && cpu.mem.slice(VIDEO).some((v) => v);
  const lado = 52, x0 = (W - lado * 8) / 2, y0 = (H - lado * 8) / 2;
  const tA = arranqueT0 ? performance.now() - arranqueT0 : 1e9;
  if (tA < 3000) {
    const lineas = ['DEL ELECTRÓN AL PÍXEL · BIOS rev A', '', 'CPU de juguete, 8 bits ...... OK', 'Memoria: 32 bytes ........... OK', 'Vídeo: 8 × 8 píxeles ........ OK', 'Programa de prueba ........... OK', '', 'Cargando el programa en la RAM…'];
    const n = Math.min(lineas.length, Math.floor(tA / 300));
    x.fillStyle = '#d6d2f0'; x.font = '400 26px "IBM Plex Mono", monospace'; x.textAlign = 'left';
    for (let i = 0; i < n; i++) x.fillText(lineas[i], 60, 80 + i * 40);
    if (Math.floor(tA / 400) % 2) x.fillRect(60, 80 + n * 40 - 20, 14, 26);
  } else if (!encendida && !hay) {
    x.fillStyle = '#8a86a8'; x.font = '500 34px "IBM Plex Mono", monospace'; x.textAlign = 'center';
    x.fillText('Sin señal', W / 2, H / 2);
  } else {
    for (let f = 0; f < 8; f++) for (let c = 0; c < 8; c++) {
      const on = cpu.mem[VIDEO + f] & (128 >> c);
      x.fillStyle = on ? '#ffb21e' : '#130f22';
      x.fillRect(x0 + c * lado + 3, y0 + f * lado + 3, lado - 6, lado - 6);
    }
    x.fillStyle = '#6d6790'; x.font = '400 20px "IBM Plex Mono", monospace'; x.textAlign = 'left';
    x.fillText('memoria de vídeo · casillas 24–31', 40, H - 36);
    for (let f = 0; f < 8; f++) { x.fillStyle = '#8f88b8'; x.fillText(bin(cpu.mem[VIDEO + f]), x0 + lado * 8 + 40, y0 + f * lado + lado * 0.62); }
  }
  // líneas de barrido (un patrón hecho una sola vez)
  if (!barrido) { const [cb, xb] = canvas(4, 4); xb.fillStyle = 'rgba(255,255,255,.025)'; xb.fillRect(0, 0, 4, 1); barrido = x.createPattern(cb, 'repeat'); }
  x.fillStyle = barrido; x.fillRect(0, 0, W, H);
  pantallaTex.needsUpdate = true;
}

// ---------- Estudio: softboxes para los reflejos y un ciclorama de fondo ----------
function entornoEstudio() {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(120, 120, 120), new THREE.MeshBasicMaterial({ color: 0x55585f, side: THREE.BackSide })));
  const luz = (w, h, x, y, z, i, c = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  luz(70, 10, 0, 50, 8, 2.6);        // tira cenital
  luz(10, 60, -50, 8, 22, 1.8);      // softbox lateral izquierdo, largo
  luz(10, 60, 50, 8, -12, 1.2, 0xeef2ff); // lateral derecho, algo frío
  luz(50, 7, 0, 12, -50, 1.1);       // contraluz
  luz(36, 36, 18, 14, 50, 0.7);      // relleno frontal
  luz(80, 80, 0, -55, 0, 0.25, 0xffe2c4); // rebote cálido del suelo
  return s;
}
function fondoEstudio() {
  const [cv, x] = [document.createElement('canvas'), null];
  cv.width = 256; cv.height = 256;
  const c = cv.getContext('2d');
  c.scale(0.25, 0.25);
  const g = c.createRadialGradient(620, 430, 40, 560, 520, 820);
  g.addColorStop(0, '#f6f7f9'); g.addColorStop(0.45, '#e6e9ee'); g.addColorStop(1, '#b9bfc9');
  c.fillStyle = g; c.fillRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Escena ----------
// Calentamiento: la primera vez que se dibuja cada material, el driver compila su programa y sube sus texturas,
// y eso puede congelar la página casi un segundo. Aquí se hace pieza a pieza, fuera de la vista y cediendo el
// control al navegador entre una y otra, para que nada se atasque cuando la pieza aparezca de verdad.
async function calentar() {
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const rt = new THREE.WebGLRenderTarget(16, 16, { samples: composer.renderTarget1.samples, type: THREE.HalfFloatType });
  const CAPA = 7, camC = camera.clone(); camC.layers.set(CAPA);
  scene.traverse((o) => { if (o.isLight) o.layers.enable(CAPA); }); // las luces cuentan para compilar la variante correcta
  const grupos = [...Object.values(piezas).map((p) => p.grupo), chip, ...scene.children.filter((o) => !o.isLight)];
  for (const g of grupos) {
    const tocados = [];
    g.traverse((o) => { tocados.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; o.layers.enable(CAPA); });
    renderer.setRenderTarget(rt); renderer.render(scene, camC); renderer.setRenderTarget(null);
    tocados.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; o.layers.disable(CAPA); });
    await ceder();
  }
  // Los filtros del bloom, de uno en uno
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), esc = new THREE.Scene(); esc.add(quad);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  for (const m of [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial, bloom.copyMaterial].filter(Boolean)) {
    quad.material = m; renderer.setRenderTarget(rt); renderer.render(esc, ortho); renderer.setRenderTarget(null);
    await ceder();
  }
  rt.dispose(); quad.geometry.dispose();
  bloom.enabled = true;
  // La oclusión ambiental y los fantasmas de rayos X también, para que no haya tirón la primera vez
  if (aoPase) { aoPase.enabled = true; composer.render(); aoPase.enabled = false; await ceder(); }
  const fq = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), materialFantasma(M.chapa)), esf = new THREE.Scene(); esf.add(fq);
  renderer.setRenderTarget(composer.renderTarget1); renderer.render(esf, camera); renderer.setRenderTarget(null);
  despertar(300);
  performance.mark('placa-caliente');
}
// Solo en desarrollo (?poster): saca el primer fotograma sobre blanco y sobre negro, deduce la transparencia
// (así la sombra del suelo queda semitransparente) y lo envía al servidor local, que lo guarda en herramientas/capturas/
async function guardarPoster() {
  const c = renderer.domElement, W = c.width, H = c.height, fondo = scene.background;
  const leer = (color) => {
    scene.background = new THREE.Color(color); renderer.shadowMap.needsUpdate = true; composer.render();
    const x = document.createElement('canvas'); x.width = W; x.height = H; x.getContext('2d').drawImage(c, 0, 0);
    return x.getContext('2d').getImageData(0, 0, W, H).data;
  };
  const bl = leer(0xffffff), ne = leer(0x000000);
  scene.background = fondo; composer.render();
  const out = new ImageData(W, H), d = out.data, ref = [bl[0] - ne[0], bl[1] - ne[1], bl[2] - ne[2]];
  for (let i = 0; i < d.length; i += 4) {
    let a = 0;
    for (let k = 0; k < 3; k++) a += 1 - (bl[i + k] - ne[i + k]) / Math.max(1, ref[k]);
    a = Math.min(1, Math.max(0, a / 3));
    for (let k = 0; k < 3; k++) d[i + k] = a > 0.004 ? Math.min(255, ne[i + k] / a) : 0;
    d[i + 3] = Math.round(a * 255);
  }
  const x = document.createElement('canvas'); x.width = W; x.height = H; x.getContext('2d').putImageData(out, 0, 0);
  const blob = await new Promise((r) => x.toBlob(r, 'image/png'));
  const nombre = `poster-${contenedor.clientWidth}x${contenedor.clientHeight}.png`;
  await fetch('/capturas/' + nombre, { method: 'POST', body: blob });
  console.log('póster guardado', nombre, W, H, recorte);
}
// Devuelve el control al navegador un momento: la página sigue respondiendo mientras se construye la escena
const ceder = () => new Promise((r) => (window.scheduler && scheduler.yield ? scheduler.yield().then(r) : setTimeout(r, 0)));
async function construir(cont) {
  performance.mark('placa-inicio');
  contenedor = cont;
  movil = window.innerWidth <= 960;
  try {
    // Sin antialias en el lienzo: el suavizado lo hace ya el posprocesado (MSAA), hacerlo dos veces solo gasta
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  } catch (e) {
    cont.insertAdjacentHTML('beforeend', '<p class="sin-3d">Este navegador no puede mostrar el ordenador en 3D.</p>');
    return;
  }
  ratioBase = Math.min(window.devicePixelRatio, movil ? 1.25 : 1.6);
  renderer.setPixelRatio(ratioBase);
  renderer.debug.checkShaderErrors = /[?&]debug/.test(location.search); // comprobarlos obliga a esperar a cada enlace
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Las sombras solo se recalculan cuando algo se mueve, no en cada fotograma
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  cont.prepend(renderer.domElement); performance.mark('t-renderer');

  scene = new THREE.Scene();
  scene.background = fondoEstudio();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(entornoEstudio(), 0.02).texture;
  scene.environmentIntensity = 1.1; performance.mark('t-pmrem');
  scene.add(new THREE.HemisphereLight(0xeef0f6, 0x2a1e14, 0.35));
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);

  const sol = new THREE.DirectionalLight(0xfff0dc, 2.6);
  sol.position.set(-30, 70, 50);
  sol.castShadow = true;
  sol.shadow.mapSize.set(movil ? 1024 : 2048, movil ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -45, right: 85, top: 55, bottom: -20, near: 10, far: 200 });
  sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.03; sol.shadow.radius = 3;
  scene.add(sol);
  const contra = new THREE.DirectionalLight(0xb4c4ff, 0.5); contra.position.set(40, 30, -60); scene.add(contra);
  // Luz cenital dentro de la caja: un foco sin sombra hace el papel de los paneles LED (antes dos RectAreaLight,
  // que encarecían todos los shaders con luz y cargaban 314 KB de tablas)
  const cenital = new THREE.SpotLight(0xfff2e4, 1100, 70, 1.05, 0.8, 2); cenital.position.set(9, 44, 2); cenital.target.position.set(9, 10, 0); scene.add(cenital, cenital.target);
  const calida = new THREE.PointLight(0xffd2a0, 60, 40, 2); calida.position.set(10, 26, 6); scene.add(calida);

  try { await document.fonts.load('500 20px "IBM Plex Mono"'); } catch (e) { /* seguimos sin ella */ }
  performance.mark('t-fuente');
  performance.mark('t0'); materiales(texturasBase()); performance.mark('t-texturas');
  await ceder();
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({ opacity: 0.32 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -1; suelo.receiveShadow = true; scene.add(suelo);
  const caseG = chasis(); scene.add(caseG); scene.userData.chasis = caseG; performance.mark('t-chasis');
  await ceder();

  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: movil ? 2 : 4, type: THREE.HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.updateGtaoMaterial({ radius: 1.2, distanceExponent: 1.5, thickness: 1.5, scale: 1, samples: 12 });
  ao.blendIntensity = 0.85;
  if (!movil) { composer.addPass(ao); aoPase = ao; }
  bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.35, 0.4, 1.6);
  { const tam = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => tam(Math.max(1, w >> 1), Math.max(1, h >> 1)); } // es todo desenfoque: a media resolución no se nota
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  if (location.search.includes('perfil')) composer.passes.forEach((ps) => { const o = ps.render.bind(ps); ps.render = (...a) => { const t = performance.now(); o(...a); (window.__perfil ||= []).push(ps.constructor.name + ' ' + Math.round(performance.now() - t)); }; });

  etiqueta = document.createElement('div');
  etiqueta.className = 'etiqueta3d';
  cont.appendChild(etiqueta);

  const ajustar = () => {
    const w = cont.clientWidth, h = cont.clientHeight;
    if (!w || !h) return;
    // En el viaje de escritorio, el 36 % izquierdo lo tapa la columna de texto: esos píxeles no se dibujan
    recorte = !explorando && w > 960 ? Math.round(w * 0.36) : 0;
    const wv = w - recorte;
    renderer.setSize(wv, h, false);
    composer.setSize(wv, h);
    renderer.domElement.style.setProperty('left', recorte + 'px', 'important');
    renderer.domElement.style.setProperty('width', wv + 'px', 'important');
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 42 : 30;
    encuadrar();
    despertar(400);
  };
  ajustarLienzo = ajustar;
  ['pointermove', 'scroll', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => { const ahora = performance.now(); if (ahora - ultimaAccion > 11000) despertar(300); ultimaAccion = ahora; }, { passive: true }));
  new ResizeObserver(ajustar).observe(cont);
  ajustar();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) despertar(300); }).observe(cont);
  cont.addEventListener('pointermove', (e) => {
    const r = cont.getBoundingClientRect();
    raton.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    despertar(700);
  });
  // Fase 1: la portada solo enseña la caja vacía. Se dibuja ya, y el resto de la torre se monta después
  // (la textura de la placa, las piezas y los interiores no se ven hasta que se baja por el relato)
  camPos.set(...VISTAS.inicio[0]); camTarget.set(...VISTAS.inicio[1]); camPosDest.copy(camPos); camTargetDest.copy(camTarget);
  {
    const k = Math.min(3, 1.75 * Math.max(1, 1.3 / camera.aspect));
    camera.position.subVectors(camPos, camTarget).multiplyScalar(k).add(camTarget); camera.lookAt(camTarget);
  }
  bloom.enabled = false; if (aoPase) aoPase.enabled = false;
  t0Render = performance.now(); composer.render(); primerDibujo = true;
  performance.mark('primer-fotograma'); performance.measure('primer-render', { start: t0Render });
  cont.classList.add('con-3d'); // el póster se funde con la imagen real
  if (/[?&]poster/.test(location.search)) await guardarPoster(); // solo en desarrollo, para generar el póster
  if (/[?&]comparar/.test(location.search)) { cont.classList.add('comparar'); await new Promise(() => {}); } // desarrollo: se queda en el primer fotograma
  await ceder();

  const texPB = await texturaPlacaBase(); performance.mark('t-placa');
  await ceder();
  montar(texPB); performance.mark('t-montar');
  await ceder();
  chip = silicioAmpliado(); scene.add(chip);
  interiores(); performance.mark('t-interiores');
  await ceder();


  pintarPantalla(window.cpu);
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { if (m.transparent) desvanecibles.add(m); }); });
  // Las piezas diminutas (tornillos, teclas, pistas, letras) no dejan una sombra que se aprecie: fuera del mapa de sombras
  scene.updateMatrixWorld(true);
  const esf = new THREE.Sphere(), escala = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.castShadow) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.getWorldScale(escala);
    if (o.geometry.boundingSphere.radius * Math.max(escala.x, escala.y, escala.z) < 0.9) o.castShadow = false;
  });
  performance.mark('placa-construida');

  // El primer fotograma solo dibuja lo que se ve (la caja vacía) y sin bloom; el resto se prepara después, por tandas
  bloom.enabled = false;
  renderer.setAnimationLoop(bucle);
  document.dispatchEvent(new Event('placa-lista'));
  calentar();
}

function encuadrar() {
  const w = contenedor.clientWidth, h = contenedor.clientHeight;
  const d = w > 960 ? (explorando ? (abierta ? 0.14 : 0) : desplaza) : 0;
  // d corre el sujeto a la derecha; recorte quita del lienzo la franja que tapa el texto
  if (d || recorte) camera.setViewOffset(w, h, -w * d + recorte, 0, w - recorte, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

const suave = (k) => k * k * (3 - 2 * k);
function ponerProgreso(v) { progreso = v; despertar(400); }

function despertar(ms) { activoHasta = Math.max(activoHasta, performance.now() + ms); }

let ultimoT = 0;
// Calidad adaptativa: si el equipo no llega a ~45 fps baja la resolución interna; si sobra, la sube
const NIVELES = [1, 0.8, 0.65, 0.5];
const ventana = []; let cambioCalidad = 0;
function adaptarCalidad(bruto) {
  if (bruto > 100) return;
  if (bruto > 22) lentoMs += bruto; else if (bruto < 17.5) lentoMs = 0;
  // Para volver a subir, la mediana de los últimos 90 fotogramas: un tirón suelto no la reinicia
  ventana.push(bruto); if (ventana.length > 90) ventana.shift();
  let nuevo = calidad;
  if (lentoMs > 1000 && calidad < NIVELES.length - 1) nuevo++;
  if (calidad > 0 && ventana.length === 90 && performance.now() - cambioCalidad > 3000) {
    const med = [...ventana].sort((a, b) => a - b)[45];
    if (med < 17.5) nuevo--;
  }
  if (nuevo !== calidad) {
    calidad = nuevo; lentoMs = rapidoMs = 0; ventana.length = 0; cambioCalidad = performance.now();
    const r = Math.max(0.75, ratioBase * NIVELES[calidad]);
    renderer.setPixelRatio(r); composer.setPixelRatio(r);
  }
}
function bucle(t) {
  const bruto = t - ultimoT;
  const dt = Math.min(0.05, bruto / 1000); ultimoT = t; dtUlt = dt;
  if (!visible || document.hidden) return;
  const animando = Object.values(piezas).some((p) => p.anim) || chip.userData.anim;
  const abiertas = piezasMoviendo || Object.values(piezas).some((p) => p.kObj > 0 || p.k > 0.0005);
  piezasMoviendo = false;
  // Si nada cambia, no se dibuja: ni en el viaje ni en Explorar
  if (!animando && !latiendo && giroAct <= 0.01 && !abiertas && !foco && t > activoHasta && camPos.distanceTo(camPosDest) < 0.01 && camVel.lengthSq() < 1e-4 && !chip.userData.espera) {
    // Imagen quieta: un único fotograma final con oclusión ambiental, que es cara, y después nada
    if (aoPase && !aoFinal) { aoFinal = true; aoPase.enabled = true; composer.render(); aoPase.enabled = false; }
    return;
  }
  aoFinal = false;

  if (vistaId === 'c-montaje' && !explorando) {
    // En el montaje la cámara da media vuelta lenta con el scroll
    const v = VISTAS['c-montaje'][0], c = VISTAS['c-montaje'][1];
    const dx = v[0] - c[0], dz = v[2] - c[2], r = Math.hypot(dx, dz), a0 = Math.atan2(dz, dx);
    const a = a0 + (reducido ? 0 : (progreso - 0.5) * 1.2);
    camPosDest.set(c[0] + Math.cos(a) * r, v[1] - progreso * 10, c[2] + Math.sin(a) * r);
    despertar(200);
  }
  // La órbita de la portada se detiene si nadie toca nada en 12 s: deja de gastar mientras se lee
  if (vistaId === 'inicio' && !explorando && !reducido && t - ultimaAccion < 12000) {
    orbita += dt * 0.08;
    const v = VISTAS.inicio[0], c = VISTAS.inicio[1];
    const dx = v[0] - c[0], dz = v[2] - c[2], r = Math.hypot(dx, dz), a0 = Math.atan2(dz, dx);
    camPosDest.set(c[0] + Math.cos(a0 + Math.sin(orbita) * 0.35) * r, v[1], c[2] + Math.sin(a0 + Math.sin(orbita) * 0.35) * r);
    despertar(100);
  }
  if (!pasoExplorar(t)) {
    if (reducido) { camPos.copy(camPosDest); camTarget.copy(camTargetDest); }
    else { muelle(camPos, camVel, camPosDest, 2.6, dt); muelle(camTarget, camTargetVel, camTargetDest, 2.6, dt); }
    // En paneles estrechos la cámara se aleja para que quepa lo mismo
    const k = Math.min(3, 1.75 * Math.max(1, 1.3 / camera.aspect));
    const dist = camPos.distanceTo(camTarget) * k;
    camera.position.subVectors(camPos, camTarget).multiplyScalar(k).add(camTarget).add(tmp.set(raton.x * dist * 0.03, -raton.y * dist * 0.025, 0));
    camera.lookAt(camTarget);
  }

  Object.values(piezas).forEach((p) => {
    if (p.on && !p.anim && p.f !== undefined) {
      let obj = p.scroll ? 1 - suave(Math.min(1, progreso * 1.25)) : 0;
      const im = enMontaje ? ORDEN_MONTAJE.indexOf(p.id) : -1;
      if (im >= 0) {
        // Montaje a mano: cada pieza espera despiezada junto a la torre hasta que el lector la elige; entonces encaja con un destello
        obj = montadas.has(p.id) ? 0 : 1;
        if (obj === 0 && p.f > 0.002) pulsoBloom = t;
        p.grupo.visible = true;
      }
      const fAntes = p.f;
      p.f += (obj - p.f) * (reducido ? 1 : 1 - Math.exp(-dt * 10));
      if (Math.abs(p.f - fAntes) > 1e-4) sombraSucia = true;
      if (Math.abs(p.f - obj) > 0.0005) piezasMoviendo = true;
      if (Math.abs(p.f - obj) < 0.0005) p.f = obj;
      p.grupo.position.copy(p.desde).multiplyScalar(p.f * (enMontaje ? DESPIECE_M : 1));
      p.grupo.position.y += Math.sin(p.f * Math.PI) * 1.2;
      if (p.extra) p.grupo.position.add(p.extra);
      // Pieza rechazada en el montaje: avanza hacia su sitio, choca y vuelve
      if (p.rechazo) {
        const k = (t - p.rechazo) / 520;
        if (k < 1) { p.grupo.position.addScaledVector(p.desde, -Math.sin(k * Math.PI) * 0.18 * DESPIECE_M); p.grupo.position.x += Math.sin(k * Math.PI * 6) * 0.35 * (1 - k); piezasMoviendo = true; sombraSucia = true; }
        else p.rechazo = 0;
      }
    }
    if (p.cables) {
      const k = Math.max(0, Math.min(1, 1 - (p.anim ? 1 : p.f) * 1.6));
      p.cables.forEach((c) => c.geometry.setDrawRange(0, Math.floor(c.geometry.index.count * k / 6) * 6));
      if (p.clavijas) p.clavijas.forEach((c) => (c.visible = k > 0.98));
    }
    if (!p.anim) return;
    const k = Math.max(0, Math.min(1, (t - p.anim.t0) / 1100));
    const e = p.anim.dir > 0 ? 1 - Math.pow(1 - k, 3) : k * k;
    const f = p.anim.dir > 0 ? 1 - e : e;
    p.grupo.position.copy(p.desde).multiplyScalar(f);
    p.grupo.position.y += p.anim.dir > 0 ? Math.sin(f * Math.PI) * 1.5 : 0;
    p.grupo.visible = true;
    if (k >= 1) { if (p.anim.dir < 0) p.grupo.visible = false; else if (p.anim.pulso) { pulsoBloom = t; document.dispatchEvent(new Event('pieza-encaja')); } p.anim = null; }
  });

  if (bloom) {
    const extra = pulsoBloom ? Math.exp(-(t - pulsoBloom) / 220) : 0;
    bloom.strength = 0.35 + extra * 0.6;
    if (extra > 0.01) despertar(100);
  }
  // Coreografía: la palanca del zócalo y las pestañas de la RAM se abren mientras entra su pieza
  if (palancaPivote) {
    const abiertaCpu = piezas.cpu.on && (piezas.cpu.f > 0.02 || piezas.cpu.anim) ? 1 : 0;
    palancaPivote.rotation.y += (-1.9 * abiertaCpu - palancaPivote.rotation.y) * Math.min(1, dt * 7.5);
    const abiertaRam = piezas.ram.on && (piezas.ram.f > 0.02 || piezas.ram.anim) ? 1 : 0;
    pestanas.forEach((pe) => (pe.rotation.x += (-0.6 * abiertaRam - pe.rotation.x) * Math.min(1, dt * 7.5)));
  }
  // Silicio ampliado: aparece y desaparece escalando
  // Primero la cámara vuela hasta la CPU; cuando casi ha llegado, el silicio sale de ella como bajo una lupa
  if (chip.userData.espera && (reducido || camPos.distanceTo(camPosDest) < 9)) {
    chip.userData.espera = false; chip.userData.anim = { t0: t, dir: 1 }; chip.visible = true;
  }
  if (chip.userData.anim) {
    const a = chip.userData.anim;
    const k = Math.min(1, (t - a.t0) / (a.dir > 0 ? 1300 : 700));
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const s = a.dir > 0 ? e : 1 - e;
    chip.scale.setScalar(Math.max(0.001, 0.05 + 0.95 * s));
    chip.position.z = Z0 + 1 + (6 - Z0 - 1) * s;
    if (!explorando && piezas.cpu.ref) piezas.cpu.ref.ihs.position.z = 0.28 + s * 4;
    if (s < 0.03 && a.dir < 0) chip.scale.setScalar(0.001);
    chip.visible = s > 0.002;
    if (k >= 1) chip.userData.anim = null;
  }
  if (chip.visible) {
    chip.rotation.y = Math.sin(t / 2600) * 0.06;
    Object.entries(regiones).forEach(([id, r]) => {
      r.mat.opacity += (r.objetivo * 0.42 - r.mat.opacity) * 0.1;
      r.borde.material.opacity += (r.objetivo - r.borde.material.opacity) * 0.1;
    });
    const ch = chip.userData.chispas;
    ch.material.opacity += ((regionActual === 'transistores' || latiendo ? 0.9 : 0.15) - ch.material.opacity) * 0.08;
    const pos = ch.geometry.attributes.position;
    for (let i = 0; i < 40; i++) { const j = (Math.random() * pos.count) | 0; pos.setXY(j, (Math.random() - 0.5) * 7.6, (Math.random() - 0.5) * 7.6); }
    pos.needsUpdate = true;
  }

  // Ventiladores y reloj
  // En Explorar los ventiladores se paran si nadie toca nada, para que la imagen pueda quedarse quieta y no gastar
  const ocioso = explorando && !abierta && t - ultimaAccion > 4000;
  const giro = reducido || ocioso ? 0 : encendida ? 22 : latiendo ? 9 : t < impulsoHasta ? 14 : 0;
  giroAct += (giro - giroAct) * Math.min(1, dt * (giro < giroAct ? 4 : 1.6)); // al frenar, más deprisa
  if (!giro && giroAct < 0.6) giroAct = 0;
  if (giroAct > 0.01) { ventiladores.forEach((v) => (v.userData.rotor.rotation.z += giroAct * dt)); despertar(100); }
  if (arranqueT0 && t - arranqueT0 < 3200) { pintarPantalla(window.cpu); despertar(100); }
  if (cristalCuarzo) cristalCuarzo.material = latiendo && Math.floor(t / 200) % 2 ? M.oro : M.niquel;
  trazasBus.forEach((b) => (b.material.opacity *= 0.93));

  if (explorando) { /* la etiqueta la mueve el ratón */ }
  else if (nueva && piezas[nueva] && piezas[nueva].grupo.visible || (regionActual && regiones[regionActual] && chip.visible)) {
    if (regionActual && regiones[regionActual] && chip.visible) {
      const r = regiones[regionActual];
      tmp.set(r.x, r.y + r.h / 2, 0.3); chip.localToWorld(tmp);
    } else tmp.copy(piezas[nueva].ancla).add(piezas[nueva].grupo.position);
    tmp.project(camera);
    const x = recorte + (tmp.x * 0.5 + 0.5) * (contenedor.clientWidth - recorte), y = (-tmp.y * 0.5 + 0.5) * contenedor.clientHeight;
    const dentro = tmp.z < 1 && x > 20 && x < contenedor.clientWidth - 20 && y > 20 && y < contenedor.clientHeight - 20;
    if (etiqueta._txt !== etiqueta.textContent || !etiqueta._w) { etiqueta._txt = etiqueta.textContent; etiqueta._w = etiqueta.offsetWidth; }
    const xe = Math.min(x, contenedor.clientWidth - (etiqueta._w || 0) - 34); // que no se salga por la derecha (más el margen de la guía)
    etiqueta.style.transform = `translate(${xe}px, ${y}px)`;
    etiqueta.classList.toggle('visible', dentro);
  } else etiqueta.classList.remove('visible');

  // La oclusión ambiental (cara) solo cuando la imagen está quieta; las sombras, solo si algo se mueve
  const enMovimiento = animando || abiertas || giroAct > 0.01 || latiendo || (vistaId === 'inicio' && !explorando && !reducido) || camVel.lengthSq() > 0.02 || (explorando && (foco || t - cambioCtrl < 150)) || (abierta && piezas[abierta].despiece) || enMontaje;
  if (enMovimiento) quietoDesde = t;
  if (aoPase) aoPase.enabled = false;
  // El mapa de sombras solo se rehace si alguna pieza ha cambiado de sitio (no por giros internos)
  // Mientras dura un movimiento, la sombra se rehace en un fotograma de cada dos (un fotograma de retraso no se ve);
  // al acabar, siempre una última vez para que quede exacta
  const moviendo = animando || sombraSucia || (abierta && piezas[abierta].despiece);
  if (moviendo) { sombraPar = !sombraPar; if (sombraPar) { renderer.shadowMap.needsUpdate = true; sombraPend = false; } else sombraPend = true; }
  else if (sombraPend) { renderer.shadowMap.needsUpdate = true; sombraPend = false; }
  sombraSucia = false;
  adaptarCalidad(bruto);
  // Lo que está a opacidad 0 no se dibuja (WebGL lo pintaría igual, píxel a píxel)
  for (const m of desvanecibles) m.visible = m.opacity > 0.003;
  if (!primerDibujo) t0Render = performance.now();
  composer.render();
  if (!primerDibujo) { primerDibujo = true; performance.mark('primer-fotograma'); performance.measure('primer-render', { start: t0Render }); }
}

// ---------- API para el relato ----------
const DIE = new THREE.Vector3(13, 35, 6);
const vistaChip = (dx = 0, dy = 0) => [[DIE.x + dx + 2.5, DIE.y + dy + 2, DIE.z + 13], [DIE.x + dx, DIE.y + dy, DIE.z]];
const VISTAS = {
  inicio: [[-58, 44, 84], [-12, 22, 0]],
  'c-tension': [[-26, 30, 44], [6, 18, -3]],
  'c-transistor': vistaChip(0, 0),
  'c-puertas': vistaChip(-1.6, 1.8),
  'c-sumador': vistaChip(1.1, 2.4),
  'c-alu': vistaChip(1.8, 1.8),
  'c-biestable': vistaChip(-1.8, -0.8),
  'c-reloj': [[-10, 44, 34], [11, 31, -1]],
  'c-memoria': [[2, 44, 40], [7, 37, -4]],
  'c-instrucciones': vistaChip(1.8, -0.8),
  'c-cpu': [[-6, 44, 36], [10, 32, -3]],
  'c-compilador': [[-16, 34, 100], [22, 16, 4]],
  'c-pantalla': [[2, 40, 112], [40, 20, 2]],
  'c-montaje': [[-34, 52, 128], [8, 20, 0]],
  'c-encender': [[-4, 46, 124], [37, 21, 2]],
};
const TAPA_DISIPADOR = new Set(['c-memoria', 'c-cpu', 'c-compilador']);
let disipFant = false;
function fantasmaDisipador() {
  if (explorando || regionActual || !piezas.disipador) return;
  const si = piezas.disipador.on && TAPA_DISIPADOR.has(vistaId);
  if (si !== disipFant) { disipFant = si; fantasma(piezas.disipador, si); }
}
const REGION_DE = { 'c-transistor': 'transistores', 'c-puertas': 'puertas', 'c-sumador': 'sumador', 'c-alu': 'alu', 'c-biestable': 'registros', 'c-instrucciones': 'control' };

function verChip(si) {
  if (si === chipVisible) return;
  chipVisible = si;
  if (si) { chip.userData.espera = true; chip.userData.anim = null; chip.scale.setScalar(0.001); }
  else { chip.userData.espera = false; if (chip.visible) chip.userData.anim = { t0: performance.now(), dir: -1 }; }
  // El disipador se vuelve casi transparente mientras miramos el silicio que tapa
  if (!explorando && piezas.disipador) { fantasma(piezas.disipador, si && piezas.disipador.on); disipFant = si && piezas.disipador.on; }
}

function enfocar(id) {
  vistaId = id;
  let v = VISTAS[id] || VISTAS.inicio;
  // En móvil la pantalla es estrecha: en los capítulos del monitor se centra en él para ver el dibujo
  if (movil && (id === 'c-pantalla' || id === 'c-encender')) v = [[30, 38, 96], [54, 24, 2]];
  if (movil && id === 'c-montaje') v = [[-6, 54, 150], [22, 22, 0]];
  camPosDest.set(...v[0]);
  camTargetDest.set(...v[1]);
  regionActual = REGION_DE[id] || null;
  verChip(!!regionActual);
  // Fuera del silicio, el disipador también se vuelve fantasma cuando la cámara mira lo que tapa (RAM, CPU, SSD)
  fantasmaDisipador();
  Object.entries(regiones).forEach(([k, r]) => (r.objetivo = k === regionActual ? 1 : 0));
  if (regionActual && regiones[regionActual]) { etiqueta.textContent = regiones[regionActual].nombre; }
  else if (regionActual === 'transistores') etiqueta.textContent = 'El silicio de la CPU, ampliado';
  if (regionActual === 'transistores') nueva = 'cpu';
  encendida = id === 'c-encender' && encendida;
  despertar(3000);
}

function mostrar(hasta, actuales) {
  const ahora = performance.now();
  Object.entries(piezas).forEach(([id, p]) => {
    const debe = hasta.has(id);
    const conScroll = actuales.has(id) && !reducido;
    if (debe && !p.on) { p.on = true; p.grupo.visible = true; if (conScroll) { p.f = 1; p.anim = null; } else { p.f = 0; p.anim = { t0: ahora, dir: 1 }; p.grupo.position.copy(p.desde); } }
    if (!debe && p.on) { p.on = false; p.anim = { t0: ahora, dir: -1 }; p.f = 0; }
    p.scroll = debe && conScroll;
  });
  nueva = [...actuales][0] || null;
  if (nueva && !regionActual) etiqueta.textContent = piezas[nueva].nombre;
  fantasmaDisipador();
  despertar(1600);
}

function render(cpu) {
  if (!scene) return;
  pintarPantalla(cpu);
  // Durante el encendido la cámara sigue a los datos: RAM, CPU o monitor
  if (latiendo && encendida && !explorando && !reducido && !movil && cpu.ultimo && vistaId === 'c-encender') {
    const u = cpu.ultimo;
    const v = (u.tipo === 'escribe' && u.casilla >= VIDEO) ? 'c-pantalla' : (u.tipo === 'lee' || u.tipo === 'escribe') ? 'c-memoria' : 'c-cpu';
    const ahora = performance.now();
    if (v !== vistaSigue && ahora - cambioSigue > 1100) {
      vistaSigue = v; cambioSigue = ahora;
      camPosDest.set(...VISTAS[v][0]); camTargetDest.set(...VISTAS[v][1]);
      despertar(1500);
    }
  }
  if (cpu.ultimo && (cpu.ultimo.tipo === 'lee' || cpu.ultimo.tipo === 'escribe')) {
    const v = cpu.mem[cpu.ultimo.casilla];
    trazasBus.forEach((b, i) => { b.material.opacity = (v >> (7 - i)) & 1 ? 1 : 0.15; b.material.color.setHex(cpu.ultimo.tipo === 'escribe' ? 0xffb21e : 0x2fd6f0); });
  }
  // En el silicio brilla la zona que trabaja en cada fase
  if (chipVisible && cpu.fases > 0) {
    const u = cpu.ultimo && cpu.ultimo.unidad;
    Object.entries(regiones).forEach(([k, r]) => {
      const trabaja = ((cpu.faseHecha || cpu.fase) === 'decodificar' && k === 'control') || (u === 'alu' && (k === 'alu' || k === 'sumador')) || (u === 'registros' && k === 'registros');
      r.objetivo = k === regionActual || trabaja ? 1 : 0;
    });
  }
  if (sonda) sonda(cpu);
  despertar(800);
}

function latir(si) { latiendo = si; if (!si && vistaSigue) { vistaSigue = null; enfocar(vistaId); } despertar(500); }

function encender(si) {
  encendida = si;
  const led = scene.userData.chasis.userData.ledPower;
  led.material.color.setHex(si ? 0x4dff6a : 0x111111).multiplyScalar(si ? 3 : 1);
  const tira = piezas.grafica.grupo.children[0].userData.tira;
  if (tira) tira.material.color.setHex(si ? 0xa78bff : 0x241a40).multiplyScalar(si ? 2.5 : 1);
  despertar(1000);
}

function tension(v) {
  const c = v <= 0.8 ? 0x4a5a78 : v < 2 ? 0xff4d6a : 0xffb21e;
  trazasBus.forEach((b) => { b.material.color.setHex(c); b.material.opacity = 0.2 + Math.min(1, v / 5) * 0.8; });
  const led = scene && scene.userData.chasis.userData.ledPower;
  if (led) led.material.color.setHex(v >= 2 ? 0x4dff6a : v > 0.8 ? 0xff4d6a : 0x111111).multiplyScalar(v > 0.8 ? 3 : 1);
  despertar(1500);
}
// Animación de montaje completa: todas las piezas salen despiezadas y encajan una a una
const ORDEN_MONTAJE = ['placabase', 'fuente', 'cpu', 'disipador', 'ram', 'ssd', 'hdd', 'grafica', 'monitor', 'teclado', 'raton', 'cristal'];
const DESPIECE_M = 1.35; // cuánto se separan las piezas que esperan su turno
const montadas = new Set();
// El lector elige una pieza: vuela a su sitio, encaja y suena el clac cuando llega
function encajar(id) {
  if (!piezas[id] || montadas.has(id)) return;
  montadas.add(id);
  nueva = id; etiqueta.textContent = piezas[id].nombre;
  setTimeout(() => document.dispatchEvent(new Event('pieza-encaja')), reducido ? 0 : 420);
  despertar(2000);
  if (window.cpu) pintarPantalla(window.cpu);
}
function rechazar(id) {
  const p = piezas[id]; if (!p) return;
  p.rechazo = performance.now(); nueva = id; etiqueta.textContent = 'Todavía no · ' + p.nombre;
  despertar(900);
}
function desmontar() { montadas.clear(); nueva = null; despertar(2000); }
function montaje(si) {
  if (si && !enMontaje) nueva = null;
  enMontaje = si;
  if (window.cpu) pintarPantalla(window.cpu); // «Sin señal» mientras falten el monitor o la gráfica
  if (si) ORDEN_MONTAJE.forEach((id) => {
    const p = piezas[id]; if (!p) return;
    if (!p.on || p.anim) { p.on = true; p.anim = null; p.grupo.visible = true; p.f = 1; }
    p.scroll = false;
  });
  else Object.values(piezas).forEach((p) => { if (p.on) p.grupo.visible = true; });
  despertar(1500);
  if (window.cpu) pintarPantalla(window.cpu);
}
function montajeCompleto(ids = ORDEN_MONTAJE) {
  if (reducido) return;
  const ahora = performance.now();
  ORDEN_MONTAJE.filter((id) => ids.includes(id)).forEach((id, i) => {
    const p = piezas[id]; if (!p) return;
    p.on = true; p.scroll = false; p.f = 0; p.grupo.visible = true;
    p.grupo.position.copy(p.desde);
    p.anim = { t0: ahora + 500 + i * 380, dir: 1, pulso: true };
  });
  despertar(5500);
}
function primerBit(on) {
  const led = scene.userData.chasis.userData.ledPower;
  led.material.color.setHex(on ? 0x4dff6a : 0x111111).multiplyScalar(on ? 3 : 1);
  if (on) impulsoHasta = performance.now() + 1800;
  despertar(2500);
}
function arrancar() { arranqueT0 = performance.now(); encender(true); despertar(3500); }

function ponerSonda(el) {
  const celdas = [];
  const ram = el.querySelector('.sonda-ram');
  for (let i = 0; i < 32; i++) {
    const c = document.createElement('span');
    c.title = `Casilla ${i}`;
    if (i >= VIDEO) c.classList.add('de-video');
    ram.append(c); celdas.push(c);
  }
  const reg = el.querySelector('.sonda-reg');
  sonda = (cpu) => {
    celdas.forEach((c, i) => {
      c.textContent = cpu.mem[i].toString(16).toUpperCase().padStart(2, '0');
      c.classList.toggle('programa', cpu.programa.has(i));
      c.classList.toggle('pc', i === cpu.PC && !cpu.parada);
      c.classList.toggle('lee', !!cpu.ultimo && cpu.ultimo.casilla === i && cpu.ultimo.tipo === 'lee');
      c.classList.toggle('escribe', !!cpu.ultimo && cpu.ultimo.casilla === i && cpu.ultimo.tipo === 'escribe');
      c.classList.toggle('vacia', cpu.mem[i] === 0);
    });
    reg.innerHTML = `<span>A <b>${bin(cpu.A)}</b></span><span>PC <b>${cpu.PC}</b></span><span>IR <b>${Juguete.desensamblar(cpu.IR)}</b></span>` +
      ['buscar', 'decodificar', 'ejecutar'].map((f) => `<span class="fase${(cpu.faseHecha || cpu.fase) === f && cpu.fases > 0 ? ' on' : ''}">${f}</span>`).join('');
  };
}

function salirExplorar() {
  explorar(false);
  camPos.copy(camera.position); camTarget.copy(controles.target);
}
window.Placa = { encajar, desmontar, rechazar, montada: (id) => montadas.has(id), _escena: () => ({ scene, piezas, THREE, camera, controles, renderer, composer, mirar(pos, obj) { foco = { pos: new THREE.Vector3(...pos), target: new THREE.Vector3(...obj) }; despertar(3000); } }), tension, montaje, montajeCompleto, _depurar: () => ({ cam: camera.position.toArray().map((v) => +v.toFixed(1)), obj: controles && controles.target.toArray().map((v) => +v.toFixed(1)), chip: chip.position.toArray(), escala: chip.scale.x, vis: chip.visible }), primerBit, arrancar, progreso: ponerProgreso, construir, mostrar, render, latir, chispa() {}, enfocar, ponerSonda, encender, explorar, salirExplorar, abrirPieza, alternarPieza: (id) => abrirPieza(id === abierta ? null : id), piezaAbierta: () => abierta, total: () => Object.keys(piezas).length };

// =====================================================================
// Explorar: el ordenador entero, cada pieza se puede abrir por dentro
// =====================================================================
const INFO = {
  fuente: {
    titulo: 'Fuente de alimentación', viaje: 'c-tension',
    que: 'Convierte la corriente alterna del enchufe (230 V a 50 Hz: cambia de sentido cien veces por segundo) en tensiones continuas y estables: 12 V, 5 V y 3,3 V. El cable blanco grueso (24 pines) alimenta la placa; el rojo (8 pines), solo la CPU; el negro fino, el disco duro.',
    pasos: ['Los diodos rectifican y el corrector de factor de potencia deja unos 400 V continuos.', 'Los condensadores grandes alisan las ondulaciones.', 'Un transistor conmuta decenas o cientos de miles de veces por segundo; el transformador baja la tensión y se rectifica otra vez a 12 V.', 'Convertidores pequeños sacan de esos 12 V los 5 V y 3,3 V, con filtros para que un 1 sea siempre un 1.'],
  },
  placabase: {
    titulo: 'Placa base', viaje: 'c-tension',
    que: 'La calle por la que viaja todo. Una placa de fibra de vidrio con varias capas de pistas de cobre apiladas, unidas por agujeros metalizados.',
    pasos: ['Capas exteriores: pistas de señal entre las piezas.', 'Capas interiores: planos enteros de masa y de alimentación.', 'Las pistas de cada grupo de bits hacia la RAM se igualan en longitud para que lleguen a la vez.', 'El cristal de cuarzo marca el ritmo que la CPU multiplica.', 'Junto al zócalo, los reguladores (VRM) bajan los 12 V a cerca de 1 V con más de cien amperios.'],
  },
  cpu: {
    titulo: 'CPU', viaje: 'c-cpu',
    que: 'Bajo la tapa metálica hay un trozo de silicio del tamaño de una uña con miles de millones de transistores, organizados en zonas.',
    pasos: ['Lógica general: millones de puertas como NAND y XOR.', 'ALU: sumadores y operaciones, en el centro de todo cálculo.', 'Registros: la memoria más rápida, dentro del propio chip.', 'Unidad de control: busca, decodifica y ejecuta, una vuelta tras otra.', 'Caché: copia cercana de la RAM para no esperarla.'],
  },
  disipador: {
    titulo: 'Disipador', viaje: 'c-reloj',
    que: 'Cada tic del reloj mueve cargas y eso calienta: una CPU de sobremesa disipa entre 65 y 250 W. El disipador saca ese calor antes de que el silicio llegue a su límite, unos 95–105 °C según el fabricante.',
    pasos: ['La base de cobre toca la tapa de la CPU.', 'Los tubos de calor llevan un líquido que hierve en la base, se condensa en las aletas y vuelve por una mecha interior.', 'Las aletas reparten el calor en mucha superficie.', 'El ventilador empuja aire entre ellas hacia la trasera.'],
  },
  ram: {
    titulo: 'Memoria RAM', viaje: 'c-memoria',
    que: 'Miles de millones de casillas con dirección. Cada bit es un condensador diminuto: con carga es un 1, sin carga un 0.',
    pasos: ['La CPU pone una dirección en el bus.', 'El decodificador enciende una fila de celdas.', 'Los bits de esa fila viajan por el bus hasta la CPU.', 'La carga se escapa: en DDR5 cada celda se recarga unas treinta veces por segundo (cada 32 ms).'],
  },
  ssd: {
    titulo: 'SSD', viaje: 'c-compilador',
    que: 'Donde viven los programas cuando todo está apagado. Guarda electrones atrapados en celdas apiladas en cientos de pisos.',
    pasos: ['Cada celda atrapa electrones en una capa aislada.', 'Según cuántos tenga, guarda 3 o 4 bits, y los conserva sin corriente.', 'Las celdas se apilan en vertical para caber más.', 'Al abrir un programa, el sistema lo copia a la RAM por trozos, según los va necesitando.'],
  },
  grafica: {
    titulo: 'Tarjeta gráfica', viaje: 'c-pantalla',
    que: 'Un segundo procesador con miles de núcleos sencillos, pensado para hacer la misma cuenta sobre millones de píxeles a la vez.',
    pasos: ['La CPU le envía qué dibujar.', 'Miles de núcleos calculan el color de cada píxel en paralelo.', 'El resultado se guarda en su propia memoria de vídeo.', '60 veces por segundo o más, esa memoria viaja por el cable azul hasta el monitor.'],
  },
  monitor: {
    titulo: 'Monitor', viaje: 'c-pantalla',
    que: 'Una lámpara detrás y millones de persianas de cristal líquido delante: 2560 × 1440 píxeles son 3,7 millones, y cada uno son tres, rojo, verde y azul. (En un OLED no hay lámpara: cada subpíxel da su propia luz.)',
    pasos: ['La retroiluminación da luz blanca.', 'Un polarizador la ordena en un solo plano.', 'Un transistor diminuto en cada subpíxel, oculto tras una rejilla negra, fija su tensión, y el cristal líquido gira la luz según ella.', 'El filtro de color y el segundo polarizador dejan pasar más o menos rojo, verde o azul.'],
  },
  hdd: {
    titulo: 'Disco duro', viaje: 'c-compilador',
    que: 'Guarda los datos como zonas magnetizadas en un plato que gira a 7200 vueltas por minuto. Más lento que el SSD, porque hay que esperar a que el dato pase bajo la cabeza, pero mucho más barato por gigabyte.',
    pasos: ['Un motor hace girar el plato, 120 vueltas por segundo.', 'El brazo lleva la cabeza a la pista correcta en unos milisegundos.', 'La cabeza flota a pocos nanómetros sobre el plato, sin tocarlo.', 'Lee cada bit por la dirección del imán: un sentido es 1, el otro 0.'],
  },
  teclado: {
    titulo: 'Teclado', viaje: 'c-compilador',
    que: 'Debajo de cada tecla hay un interruptor. Un pequeño chip recorre la rejilla de teclas cientos de veces por segundo y, al ver una cerrada, envía su código por el cable o por radio.',
    pasos: ['Pulsas: el interruptor cierra un circuito.', 'El chip del teclado detecta qué fila y qué columna se han unido.', 'Lo traduce a un código de tecla y lo envía por USB.', 'El sistema operativo lo convierte en una letra, que acaba como bytes en la memoria.'],
  },
  raton: {
    titulo: 'Ratón', viaje: 'c-compilador',
    que: 'Por debajo, un LED o un láser ilumina la mesa y una cámara diminuta le hace miles de fotos por segundo. Comparando cada foto con la anterior calcula cuánto te has movido.',
    pasos: ['Cada botón aprieta un microinterruptor: clic izquierdo y clic derecho.', 'El láser ilumina la superficie en ángulo, para marcar sus relieves.', 'El sensor fotografía un trocito de mesa miles de veces por segundo.', 'Un procesador compara las fotos y calcula el desplazamiento.', 'Envía al ordenador cuánto se movió en x e y, y si pulsaste algún botón.'],
  },
};

const FOCO = {
  todo: [[-12, 56, 130], [28, 20, 2]],
  fuente: [[-4, 26, 42], [13, 5, -2]],
  placabase: [[-12, 40, 50], [10, 27, -2]],
  cpu: [[4, 44, 34], [13, 35, 5]],
  disipador: [[-14, 46, 30], [12, 35, 0]],
  ram: [[-16, 42, 26], [4, 35, -2]],
  ssd: [[3, 37, 20], [11, 28, -5]],
  grafica: [[-10, 48, 34], [8, 22, -1]],
  monitor: [[-14, 40, 104], [54, 24, 0]],
};

let controles = null, explorando = false, abierta = null, foco = null, sobre = null;
const raycaster = new THREE.Raycaster();
const ptr = new THREE.Vector2();

function particulas(n, color, tam) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: tam, transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  p.userData.fase = Float32Array.from({ length: n }, () => Math.random());
  return p;
}

function texturaCapa(color, semilla) {
  const [c, x] = canvas(512, 640);
  x.strokeStyle = color; x.lineCap = 'round';
  for (let i = 0; i < 120; i++) {
    const a = ((i * 97 + semilla * 31) % 512), b = ((i * 53 + semilla * 71) % 640);
    x.lineWidth = 2 + (i % 3) * 2; x.globalAlpha = 0.5 + (i % 5) / 10;
    x.beginPath(); x.moveTo(a, b); x.lineTo(a + ((i % 2) ? 120 : 0), b + ((i % 2) ? 0 : 140)); x.lineTo(a + ((i % 2) ? 150 : 30), b + ((i % 2) ? 30 : 170)); x.stroke();
  }
  return texDe(c);
}

function interiores() {
  // Fuente: transformador, condensadores, disipadores y el viaje de la energía
  {
    const p = piezas.fuente, g = new THREE.Group();
    g.add(en(caja(15, 0.15, 14, M.sustrato, 0.02), 13.6, 1.2, -2));
    const nucleo = caja(3.2, 3, 2.4, new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.8 }), 0.1); g.add(en(nucleo, 15, 2.8, -1));
    for (const dz of [-0.6, 0.6]) { const bob = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.38, 12, 32), M.cobre); bob.position.set(15, 2.8, -1 + dz); g.add(bob); }
    for (const z of [-6.2, -3.6]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.4, 32), new THREE.MeshStandardMaterial({ color: 0x1b2a55, roughness: 0.35 }));
      c.position.set(8.5, 2.95, z); c.castShadow = true; g.add(c);
      const t = new THREE.Mesh(new THREE.CircleGeometry(1, 32), M.aluminio); t.rotation.x = -Math.PI / 2; t.position.set(8.5, 4.66, z); g.add(t);
    }
    for (const [x, z] of [[11.3, 2.6], [18.5, 2.6]]) { const d = disipadorAletas(4, 0.6, 3.6, 7, M.aluminio); d.rotation.x = -Math.PI / 2; g.add(en(d, x, 1.3, z)); }
    const ruta = new THREE.CatmullRomCurve3([[21.4, 3, -7], [18.5, 3.5, 2.6], [8.5, 5, -4.9], [15, 4.6, -1], [11.3, 3.6, 2.6], [6.5, 7.8, 1]].map((v) => new THREE.Vector3(...v)));
    const flujo = particulas(60, 0xffb21e, 0.55); g.add(flujo);
    g.visible = false; p.grupo.add(g);
    p.interior = g;
    p.abrir = (k, t) => {
      p.ref.tapa.position.y = k * 13;
      g.visible = k > 0.02;
      const pos = flujo.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { const u = (flujo.userData.fase[i] + t / 4000) % 1; const v = ruta.getPointAt(u); pos.setXYZ(i, v.x, v.y, v.z); }
      pos.needsUpdate = true;
      flujo.material.color.setHex(0xffb21e);
    };
  }
  // Placa base: capas de cobre que se separan
  {
    const p = piezas.placabase, g = new THREE.Group();
    const capas = [];
    ['#e39a5c', '#d98a4e', '#c97a40', '#e3a86a'].forEach((col, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(PB.x1 - PB.x0, PB.y1 - PB.y0), new THREE.MeshBasicMaterial({ map: texturaCapa(col, i + 1), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      m.position.set((PB.x0 + PB.x1) / 2, (PB.y0 + PB.y1) / 2, PB.z);
      g.add(m); capas.push(m);
    });
    g.visible = false; p.grupo.add(g); p.interior = g;
    p.abrir = (k) => {
      g.visible = k > 0.02;
      capas.forEach((m, i) => { m.position.z = PB.z + k * (2.5 + i * 3.4); m.material.opacity = k * (0.42 - i * 0.05); });
    };
  }
  // CPU: la tapa sube y el silicio ampliado aparece delante, zona a zona
  {
    const p = piezas.cpu;
    const orden = ['puertas', 'alu', 'registros', 'control', 'cache'];
    p.abrir = (k, t) => {
      p.ref.ihs.position.z = 0.28 + k * 4;
      piezas.disipador.extra = (piezas.disipador.extra || new THREE.Vector3()).set(0, k * 26, k * 4);
      if (explorando && abierta === 'cpu') {
        const actual = orden[Math.floor(t / 2200) % orden.length];
        Object.entries(regiones).forEach(([id, r]) => (r.objetivo = id === actual ? 1 : 0.15));
        mostrarPaso(orden.indexOf(actual) + 1);
      }
    };
    p.alAbrir = (si) => { verChip(si); if (!si) Object.values(regiones).forEach((r) => (r.objetivo = 0)); };
  }
  // Disipador: el ventilador se aparta, las aletas se vuelven translúcidas, el calor sube y el aire cruza
  {
    const p = piezas.disipador, g = new THREE.Group();
    const calor = particulas(80, 0xff6a1e, 0.45), aire = particulas(160, 0x9fd8ff, 0.28);
    g.add(calor, aire); g.visible = false; p.grupo.add(g); p.interior = g;
    p.abrir = (k, t) => {
      p.ref.vcpu.position.x = 9.7 - k * 8;
      p.ref.matAleta.opacity = 1 - k * 0.72; p.ref.matTapaDis.opacity = 1 - k * 0.7;
      // Abierto, basta una aleta de cada tres para leer la pila: 46 capas translúcidas a pantalla completa pesan mucho
      p.ref.aletas.forEach((a, i) => (a.visible = k < 0.35 || i % 3 === 0));
      g.visible = k > 0.02;
      const pc = calor.geometry.attributes.position, pa = aire.geometry.attributes.position;
      for (let i = 0; i < pc.count; i++) { const u = (calor.userData.fase[i] + t / 2600) % 1; pc.setXYZ(i, 11.8 + (i % 4) * 0.8, 35 + Math.sin(i) * 0.15, Z0 + 1 + u * 15); }
      for (let i = 0; i < pa.count; i++) { const u = (aire.userData.fase[i] + t / 1800) % 1; pa.setXYZ(i, 8 + u * 12, 29.5 + ((i * 37) % 110) / 10, -4.8 + ((i * 53) % 110) / 10); }
      pc.needsUpdate = pa.needsUpdate = true;
    };
  }
  // RAM: los disipadores laterales se abren y aparece la rejilla de celdas
  {
    const p = piezas.ram, g = new THREE.Group();
    const [cv, x] = canvas(512, 512); const tex = texDe(cv);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide }));
    panel.position.set(-5, 35, 1); panel.rotation.y = 0.35; g.add(panel);
    g.visible = false; p.grupo.add(g); p.interior = g;
    let ultimo = 0;
    p.abrir = (k, t) => {
      p.ref.lados.forEach((l) => (l.position.x = l.userData.s * k * 1.6));
      g.visible = k > 0.02; panel.scale.setScalar(Math.max(0.01, k));
      if (t - ultimo > 120 && g.visible) {
        ultimo = t;
        const mem = window.cpu.mem, fila = Math.floor(t / 300) % 16;
        x.fillStyle = 'rgba(14,12,22,.92)'; x.fillRect(0, 0, 512, 512);
        x.font = '500 17px "IBM Plex Mono"'; x.fillStyle = '#b9b4d8'; x.fillText('32 casillas × 8 bits · cada punto es un condensador', 16, 30);
        for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
          const byte = mem[r * 2 + (c >> 3)], on = byte & (128 >> (c & 7));
          x.fillStyle = r === fila ? (on ? '#ffd27a' : '#2b5f6b') : (on ? '#2fd6f0' : '#221e33');
          x.beginPath(); x.arc(40 + c * 28, 70 + r * 27, on ? 9 : 6, 0, 7); x.fill();
        }
        x.fillStyle = '#ffb21e'; x.fillText('← fila leída', 40 + 16 * 28 - 10, 75 + fila * 27);
        tex.needsUpdate = true;
      }
    };
  }
  // SSD: la etiqueta se levanta y el chip NAND se despliega en pisos
  {
    const p = piezas.ssd, g = new THREE.Group();
    const pisos = [];
    for (let i = 0; i < 12; i++) {
      const m = caja(2.2, 1.6, 0.06, new THREE.MeshStandardMaterial({ color: i % 2 ? 0x2a2440 : 0x3a3060, roughness: 0.4, metalness: 0.3, transparent: true, opacity: 0.85 }), 0.01);
      g.add(m); pisos.push(m);
    }
    const e = particulas(70, 0x2fd6f0, 0.18); g.add(e);
    g.position.set(11.5 - 1.6, 27.5, Z0 + 0.4); g.visible = false; p.grupo.add(g); p.interior = g;
    p.abrir = (k, t) => {
      p.ref.pegSsd.position.z = 0.235 + k * 3; p.ref.pegSsd.rotation.x = k * 0.6;
      p.ref.nand.position.z = 0.08 + k * 1.2;
      g.visible = k > 0.02;
      pisos.forEach((m, i) => { m.position.z = 1.4 + i * 0.42 * k; });
      const pe = e.geometry.attributes.position;
      for (let i = 0; i < pe.count; i++) { const u = (e.userData.fase[i] + t / 2200) % 1; pe.setXYZ(i, -0.9 + (i % 7) * 0.3, -0.6 + ((i * 3) % 5) * 0.3, 1.4 + u * 11 * 0.42 * k); }
      pe.needsUpdate = true;
    };
  }
  // Tarjeta gráfica: carcasa abajo, placa trasera arriba, chip con miles de núcleos
  {
    const p = piezas.grafica, g = new THREE.Group();
    g.add(en(caja(26, 0.15, 11, M.pcbNegro, 0.02), 0, 1.75, 0));
    const die = caja(3.2, 0.1, 3.2, new THREE.MeshPhysicalMaterial({ map: texturaSilicio(), roughness: 0.2, metalness: 0.6, iridescence: 1 }), 0.02);
    g.add(en(die, -1, 1.88, 0));
    for (let i = 0; i < 8; i++) {
      const ch = chipPlano(1.4, 1.2, ['GDDR6'], 0.1); ch.rotation.x = -Math.PI / 2;
      const a = (i / 8) * Math.PI * 2; g.add(en(ch, -1 + Math.cos(a) * 3.6, 1.83, Math.sin(a) * 3.6));
    }
    for (let i = 0; i < 6; i++) { const ch = chipPlano(0.8, 0.8, ['R22'], 0.3); ch.rotation.x = -Math.PI / 2; g.add(en(ch, 6 + i * 1.1, 1.83, -3.5)); }
    const nucleos = particulas(400, 0xa78bff, 0.12);
    const pn = nucleos.geometry.attributes.position;
    for (let i = 0; i < pn.count; i++) pn.setXYZ(i, -1 - 1.5 + (i % 20) * 0.158, 1.95, -1.5 + Math.floor(i / 20) * 0.158);
    g.add(nucleos);
    g.visible = false; p.ref.gpu.add(g); p.interior = g;
    p.abrir = (k, t) => {
      p.ref.carcasa.position.y = -k * 6; p.ref.trasera.position.set(0, k * 5, -k * 4); p.ref.trasera.rotation.x = -k * 1.25;
      g.visible = k > 0.02;
      nucleos.material.opacity = 0.4 + 0.6 * Math.abs(Math.sin(t / 180));
      nucleos.material.size = 0.1 + 0.05 * Math.sin(t / 90);
    };
  }
  // Monitor: las capas del panel se separan
  {
    const p = piezas.monitor, g = new THREE.Group();
    const [cv, x] = canvas(256, 256);
    for (let i = 0; i < 256; i += 12) { x.fillStyle = '#ff3b3b'; x.fillRect(i, 0, 4, 256); x.fillStyle = '#3bff6a'; x.fillRect(i + 4, 0, 4, 256); x.fillStyle = '#3b7bff'; x.fillRect(i + 8, 0, 4, 256); }
    const filtro = texDe(cv); filtro.wrapS = filtro.wrapT = THREE.RepeatWrapping; filtro.repeat.set(10, 6);
    const capas = [
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(1.4), toneMapped: false }),
      new THREE.MeshBasicMaterial({ color: 0x7c8a99, transparent: true, opacity: 0.45 }),
      new THREE.MeshPhysicalMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.25, roughness: 0, iridescence: 1 }),
      new THREE.MeshBasicMaterial({ map: filtro, transparent: true, opacity: 0.75, toneMapped: false }),
      new THREE.MeshBasicMaterial({ color: 0x7c8a99, transparent: true, opacity: 0.4 }),
    ].map((mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(54.4, 30.6), mat); mat.side = THREE.DoubleSide; mat.depthWrite = false; m.position.set(52, 25.4, -4.2); g.add(m); return m; });
    g.visible = false; p.grupo.add(g); p.interior = g;
    p.abrir = (k) => {
      g.visible = k > 0.02;
      capas.forEach((m, i) => (m.position.z = -4.25 + k * (1 + i * 3.2)));
      p.ref.pant.position.z = -4.18 + k * 16;
    };
  }
  // Disco duro: la tapa se levanta, el plato gira y el brazo barre las pistas
  {
    const p = piezas.hdd, r = p.ref;
    p.abrir = (k, t) => {
      r.tapaHdd.position.y = k * 6; r.tapaHdd.position.x = -k * 3;
      r.plato.rotation.y = t / 60;
      r.brazoPiv.rotation.y = -0.35 * k * (0.5 + 0.5 * Math.sin(t / 700));
    };
  }
  // Teclado: las teclas suben y se ven los interruptores; una tecla se pulsa sola
  {
    const p = piezas.teclado, r = p.ref;
    p.abrir = (k, t) => {
      r.tec.userData.pcb.visible = k > 0.02;
      // Escribe «HOLA» tecla a tecla: la tecla baja y su interruptor se cierra
      const nombres = r.letras.userData.nombres, palabra = ['H', 'O', 'L', 'A'];
      const activa = nombres.indexOf(palabra[Math.floor(t / 600) % palabra.length]);
      const baja = (i) => (i === activa && k > 0.9 && (t % 600) < 300 ? 0.9 : 0);
      r.capas.children.forEach((c, i) => { c.position.y = c.userData.y0 + k * 2.2 - baja(i); });
      r.letras.children.forEach((c, i) => { c.position.y = c.userData.y0 + k * 2.2 - baja(i); });
      r.inters.children.filter((c) => !c.userData.diodo).forEach((c, i) => (c.scale.y = baja(i) ? 0.45 : 1));
    };
  }
  // Ratón: la carcasa sube, se enciende el LED del sensor
  {
    const p = piezas.raton, r = p.ref;
    p.abrir = (k, t) => {
      // La carcasa se aparta hacia atrás y arriba: se ven a la vez sus botones y la placa de debajo
      r.tapaR.position.set(k * 4.8, k * 0.4, k * 0.4); r.tapaR.rotation.z = -k * 0.12;
      const brillo = 0.55 + 0.35 * Math.sin(t / 60);
      r.luz.material.opacity = k * brillo; r.rayo.material.opacity = k * brillo; r.punto.material.opacity = k * (0.6 + 0.4 * brillo);
      r.rueda.rotation.y = (t / 300) * k;
      // Clic izquierdo y clic derecho por turnos: el botón baja y su microinterruptor se cierra
      const lado = Math.floor(t / 900) % 2, pulsa = k > 0.9 && (t % 900) < 280;
      r.botones.forEach((b, i) => (b.rotation.x = pulsa && i === lado ? 0.06 : 0));
      r.micros.forEach((m, i) => { const on = pulsa && i === lado; m.userData.pulsador.position.y = on ? 0.44 : 0.52; m.userData.pulsador.material.emissive.setHex(on ? 0x881010 : 0); });
    };
  }
  piezas.cristal.abrir = (k) => { piezas.cristal.ref.vidrio.position.z = 10.55 + k * 40; piezas.cristal.ref.vidrio.visible = k < 0.98; };
  // Marca qué pieza es cada malla, para poder pulsarlas
  Object.entries(piezas).forEach(([id, p]) => {
    p.k = 0; p.kObj = 0;
    p.grupo.traverse((o) => { if (o.isMesh) o.userData.pieza = id; });
  });
}

// Ficha lateral
let ficha;
function mostrarPaso(n) {
  if (!ficha) return;
  ficha.querySelectorAll('.ficha-pasos li').forEach((li, i) => li.classList.toggle('ahora', i + 1 === n));
}
function pintarFicha(id) {
  ficha = document.getElementById('ficha');
  if (!ficha) return;
  if (!id) { ficha.hidden = true; return; }
  const i = INFO[id];
  ficha.hidden = false;
  ficha.querySelector('.ficha-titulo').textContent = i.titulo;
  ficha.querySelector('.ficha-que').textContent = i.que;
  const ol = ficha.querySelector('.ficha-pasos');
  ol.replaceChildren(...i.pasos.map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
  ficha.querySelector('.ficha-viaje').href = '#' + i.viaje;
}

const ENCUADRE_AUTO = new Set(['placabase', 'disipador', 'ram', 'grafica', 'hdd', 'teclado', 'raton']);
function irA(clave) {
  if (ENCUADRE_AUTO.has(clave)) {
    // Encuadre según el tamaño real de la pieza, con margen para el despiece
    const rf = piezas[clave].ref || {}, nucleo = rf.carcasa || rf.gpu || rf.hdd || piezas[clave].grupo; // sin los cables largos; la gráfica entera, no solo su chip
    const b = new THREE.Box3().setFromObject(nucleo), c = b.getCenter(new THREE.Vector3());
    if (piezas[clave].extra) c.sub(piezas[clave].extra); // encuadre en reposo, aunque otra pieza la tenga apartada
    const r = b.getSize(new THREE.Vector3()).length() * 0.5;
    const mesa = { grafica: [-0.25, 0.8, 1, 1.7], ram: [0.12, 0.2, 1, 1.5], hdd: [0.15, 1.1, 1, 0.85], teclado: [-0.1, 1.2, 1, 0.75], raton: [0.1, 1.5, 1, 1] }[clave];
    const dist = Math.max(mesa ? (clave === "raton" ? 19 : 14) : 20, (r / Math.tan((camera.fov * Math.PI) / 360)) * (mesa ? mesa[3] : 1.2));
    const pos = c.clone().add(new THREE.Vector3(...(mesa ? mesa.slice(0, 3) : [-0.35, 0.1, 1])).normalize().multiplyScalar(dist));
    if (clave !== 'teclado' && clave !== 'raton') pos.y = Math.min(pos.y, 41); // por debajo del techo de la caja, mirando a través del cristal
    foco = { pos, target: c };
    despertar(2500);
    return;
  }
  const v = FOCO[clave];
  foco = { pos: new THREE.Vector3(...v[0]), target: new THREE.Vector3(...v[1]) };
  despertar(2500);
}

// Rayos X: al abrir una pieza, las demás se vuelven casi transparentes.
// El fantasma es un material barato (Lambert) y compartido por cada material original: a 7 % de opacidad
// no se aprecian reflejos ni rugosidad, y así el coste por píxel cae mucho.
const fantasmas = new Map();
function materialFantasma(m0) {
  if (fantasmas.has(m0)) return fantasmas.get(m0);
  // Todos los fantasmas usan el mismo programa: Lambert con textura (blanca si la pieza no tiene); recibe luz y no se ve como neblina blanca
  const m = (m0.isMesh || m0.isMaterial) && !m0.isPointsMaterial && !m0.isLineBasicMaterial
    ? new THREE.MeshLambertMaterial({ color: m0.color ? m0.color.clone() : 0xffffff, map: m0.map || texBlanca(), transparent: true, opacity: Math.min(m0.opacity, 0.07), depthWrite: false })
    : Object.assign(m0.clone(), { transparent: true, opacity: Math.min(m0.opacity, 0.07), depthWrite: false });
  fantasmas.set(m0, m);
  return m;
}
let blanca = null;
function texBlanca() { if (!blanca) { blanca = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanca.needsUpdate = true; } return blanca; }
function fantasma(p, si) {
  p.grupo.traverse((o) => {
    if (!o.isMesh && !o.isPoints) return;
    if (si) {
      if (!o.userData.matOrig) {
        o.userData.matOrig = o.material;
        const fant = materialFantasma;
        o.userData.matFant = Array.isArray(o.material) ? o.material.map(fant) : fant(o.material);
      }
      o.material = o.userData.matFant;
      if (o.userData.matOrig.userData && o.userData.matOrig.userData.pila) { o.visible = false; o.userData.ocultaFant = true; }
      if (o.userData.sombraOrig === undefined) o.userData.sombraOrig = o.castShadow;
      o.castShadow = false; // un fantasma no tapa la luz
    } else if (o.userData.matOrig) { o.material = o.userData.matOrig; if (o.userData.ocultaFant) { o.visible = true; o.userData.ocultaFant = false; } if (o.userData.sombraOrig !== undefined) o.castShadow = o.userData.sombraOrig; }
    sombraSucia = true;
  });
}
// Montaje anidado: la pieza abierta se despieza y se vuelve a montar parte a parte antes de abrirse
function partesDe(p) {
  const valida = (o) => o.visible && !o.isPoints && o !== p.interior;
  let nodos = p.grupo.children.filter(valida);
  for (let n = 0; n < 4 && nodos.length < 3 && nodos.some((o) => o.children.length); n++) {
    nodos = nodos.flatMap((o) => (o.children.length ? o.children.filter(valida) : [o]));
  }
  return nodos;
}
function iniciarDespiece(p) {
  terminarDespiece(p);
  p.grupo.updateMatrixWorld(true);
  const partes = partesDe(p), n = partes.length;
  const caja = new THREE.Box3().setFromObject(p.grupo), centro = caja.getCenter(new THREE.Vector3());
  const tam = Math.min(40, caja.getSize(new THREE.Vector3()).length());
  p.despiece = {
    t0: performance.now(), dur: Math.min(4200, n * 260),
    partes: partes.map((o, i) => {
      const pc = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
      const dir = pc.clone().sub(centro); dir.z = Math.max(dir.z, 0);
      if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
      dir.normalize().multiplyScalar(tam * 0.3).add(new THREE.Vector3(0, 0, tam * (0.2 + 0.35 * i / n)));
      const a = o.parent.worldToLocal(pc.clone()), b = o.parent.worldToLocal(pc.clone().add(dir));
      return { o, orig: o.position.clone(), off: b.sub(a) };
    }),
  };
}
function terminarDespiece(p) {
  if (!p.despiece) return;
  p.despiece.partes.forEach(({ o, orig }) => o.position.copy(orig));
  p.despiece = null;
}
function animarDespiece(p, t) {
  const d = p.despiece, r = t - d.t0, n = d.partes.length;
  const sale = 1 - Math.pow(1 - Math.min(1, r / 600), 3);
  d.partes.forEach(({ o, orig, off }, i) => {
    const k = Math.max(0, Math.min(1, (r - 900 - (i / n) * d.dur) / 650));
    const vuelve = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    o.position.copy(orig).addScaledVector(off, sale * (1 - vuelve));
  });
  if (r > 900 + d.dur + 650) {
    terminarDespiece(p);
    pulsoBloom = t; inicioPasos = t;
    p.kObj = 1; p.alAbrir && p.alAbrir(true);
  }
}
let inicioPasos = 0;
function abrirPieza(id) {
  Object.entries(piezas).forEach(([k, p]) => { if (k !== 'cristal') fantasma(p, !!id && k !== id && !(id === 'cpu' && k === 'placabase')); });
  // Con una pieza de la torre abierta, monitor, teclado y ratón quedan fuera de cuadro: mejor no dibujarlos
  const perif = ['monitor', 'teclado', 'raton'];
  perif.forEach((k) => { const p = piezas[k]; if (p && p.on) p.grupo.visible = !id || perif.includes(id); });
  if (abierta) { const pa = piezas[abierta]; terminarDespiece(pa); pa.kObj = 0; pa.alAbrir && pa.alAbrir(false); }
  abierta = id;
  piezas.cristal.kObj = id ? 1 : 0;
  if (id) {
    const p = piezas[id];
    if (!reducido && id !== 'cristal') { p.k = 0; p.abrir && p.abrir(0, performance.now()); iniciarDespiece(p); }
    else { p.kObj = 1; p.alAbrir && p.alAbrir(true); inicioPasos = performance.now(); }
    irA(id);
  } else irA('todo');
  pintarFicha(id);
  sobre = null; etiqueta.classList.remove('visible', 'sobre');
  encuadrar();
  document.dispatchEvent(new CustomEvent('pieza-abierta', { detail: id }));
  despertar(2000);
}

function explorar(si) {
  explorando = si;
  if (ajustarLienzo) ajustarLienzo();
  if (!controles) {
    controles = new OrbitControls(camera, renderer.domElement);
    controles.enableDamping = true; controles.dampingFactor = 0.08;
    controles.minDistance = 6; controles.maxDistance = 220;
    controles.maxPolarAngle = Math.PI * 0.49;
    controles.addEventListener('start', () => { foco = null; despertar(4000); });
    controles.addEventListener('change', () => { cambioCtrl = performance.now(); ultimaAccion = cambioCtrl; despertar(600); });
    renderer.domElement.addEventListener('pointermove', alMover);
    renderer.domElement.addEventListener('pointerdown', (e) => (pulsoIni = { x: e.clientX, y: e.clientY }));
    renderer.domElement.addEventListener('click', alPulsar);
  }
  controles.enabled = si;
  encuadrar();
  etiqueta.classList.remove('visible');
  if (si) {
    // Explorar enseña el ordenador montado aunque se entre desde la mitad del capítulo del montaje
    if (enMontaje) montaje(false);
    piezas.cristal.kObj = 1;
    controles.target.copy(camTarget);
    Object.entries(piezas).forEach(([id, p]) => { if (!p.on) { p.on = true; p.anim = { t0: performance.now() - Math.random() * 300, dir: 1 }; p.f = 0; p.scroll = false; p.grupo.position.copy(p.desde); p.grupo.visible = true; } });
    encender(true);
    abrirPieza(null); disipFant = false;
  } else {
    abrirPieza(null); disipFant = false; // deja todas las piezas sólidas
    pintarFicha(null);
    fantasmaDisipador();
    renderer.domElement.style.cursor = '';
  }
  despertar(1500);
}

function piezaBajo(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ptr, camera);
  const objetivos = Object.entries(piezas).filter(([id, p]) => INFO[id] && p.grupo.visible).map(([, p]) => p.grupo);
  // Lo que está en rayos X no se puede pulsar: solo responde lo que se ve
  const hit = raycaster.intersectObjects(objetivos, true).find((h) => h.object.userData.pieza && INFO[h.object.userData.pieza] && h.object.material !== h.object.userData.matFant && !(h.object.material && h.object.material.opacity < 0.2));
  return hit ? hit.object.userData.pieza : null;
}
function alMover(e) {
  if (!explorando) return;
  ultimaAccion = performance.now();
  sobre = piezaBajo(e);
  renderer.domElement.style.cursor = sobre ? 'pointer' : 'grab';
  const r = contenedor.getBoundingClientRect();
  if (sobre && sobre !== abierta) {
    etiqueta.textContent = INFO[sobre].titulo + ' · pulsa para abrirla';
    etiqueta.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
    etiqueta.classList.add('visible', 'sobre');
  } else etiqueta.classList.remove('visible', 'sobre');
  despertar(300);
}
let pulsoIni = null;
function alPulsar(e) {
  if (!explorando) return;
  // Si el gesto fue un arrastre para girar, no es un clic
  if (pulsoIni && Math.hypot(e.clientX - pulsoIni.x, e.clientY - pulsoIni.y) > 6) return;
  const id = piezaBajo(e);
  if (id) abrirPieza(id === abierta ? null : id);
}

// Se llama en cada fotograma desde bucle()
function pasoExplorar(t) {
  if (abierta && piezas[abierta].despiece) { animarDespiece(piezas[abierta], t); if (pasoAct !== 0) { pasoAct = 0; mostrarPaso(0); } }
  else if (abierta && abierta !== 'cpu' && INFO[abierta]) {
    const n = INFO[abierta].pasos.length, paso = Math.floor((t - inicioPasos) / 2600) % n + 1;
    if (paso !== pasoAct) { pasoAct = paso; mostrarPaso(paso); }
  }
  Object.values(piezas).forEach((p) => {
    if (p.kObj === undefined) return;
    if (p.k !== p.kObj) sombraSucia = true;
    p.k += (p.kObj - p.k) * (1 - Math.exp(-dtUlt * 3.8));
    if (Math.abs(p.k - p.kObj) < 0.001) p.k = p.kObj;
    if (p.abrir && (p.k > 0.0005 || p.kObj > 0)) p.abrir(p.k, t);
  });
  if (!explorando) return false;
  if (foco) {
    camera.position.lerp(foco.pos, 1 - Math.exp(-dtUlt * 3.8));
    controles.target.lerp(foco.target, 1 - Math.exp(-dtUlt * 3.8));
    if (camera.position.distanceTo(foco.pos) < 0.05) foco = null;
  }
  controles.update();
  return true;
}
