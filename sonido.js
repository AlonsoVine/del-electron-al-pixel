// Sonido de máquina: todo sintetizado con Web Audio (sin archivos), apagado por defecto.
// Relé al pulsar, tic del reloj, pitido de arranque y zumbido de ventilador al encender.
(function () {
  const CLAVE = 'electron-sonido';
  let ctx = null, maestro = null, ventilador = null;
  let activo = localStorage.getItem(CLAVE) === '1';

  function audio() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      maestro = ctx.createGain(); maestro.gain.value = 0.5; maestro.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // Ruido blanco corto, la base del clic de un relé
  function ruido(dur) {
    const c = audio(), b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const s = c.createBufferSource(); s.buffer = b; return s;
  }
  function envolvente(g, t, pico, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pico, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  const S = {
    get activo() { return activo; },
    alternar(si = !activo) {
      activo = si; localStorage.setItem(CLAVE, si ? '1' : '0');
      if (si) { audio(); S.rele(); } else S.ventilador(false);
      document.dispatchEvent(new CustomEvent('sonido', { detail: si }));
    },
    // Clic de relé: chasquido filtrado y un golpe grave de la armadura al cerrar
    rele(fuerte = 1) {
      if (!activo) return;
      const c = audio(), t = c.currentTime;
      const n = ruido(0.03), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 1.2;
      envolvente(g, t, 0.5 * fuerte, 0.03);
      n.connect(f).connect(g).connect(maestro); n.start(t);
      const o = c.createOscillator(), g2 = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.05);
      envolvente(g2, t, 0.25 * fuerte, 0.06);
      o.connect(g2).connect(maestro); o.start(t); o.stop(t + 0.07);
    },
    // Tic del reloj: la subida suena más aguda que la bajada
    tic(alto = true) {
      if (!activo) return;
      const c = audio(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'square'; o.frequency.value = alto ? 1760 : 880;
      envolvente(g, t, alto ? 0.06 : 0.025, 0.025);
      o.connect(g).connect(maestro); o.start(t); o.stop(t + 0.03);
    },
    // Pieza que no encaja: un zumbido grave y corto, como un «no» de la máquina
    error() {
      if (!activo) return;
      const c = audio(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.linearRampToValueAtTime(110, t + 0.16);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(maestro); o.start(t); o.stop(t + 0.2);
    },
    // El pitido corto con el que una placa dice «todo bien» al arrancar (POST)
    pitido() {
      if (!activo) return;
      const c = audio(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'square'; o.frequency.value = 1000;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.01);
      g.gain.setValueAtTime(0.05, t + 0.16); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(maestro); o.start(t); o.stop(t + 0.22);
    },
    // Ventilador: ruido rosado filtrado que sube de vueltas al encender y baja al apagar
    ventilador(si) {
      if (!ctx) { if (!si || !activo) return; audio(); }
      const t = ctx.currentTime;
      if (si && activo && !ventilador) {
        const n = ruido(2); n.loop = true;
        const f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'lowpass'; f.frequency.setValueAtTime(200, t); f.frequency.linearRampToValueAtTime(900, t + 2.5);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 2.5);
        n.connect(f).connect(g).connect(maestro); n.start(t);
        ventilador = { n, f, g };
      } else if (!si && ventilador) {
        const v = ventilador; ventilador = null;
        v.f.frequency.linearRampToValueAtTime(150, t + 1.5);
        v.g.gain.setTargetAtTime(0.0001, t, 0.4);
        v.n.stop(t + 2);
      }
    },
  };

  // Cualquier botón de los bancos de pruebas y el interruptor de la portada suenan a relé
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.prueba button, .interruptor, .lista-piezas button');
    if (b && !b.disabled && !b.closest('.bandeja')) S.rele(b.classList.contains('interruptor') ? 1.2 : 0.7);
  });

  // Cada pieza que encaja en la torre suena como un componente que entra en su ranura
  document.addEventListener('pieza-encaja', () => S.rele(0.9));

  window.Sonido = S;
})();
