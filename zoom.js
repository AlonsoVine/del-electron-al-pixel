// Zoom continuo: de la torre al transistor, sin cortes.
// Cada nivel se dibuja en sus propias coordenadas (un cuadrado de lado 1 centrado en 0,0)
// y el hijo vive dentro del padre en (c, r): centro y lado relativos. Así la precisión
// no se pierde aunque bajemos siete órdenes de magnitud.
(function () {
  const PI2 = Math.PI * 2;
  let anchoLienzo = 600;
  // Ruido determinista: el mismo dibujo en cada fotograma
  const azar = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  const C = {
    papel: '#f7f8fa', silicio: '#e8ebf0', tinta: '#182031', tinta2: '#4b566b', linea: '#c6cdd8',
    oxido: '#1f1a35', oxido2: '#2c2650', oro: '#f0b13b', rosa: '#e3649b', cian: '#3fb8d0', verde: '#78c37b', lila: '#a291f2',
    cobre: '#c9874a', sustrato: '#2f6a4c', poli: '#d9534f', difusion: '#78c37b', metal: '#4d8fd6',
  };

  function rotulo(x, t, px, py, tam, color, alin) {
    x.save();
    x.fillStyle = color || '#fff';
    x.font = `500 ${tam}px "IBM Plex Mono", ui-monospace, monospace`;
    x.textAlign = alin || 'center'; x.textBaseline = 'middle';
    x.fillText(t, px, py);
    x.restore();
  }
  // Los rótulos se escriben en píxeles de pantalla, no en unidades del nivel
  function rotuloEn(x, s, t, ux, uy, tam, color, alin) {
    if (s < anchoLienzo * 0.6) return; // un nivel todavía pequeño no se llena de letras
    x.save(); x.scale(1 / s, 1 / s); rotulo(x, t, ux * s, uy * s, tam, color, alin); x.restore();
  }

  // ---------- Los niveles ----------
  // W: ancho real que abarca el nivel cuando llena la vista (metros). c: dónde está el hijo.
  const NIVELES = [
    {
      nombre: 'La torre', W: 0.9, c: [-0.018, -0.105],
      texto: 'La torre mide unos 45 cm de alto. El procesador está en el centro de la placa base; aquí le hemos quitado el disipador.',
      dibujar(x, s) {
        const g = x.createLinearGradient(0, -0.5, 0, 0.5); g.addColorStop(0, '#eef0f4'); g.addColorStop(1, '#d6dbe3');
        x.fillStyle = g; x.fillRect(-0.5, -0.5, 1, 1);
        x.fillStyle = '#c3c9d3'; x.fillRect(-0.5, 0.25, 1, 0.25); // mesa
        // caja
        x.fillStyle = '#20232c'; x.fillRect(-0.12, -0.26, 0.24, 0.51);
        x.fillStyle = C.oxido; x.fillRect(-0.108, -0.245, 0.216, 0.48);
        // placa base
        x.fillStyle = C.oxido2; x.fillRect(-0.098, -0.23, 0.17, 0.2);
        for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(201,135,74,.35)'; x.fillRect(-0.095 + i * 0.012, -0.03 - azar(i) * 0.19, 0.0012, 0.19 * azar(i + 9)); }
        // RAM
        x.fillStyle = C.cian; [0.028, 0.037, 0.046, 0.055].forEach((px) => x.fillRect(px, -0.2, 0.005, 0.15));
        // zócalo y procesador
        x.fillStyle = '#9aa1ad'; x.fillRect(-0.05, -0.14, 0.064, 0.07);
        x.fillStyle = C.sustrato; x.fillRect(-0.04, -0.13, 0.044, 0.05);
        x.fillStyle = '#4a2c62'; x.fillRect(-0.026, -0.115, 0.016, 0.02);
        // gráfica, fuente, ventilador
        x.fillStyle = '#353a46'; x.fillRect(-0.098, -0.01, 0.17, 0.035);
        x.fillStyle = C.lila; x.fillRect(-0.098, 0.022, 0.17, 0.004);
        x.fillStyle = '#2a2e38'; x.fillRect(-0.098, 0.14, 0.196, 0.085);
        x.strokeStyle = '#555c6b'; x.lineWidth = 1.5 / s;
        x.beginPath(); x.arc(0.085, -0.19, 0.03, 0, PI2); x.stroke();
        x.beginPath(); x.arc(0.085, -0.19, 0.006, 0, PI2); x.stroke();
        // indicador
        x.strokeStyle = C.oro; x.lineWidth = 2 / s; x.strokeRect(-0.054, -0.144, 0.072, 0.078);
        x.strokeStyle = C.tinta; x.lineWidth = 1 / s; x.beginPath(); x.moveTo(0.018, -0.105); x.lineTo(0.15, -0.105); x.stroke();
        rotuloEn(x, s, 'procesador', 0.155, -0.105, 13, C.tinta, 'left');
      },
    },
    {
      nombre: 'El procesador', W: 0.08, c: [0, 0],
      texto: 'El procesador mide unos 4 cm de lado. Sin la tapa metálica se ve, en el centro, el trozo de silicio.',
      dibujar(x, s) {
        x.fillStyle = '#9aa1ad'; x.fillRect(-0.5, -0.5, 1, 1);
        x.fillStyle = '#7d8492';
        for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) x.fillRect(i * 0.04 - 0.003, j * 0.04 - 0.003, 0.006, 0.006);
        x.fillStyle = C.sustrato; x.fillRect(-0.28, -0.28, 0.56, 0.56);
        // condensadores y pistas del sustrato
        for (let i = 0; i < 40; i++) {
          const a = azar(i) * PI2, rr = 0.16 + azar(i + 40) * 0.1;
          x.fillStyle = i % 3 ? '#b9946a' : '#d8d2c4';
          x.fillRect(Math.cos(a) * rr - 0.006, Math.sin(a) * rr - 0.003, 0.012, 0.006);
        }
        x.fillStyle = '#e6c46a'; x.fillRect(-0.27, 0.255, 0.03, 0.02); // marca del pin 1
        // silicio
        const g = x.createLinearGradient(-0.1, -0.07, 0.1, 0.07);
        g.addColorStop(0, '#3b2d6b'); g.addColorStop(0.4, '#1f5e74'); g.addColorStop(0.7, '#6a4a2a'); g.addColorStop(1, '#4a2c62');
        x.fillStyle = g; x.fillRect(-0.094, -0.069, 0.188, 0.138);
        x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1 / s; x.strokeRect(-0.094, -0.069, 0.188, 0.138);
        rotuloEn(x, s, 'silicio', 0, -0.09, 12, '#fff');
      },
    },
    {
      nombre: 'El silicio', W: 0.022, c: [-0.19, -0.105],
      texto: 'El silicio, del tamaño de una uña. Cada zona hace un trabajo: los núcleos (rosa), la memoria caché (cian), el control de la memoria y las conexiones (lila).',
      dibujar(x, s) {
        x.fillStyle = C.sustrato; x.fillRect(-0.5, -0.5, 1, 1);
        const g = x.createLinearGradient(-0.34, -0.25, 0.34, 0.25);
        g.addColorStop(0, '#2b2150'); g.addColorStop(1, '#3a2348');
        x.fillStyle = g; x.fillRect(-0.34, -0.25, 0.68, 0.5);
        const bloque = (bx, by, bw, bh, col, n, semilla) => {
          x.fillStyle = col + '33'; x.fillRect(bx, by, bw, bh);
          for (let i = 0; i < n; i++) { x.fillStyle = col + (azar(semilla + i) < 0.5 ? '66' : '33'); x.fillRect(bx + azar(semilla + i * 3) * bw * 0.95, by + azar(semilla + i * 7) * bh * 0.95, bw * 0.05 * azar(i + 1), bh * 0.04); }
          x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 1 / s; x.strokeRect(bx, by, bw, bh);
        };
        // cuatro núcleos a cada lado de la caché
        [[-0.32, -0.23], [-0.32, 0.01], [0.1, -0.23], [0.1, 0.01]].forEach(([bx, by], k) => bloque(bx, by, 0.22, 0.2, C.rosa, 260, k * 1000));
        bloque(-0.08, -0.23, 0.16, 0.44, C.cian, 0, 0);
        for (let i = 0; i < 22; i++) for (let j = 0; j < 8; j++) { x.fillStyle = 'rgba(160,230,255,.35)'; x.fillRect(-0.075 + j * 0.019, -0.225 + i * 0.0198, 0.015, 0.016); }
        bloque(-0.32, 0.215, 0.64, 0.025, C.lila, 40, 77);
        rotuloEn(x, s, 'núcleo', -0.21, -0.03, 12, '#fff');
        rotuloEn(x, s, 'caché', 0, 0.0, 12, '#fff');
        x.strokeStyle = C.oro; x.lineWidth = 2 / s; x.strokeRect(-0.19 - 0.068, -0.105 - 0.068, 0.136, 0.136);
      },
    },
    {
      nombre: 'Un núcleo', W: 0.003, c: [0.12, 0.05],
      texto: 'Unos milímetros dentro de un núcleo: bloques de lógica, registros y la ALU, unidos por capas de cables de cobre.',
      dibujar(x, s) {
        x.fillStyle = '#2b2150'; x.fillRect(-0.5, -0.5, 1, 1);
        const zona = (bx, by, bw, bh, col, tipo, sem) => {
          x.fillStyle = col + '30'; x.fillRect(bx, by, bw, bh);
          if (tipo === 'rejilla') for (let i = bx; i < bx + bw; i += 0.012) for (let j = by; j < by + bh; j += 0.012) { x.fillStyle = col + '55'; x.fillRect(i, j, 0.008, 0.008); }
          else for (let i = 0; i < 900; i++) { x.fillStyle = col + (azar(sem + i) < 0.4 ? '80' : '40'); x.fillRect(bx + azar(sem + i * 3) * bw, by + azar(sem + i * 5) * bh, 0.004 + azar(i) * 0.01, 0.003); }
          x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1 / s; x.strokeRect(bx, by, bw, bh);
        };
        zona(-0.45, -0.4, 0.4, 0.35, C.rosa, 'ruido', 1);
        zona(-0.45, 0.02, 0.25, 0.38, C.cian, 'rejilla', 2);
        zona(-0.15, 0.02, 0.2, 0.38, C.oro, 'ruido', 3);
        zona(0.02, -0.4, 0.43, 0.38, C.verde, 'ruido', 4);
        zona(0.08, 0.0, 0.37, 0.4, C.rosa, 'ruido', 5);
        // pistas de cobre por encima
        x.globalAlpha *= 0.55;
        for (let i = 0; i < 40; i++) { x.fillStyle = C.cobre; x.fillRect(-0.5, -0.48 + i * 0.025, 1, 0.0025); }
        for (let i = 0; i < 26; i++) { x.fillStyle = '#e0a56a'; x.fillRect(-0.48 + i * 0.038, -0.5, 0.004, 1); }
        x.globalAlpha /= 0.55;
        rotuloEn(x, s, 'registros', -0.325, 0.21, 12, '#fff');
        rotuloEn(x, s, 'ALU', -0.05, 0.21, 12, '#fff');
        rotuloEn(x, s, 'lógica', -0.25, -0.22, 12, '#fff');
        rotuloEn(x, s, 'control', 0.235, -0.21, 12, '#fff');
        x.strokeStyle = C.oro; x.lineWidth = 2 / s; x.strokeRect(0.12 - 0.02, 0.05 - 0.02, 0.04, 0.04);
      },
    },
    {
      nombre: 'Un bloque de lógica', W: 1e-4, c: [0, 0],
      texto: 'Una décima de milímetro: filas y filas de celdas, todas de la misma altura, alimentadas por raíles de metal.',
      dibujar(x, s) {
        x.fillStyle = '#271f45'; x.fillRect(-0.5, -0.5, 1, 1);
        const paso = 0.02;
        for (let f = 0; f < 50; f++) {
          const y = -0.5 + f * paso;
          x.fillStyle = 'rgba(77,143,214,.55)'; x.fillRect(-0.5, y, 1, paso * 0.12);
          let px = -0.5 + azar(f) * 0.02;
          let k = 0;
          while (px < 0.5) {
            const w = 0.01 + azar(f * 100 + k) * 0.04;
            const col = [C.rosa, C.verde, C.oro, C.lila][Math.floor(azar(f * 50 + k * 3) * 4)];
            x.fillStyle = col + '55'; x.fillRect(px, y + paso * 0.2, w - 0.002, paso * 0.7);
            px += w; k++;
          }
        }
        x.globalAlpha *= 0.4;
        for (let i = 0; i < 30; i++) { x.fillStyle = C.cobre; x.fillRect(-0.5 + azar(i + 500) * 1, -0.5, 0.003, 1); }
        x.globalAlpha /= 0.4;
        x.strokeStyle = C.oro; x.lineWidth = 2 / s; x.strokeRect(-0.025, -0.025, 0.05, 0.05);
      },
    },
    {
      nombre: 'Celdas', W: 3e-6, c: [0.034, 0.035],
      texto: 'Unas micras: cada celda es una puerta lógica. En rojo, las puertas de los transistores; en verde, el silicio preparado para conducir; en azul, el metal que las une.',
      dibujar(x, s) {
        x.fillStyle = '#231c3d'; x.fillRect(-0.5, -0.5, 1, 1);
        const alto = 0.14; // una fila de celdas
        for (let f = -4; f < 4; f++) {
          const y0 = f * alto;
          x.fillStyle = C.metal; x.fillRect(-0.5, y0 - 0.006, 1, 0.012);
          // difusiones P (arriba) y N (abajo), cortadas por celda
          let px = -0.5; let k = 0;
          while (px < 0.5) {
            const nPol = 2 + Math.floor(azar(f * 31 + k) * 3);
            const w = nPol * 0.034 + 0.012;
            x.fillStyle = C.difusion + 'aa';
            x.fillRect(px + 0.006, y0 + 0.018, w - 0.012, 0.036);
            x.fillRect(px + 0.006, y0 + 0.086, w - 0.012, 0.036);
            x.fillStyle = C.poli;
            for (let p = 0; p < nPol; p++) x.fillRect(px + 0.017 + p * 0.034, y0 + 0.012, 0.007, 0.116);
            x.fillStyle = C.metal + 'cc'; x.fillRect(px + 0.01, y0 + 0.064, w - 0.03, 0.01);
            x.fillStyle = '#111'; x.fillRect(px + 0.008, y0 + 0.03, 0.006, 0.006); x.fillRect(px + w - 0.02, y0 + 0.098, 0.006, 0.006);
            px += w; k++;
          }
        }
        x.fillStyle = C.metal; x.fillRect(-0.5, 4 * alto - 0.006, 1, 0.012);
        x.strokeStyle = C.oro; x.lineWidth = 2 / s; x.strokeRect(0.034 - 0.05, 0.0, 0.1, 0.14);
        rotuloEn(x, s, 'NAND', 0.034, -0.02, 12, C.oro);
      },
    },
    {
      nombre: 'Una puerta NAND', W: 3.5e-7, c: [-0.07, 0.125],
      texto: 'Una puerta NAND mide menos de una micra: cuatro transistores, dos de tipo P arriba y dos de tipo N abajo. Las barras rojas son las entradas A y B.',
      dibujar(x, s) {
        x.fillStyle = '#231c3d'; x.fillRect(-0.5, -0.5, 1, 1);
        x.fillStyle = C.metal; x.fillRect(-0.5, -0.34, 1, 0.07); x.fillRect(-0.5, 0.27, 1, 0.07);
        x.fillStyle = C.difusion + 'bb'; x.fillRect(-0.2, -0.2, 0.4, 0.15); x.fillRect(-0.2, 0.05, 0.4, 0.15);
        x.fillStyle = C.poli; x.fillRect(-0.085, -0.25, 0.03, 0.5); x.fillRect(0.055, -0.25, 0.03, 0.5);
        x.fillRect(-0.12, -0.02, 0.065, 0.04); x.fillRect(0.055, -0.02, 0.065, 0.04);
        x.fillStyle = '#111';
        [[-0.16, -0.13], [0.0, -0.13], [0.14, -0.13], [-0.16, 0.12], [0.14, 0.12]].forEach(([a, b]) => x.fillRect(a - 0.012, b - 0.012, 0.024, 0.024));
        x.fillStyle = C.metal + 'aa';
        x.fillRect(-0.172, -0.28, 0.024, 0.15); x.fillRect(0.128, -0.28, 0.024, 0.15); // P a VDD
        x.fillRect(-0.172, 0.12, 0.024, 0.16); // N a VSS
        x.fillRect(-0.012, -0.142, 0.25, 0.024); x.fillRect(0.128, -0.142, 0.024, 0.27); x.fillRect(0.128, 0.108, 0.12, 0.024);
        rotuloEn(x, s, 'alimentación (1)', 0, -0.305, 12, '#fff');
        rotuloEn(x, s, 'tierra (0)', 0, 0.305, 12, '#fff');
        rotuloEn(x, s, 'P', -0.24, -0.125, 13, C.verde);
        rotuloEn(x, s, 'N', -0.24, 0.125, 13, C.verde);
        rotuloEn(x, s, 'A', -0.07, -0.27, 13, C.poli);
        rotuloEn(x, s, 'B', 0.07, -0.27, 13, C.poli);
        rotuloEn(x, s, 'salida', 0.19, 0.085, 12, '#fff');
        x.strokeStyle = C.oro; x.lineWidth = 2 / s; x.strokeRect(-0.07 - 0.06, 0.125 - 0.06, 0.12, 0.12);
      },
    },
    {
      nombre: 'Un transistor', W: 6e-8, c: null,
      texto: 'Un transistor: unos 50 nm de lado a lado, y su puerta, solo unos pocos. Cuando la puerta recibe tensión, los electrones pasan de la fuente al drenador. Un pelo mide unos 70 000 nm.',
      dibujar(x, s, t, quieto) {
        x.fillStyle = '#1c1733'; x.fillRect(-0.5, -0.5, 1, 1);
        const on = quieto ? true : (t % 3.2) < 1.9;
        // silicio por debajo
        x.fillStyle = '#2f2a4d'; x.fillRect(-0.5, 0.12, 1, 0.38);
        // fuente y drenador
        x.fillStyle = C.difusion; x.fillRect(-0.46, -0.06, 0.36, 0.18); x.fillRect(0.1, -0.06, 0.36, 0.18);
        // canal
        x.fillStyle = on ? 'rgba(63,184,208,.55)' : 'rgba(120,120,150,.35)'; x.fillRect(-0.1, -0.03, 0.2, 0.12);
        // puerta y su aislante
        x.fillStyle = '#d7d3e8'; x.fillRect(-0.075, -0.075, 0.15, 0.015);
        x.fillStyle = on ? C.oro : C.poli; x.fillRect(-0.07, -0.23, 0.14, 0.155);
        if (on) { x.save(); x.shadowColor = C.oro; x.shadowBlur = 18; x.fillRect(-0.07, -0.23, 0.14, 0.155); x.restore(); }
        // contactos
        x.fillStyle = C.metal; x.fillRect(-0.33, -0.23, 0.08, 0.17); x.fillRect(0.25, -0.23, 0.08, 0.17);
        // electrones
        const n = 18;
        for (let i = 0; i < n; i++) {
          let u = ((azar(i) + (quieto ? 0 : t * 0.35)) % 1);
          let ex = -0.44 + u * 0.88;
          if (!on && ex > -0.11) ex = -0.11 - azar(i + 7) * 0.3; // sin tensión se amontonan antes del canal
          const ey = -0.02 + azar(i + 3) * 0.1;
          x.fillStyle = C.cian; x.beginPath(); x.arc(ex, ey, 0.009, 0, PI2); x.fill();
        }
        rotuloEn(x, s, 'fuente', -0.28, 0.17, 13, '#fff');
        rotuloEn(x, s, 'drenador', 0.24, 0.17, 13, '#fff');
        rotuloEn(x, s, on ? 'puerta: 1' : 'puerta: 0', 0, -0.26, 13, on ? C.oro : '#fff');
        // cota
        x.strokeStyle = '#fff'; x.lineWidth = 1 / s;
        x.beginPath(); x.moveTo(-0.07, 0.2); x.lineTo(0.07, 0.2); x.moveTo(-0.07, 0.185); x.lineTo(-0.07, 0.215); x.moveTo(0.07, 0.185); x.lineTo(0.07, 0.215); x.stroke();
        rotuloEn(x, s, 'unos 8 nm', 0, 0.24, 12, '#fff');
      },
    },
  ];
  // Lado relativo de cada hijo dentro de su padre
  NIVELES.forEach((n, i) => { n.r = NIVELES[i + 1] ? NIVELES[i + 1].W / n.W : 0; });
  const LOG0 = Math.log(NIVELES[0].W), LOGN = Math.log(NIVELES[NIVELES.length - 1].W);
  const lisa = (f) => f * f * (3 - 2 * f);

  // u ∈ [0,1] → cámara (centro P y ancho de vista V) de cada nivel, en sus unidades
  function camaras(u) {
    const w = Math.exp(LOG0 + (LOGN - LOG0) * u);
    let k = 0;
    while (k < NIVELES.length - 1 && w <= NIVELES[k + 1].W) k++;
    const N = NIVELES[k];
    const f = N.r ? Math.log(N.W / w) / Math.log(1 / N.r) : 0;
    const cams = [];
    const e = lisa(Math.min(1, Math.max(0, f)));
    cams[k] = { V: w / N.W, x: N.c ? N.c[0] * e : 0, y: N.c ? N.c[1] * e : 0 };
    for (let j = k - 1; j >= 0; j--) { const P = NIVELES[j], h = cams[j + 1]; cams[j] = { V: h.V * P.r, x: P.c[0] + h.x * P.r, y: P.c[1] + h.y * P.r }; }
    for (let j = k; j < NIVELES.length - 1; j++) { const P = NIVELES[j], a = cams[j]; cams[j + 1] = { V: a.V / P.r, x: (a.x - P.c[0]) / P.r, y: (a.y - P.c[1]) / P.r }; }
    return { cams, k, w, f };
  }

  function medida(m) {
    const u = [[1, 'm'], [1e-2, 'cm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm']];
    for (const [f, n] of u) if (m >= f * 0.999) return `${+(m / f).toPrecision(3)} ${n}`.replace('.', ',');
    return `${+(m / 1e-9).toPrecision(2)} nm`;
  }
  function barra(anchoVista, px) {
    const objetivo = anchoVista * 0.22;
    const p = Math.pow(10, Math.floor(Math.log10(objetivo)));
    const m = [5, 2, 1].map((k) => k * p).find((v) => v <= objetivo) || p;
    return { m, px: (m / anchoVista) * px };
  }

  window.Bancos.zoom = (raiz) => {
    const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lienzo = document.createElement('canvas');
    lienzo.className = 'zoom-lienzo';
    lienzo.setAttribute('role', 'img');
    const escala = document.createElement('div'); escala.className = 'zoom-escala';
    const raya = document.createElement('span'); raya.className = 'zoom-raya';
    const cifra = document.createElement('span');
    escala.append(raya, cifra);
    const nivelTxt = document.createElement('p'); nivelTxt.className = 'zoom-nivel';
    const marco = document.createElement('div'); marco.className = 'zoom-marco';
    marco.append(lienzo, nivelTxt, escala);

    const control = document.createElement('input');
    control.type = 'range'; control.min = 0; control.max = 1000; control.value = 0; control.step = 1;
    control.className = 'zoom-control';
    control.setAttribute('aria-label', 'Acercamiento, de la torre al transistor');
    const extremos = document.createElement('div'); extremos.className = 'zoom-extremos';
    extremos.innerHTML = '<span>torre</span><span>transistor</span>';
    const boton = document.createElement('button'); boton.type = 'button'; boton.className = 'accion';
    const texto = document.createElement('p'); texto.className = 'lectura'; texto.setAttribute('aria-live', 'polite');
    raiz.append(marco, control, extremos, boton, texto);

    let u = 0, nivelAct = -1, viaje = null, visible = false, pedido = 0, t0 = performance.now();
    const x = lienzo.getContext('2d');

    function pintar(ahora) {
      pedido = 0;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const W = lienzo.clientWidth, H = lienzo.clientHeight;
      if (!W) return;
      anchoLienzo = W;
      if (lienzo.width !== Math.round(W * dpr)) { lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr); }
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = C.oxido; x.fillRect(0, 0, W, H);
      const { cams, k: kc, w, f } = camaras(u);
      const k = f > 0.6 && kc < NIVELES.length - 1 ? kc + 1 : kc; // se nombra el nivel que ya domina la vista
      const t = (ahora - t0) / 1000;
      const A = H / W;
      for (let i = 0; i < NIVELES.length; i++) {
        const cam = cams[i];
        const s = W / cam.V; // píxeles por unidad del nivel
        if (s < 30) break; // el resto es más pequeño que un punto
        // si el hijo ya tapa toda la vista, este no hace falta
        const h = cams[i + 1];
        if (h && Math.abs(h.x) + h.V / 2 <= 0.5 && Math.abs(h.y) + (h.V * A) / 2 <= 0.5 && W / h.V >= 160) continue;
        x.save();
        x.translate(W / 2, H / 2); x.scale(s, s); x.translate(-cam.x, -cam.y);
        x.globalAlpha = i === 0 ? 1 : Math.min(1, Math.max(0, (s - 40) / 120));
        x.beginPath(); x.rect(-0.5, -0.5, 1, 1); x.clip();
        NIVELES[i].dibujar(x, s, t, reducido);
        x.restore();
      }
      const b = barra(w, W);
      raya.style.width = b.px + 'px';
      cifra.textContent = medida(b.m);
      if (k !== nivelAct) {
        nivelAct = k;
        nivelTxt.textContent = NIVELES[k].nombre;
        texto.textContent = NIVELES[k].texto;
        lienzo.setAttribute('aria-label', `${NIVELES[k].nombre}. ${NIVELES[k].texto}`);
      }
      control.setAttribute('aria-valuetext', `${NIVELES[k].nombre}, vista de ${medida(w)} de ancho`);
      // el transistor se mueve solo; el resto, solo cuando cambias el zoom
      if (visible && (viaje || (!reducido && k === NIVELES.length - 1))) pedir();
    }
    const pedir = () => { if (!pedido) pedido = requestAnimationFrame(paso); };
    function paso(ahora) {
      if (viaje) {
        const f = Math.min(1, (ahora - viaje.t) / viaje.dur);
        const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
        u = viaje.de + (viaje.a - viaje.de) * e;
        control.value = Math.round(u * 1000);
        if (f >= 1) { viaje = null; rotular(); }
      }
      pintar(ahora);
    }
    function rotular() {
      boton.textContent = viaje ? 'Parar' : u > 0.98 ? 'Volver a la torre' : 'Acércate hasta el transistor';
    }
    boton.addEventListener('click', () => {
      if (viaje) { viaje = null; rotular(); return; }
      const a = u > 0.98 ? 0 : 1;
      viaje = { de: u, a, t: performance.now(), dur: reducido ? 1 : (a ? 11000 : 3500) * Math.abs(a - u) + 300 };
      rotular(); pedir();
    });
    control.addEventListener('input', () => { viaje = null; u = control.value / 1000; rotular(); pedir(); });
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) pedir(); }).observe(lienzo);
    new ResizeObserver(() => pedir()).observe(lienzo);
    rotular();
    pedir();
  };
})();
