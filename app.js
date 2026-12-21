let montado = false;
// Orquesta el viaje: el scroll decide qué piezas hay en la torre y adónde mira la cámara.
const cpu = new Juguete.CPU();
window.cpu = cpu;

const capitulos = [...document.querySelectorAll('.capitulo')];
const estado = document.getElementById('placaEstado');

// Bancos de pruebas
capitulos.forEach((c) => c.querySelectorAll('.prueba').forEach((w) => {
  const nombre = w.id.replace('w-', '');
  if (nombre && Bancos[nombre]) Bancos[nombre](w, cpu);
}));

// Cada número de capítulo se parte en bits: al entrar, los unos se encienden de uno en uno
capitulos.forEach((c) => {
  const n = c.querySelector('.num');
  const bits = n.textContent.trim();
  n.dataset.bits = bits;
  const lector = document.createElement('span'); lector.className = 'solo-lector'; lector.textContent = 'Capítulo ' + parseInt(bits, 2) + ' (' + bits + ' en binario)';
  n.replaceChildren(lector, ...[...bits].map((b, k) => { const s = document.createElement('span'); s.textContent = b; s.className = b === '1' ? 'b1' : 'b0'; s.style.setProperty('--k', k); s.setAttribute('aria-hidden', 'true'); return s; }));
});

// Altímetro y escalera final
const alt = document.getElementById('altimetro');
const esc = document.getElementById('escalera');
capitulos.forEach((c) => {
  const a = document.createElement('a');
  a.href = '#' + c.id;
  const n = document.createElement('span');
  n.className = 'mono';
  n.textContent = c.querySelector('.num').dataset.bits;
  a.append(n, ' ' + c.dataset.nivel);
  const li = document.createElement('li');
  li.append(a);
  alt.append(li);
  const li2 = document.createElement('li');
  li2.textContent = c.dataset.nivel;
  esc.append(li2);
});
const enlaces = [...alt.querySelectorAll('li')];

// Qué piezas hay montadas al llegar a cada capítulo
const acumuladas = [];
const todas = new Set();
capitulos.forEach((c) => {
  const nuevas = (c.dataset.piezas || '').split(/\s+/).filter(Boolean);
  nuevas.forEach((p) => todas.add(p));
  acumuladas.push({ todas: new Set(todas), nuevas: new Set(nuevas) });
});
const TOTAL = todas.size;

const NOMBRES = {
  fuente: 'la fuente de alimentación', placabase: 'la placa base', cpu: 'la CPU', disipador: 'el disipador', ram: 'la RAM',
  ssd: 'el SSD', hdd: 'el disco duro', teclado: 'el teclado', raton: 'el ratón', grafica: 'la tarjeta gráfica', monitor: 'el monitor', cristal: 'el panel de cristal',
};

let actual = -2;
function entrar(i) {
  if (i === actual) return;
  const antes = actual;
  actual = i;
  capitulos.forEach((c, k) => c.classList.toggle('actual', k === i));
  enlaces.forEach((l, k) => { l.classList.toggle('actual', k === i); l.classList.toggle('pasado', k < i); });
  document.documentElement.style.setProperty('--progreso', i < 0 ? 0 : (i + 1) / capitulos.length);
  const id = i < 0 ? 'inicio' : capitulos[i].id;
  if (i > 0) try { localStorage.setItem('electron-capitulo', id); } catch (e) { /* sin almacenamiento */ }
  Placa.enfocar(id);
  if (i < 0) {
    Placa.mostrar(new Set(), new Set());
    estado.textContent = 'Chasis vacío: solo la caja y sus ventiladores.';
    return;
  }
  const { todas: hay, nuevas } = acumuladas[i];
  Placa.mostrar(hay, nuevas);
  estado.textContent = nuevas.size
    ? `${hay.size} de ${TOTAL} piezas montadas. ${nuevas.size > 1 ? 'Nuevas' : 'Nueva'}: ${new Intl.ListFormat('es', { type: 'conjunction' }).format([...nuevas].map((p) => NOMBRES[p]))}.`
    : `${hay.size} de ${TOTAL} piezas montadas.`;

  const idAntes = antes >= 0 ? capitulos[antes].id : '';
  if (idAntes === 'c-reloj') Bancos._pararReloj && Bancos._pararReloj();
  if (idAntes === 'c-pantalla') Bancos.guardarDibujo(cpu.mem.slice(24));
  if (idAntes === 'c-cpu') Bancos._salirCPU && Bancos._salirCPU();
  if (id === 'c-cpu') Bancos._entrarCPU();
  if (id === 'c-memoria') Bancos._pintarMemoria();
  if (id === 'c-encender') {
    // Si el lector no terminó de montarla, la terminamos con la animación y se lo decimos
    if (!montado) {
      montado = true;
      // La bitácora de arriba crece al completarse: se compensa el scroll para no devolver al lector a Montaje
      const y0 = capitulos[i].getBoundingClientRect().top;
      const resto = Bancos._montarResto ? Bancos._montarResto() : undefined;
      window.scrollBy({ top: capitulos[i].getBoundingClientRect().top - y0, behavior: 'instant' });
      Placa.montajeCompleto(resto);
      if (resto && resto.length) estado.textContent = 'Terminamos el montaje por ti: 12 de 12 piezas.';
    }
    // El monitor espera sin señal: el corazón lo pintará el programa al encender
    if (!document.body.classList.contains('terminado')) { cpu.mem.fill(0, 24, 32); cpu.avisar(); }
  }
  if (id === 'c-pantalla' && cpu.mem.slice(24).every((v) => v === 0)) { [0x00, 0x66, 0xff, 0xff, 0x7e, 0x3c, 0x18, 0x00].forEach((v, k) => (cpu.mem[24 + k] = v)); cpu.avisar(); }
  if (id !== 'c-encender') { Placa.encender(false); window.Sonido && Sonido.ventilador(false); }
  Placa.montaje(id === 'c-montaje');
  if (id === 'c-montaje') estado.textContent = `${montadasMano} de ${TOTAL} piezas montadas. Las demás esperan junto a la caja.`;
  document.body.classList.toggle('con-sonda', hay.has('ram') && id !== 'c-montaje');
}

// El capítulo actual es el que cruza la línea a 45 % de la altura.
function medir() {
  const linea = window.innerHeight * (window.innerWidth <= 960 ? 0.72 : 0.45);
  let idx = -1;
  capitulos.forEach((c, k) => { if (c.getBoundingClientRect().top < linea) idx = k; });
  entrar(idx);
  const r = idx >= 0 ? capitulos[idx].getBoundingClientRect() : null;
  // El montaje es una sección larga: su progreso va de arriba abajo de toda ella
  const tramo = window.innerHeight * 0.5;
  const prog = r ? Math.max(0, Math.min(1, (linea - r.top) / tramo)) : 0;
  Placa.progreso(prog);
  // El pulso de corriente avanza de forma continua por el altímetro: capítulo actual más lo que llevas de él
  document.documentElement.style.setProperty('--pulso', idx < 0 ? 0 : Math.min(1, (idx + Math.min(1, prog)) / capitulos.length));
}

// «Sigue donde lo dejaste»: si ya habías avanzado en este dispositivo, la portada te ofrece volver ahí
{
  let guardado = null;
  try { guardado = localStorage.getItem('electron-capitulo'); } catch (e) { /* sin almacenamiento */ }
  // Solo vale el id de un capítulo real: lo guardado puede venir manipulado
  const c = capitulos.find((x) => x.id === guardado);
  const seguir = document.getElementById('seguir');
  if (c && !location.hash) {
    const bits = document.createElement('span');
    bits.className = 'mono'; bits.textContent = c.querySelector('.num').dataset.bits;
    seguir.href = '#' + c.id;
    bits.title = 'Capítulo ' + parseInt(bits.textContent, 2) + ', en binario';
    seguir.append(bits, ` Sigue en el capítulo ${parseInt(bits.textContent, 2)}: ${c.querySelector('h2').textContent}`);
    seguir.hidden = false;
  }
}

// En «Móntalo tú» el aviso de la torre cuenta lo que ha montado el lector
let montadasMano = 0;
document.addEventListener('montaje-hecho', () => { montado = true; });
// Un clic en la bandeja antes de que el capítulo sea el actual lo activa (la torre se despieza)
document.addEventListener('montaje-activar', () => entrar(capitulos.findIndex((c) => c.id === 'c-montaje')));
document.addEventListener('montaje-cuenta', (e) => { montadasMano = e.detail; if (document.querySelector('#c-montaje.actual')) estado.textContent = `${montadasMano} de ${TOTAL} piezas montadas.`; });

// Al llegar al pie, la torre y el altímetro se apartan
new IntersectionObserver(([e]) => document.body.classList.toggle('en-cierre', e.isIntersecting), { rootMargin: '0px 0px -35% 0px' }).observe(document.querySelector('.cierre'));

// Botón de sonido: apagado por defecto, se recuerda la elección; se coloca a la izquierda de «Explorar en grande»
const sonidoBtn = document.getElementById('sonidoBtn'), explorarBtn = document.getElementById('explorarBtn');
const pintarSonido = () => { sonidoBtn.setAttribute('aria-pressed', String(Sonido.activo)); sonidoBtn.title = Sonido.activo ? 'Sonido activado (pulsa para silenciar)' : 'Sonido apagado (pulsa para oír la máquina)'; };
sonidoBtn.addEventListener('click', () => { Sonido.alternar(); pintarSonido(); });
const colocarSonido = () => { const cs = getComputedStyle(explorarBtn); sonidoBtn.style.right = (parseFloat(cs.right) + explorarBtn.offsetWidth + 8) + 'px'; sonidoBtn.style.top = cs.top; };
new ResizeObserver(colocarSonido).observe(explorarBtn); colocarSonido(); pintarSonido();

await Placa.construir(document.getElementById('escena'));
Placa.ponerSonda(document.getElementById('sonda'));
cpu.alCambiar(Placa.render);

let pendiente = false;
window.addEventListener('scroll', () => {
  if (pendiente) return;
  pendiente = true;
  requestAnimationFrame(() => { pendiente = false; medir(); });
}, { passive: true });
window.addEventListener('resize', medir);
medir();
Placa.render(cpu);

// Portada: el primer bit
const sw = document.getElementById('interruptor');
const txt = document.getElementById('primerBitTexto');
sw.addEventListener('click', () => {
  const on = sw.getAttribute('aria-pressed') !== 'true';
  sw.setAttribute('aria-pressed', on);
  document.body.classList.toggle('bit-encendido', on);
  Placa.primerBit(on);
  txt.textContent = on
    ? 'Esto es un 1. Un ordenador entero es este gesto, repetido miles de millones de veces por segundo.'
    : 'Y esto es un 0. Ya conoces todo su vocabulario.';
});

// Modo Explorar
if (matchMedia('(pointer: coarse)').matches) document.getElementById('explorarAyuda').textContent = 'Arrastra para girar · pellizca para acercar · toca una pieza';
let abridorExplorar = null;
function abrirExplorar(e) {
  abridorExplorar = (e && e.currentTarget) || document.activeElement;
  document.body.classList.add('explorando');
  if (cpu.mem.slice(24).every((v) => v === 0)) { [0x00, 0x66, 0xff, 0xff, 0x7e, 0x3c, 0x18, 0x00].forEach((v, k) => (cpu.mem[24 + k] = v)); cpu.avisar(); }
  Placa.explorar(true);
  document.getElementById('explorarSalir').focus();
}
function cerrarExplorar() {
  document.body.classList.remove('explorando');
  Placa.salirExplorar();
  actual = -2;
  medir();
  (abridorExplorar && document.contains(abridorExplorar) ? abridorExplorar : document.getElementById('explorarFinal')).focus({ preventScroll: true });
}
document.getElementById('explorarBtn').addEventListener('click', abrirExplorar);
document.getElementById('explorarFinal').addEventListener('click', abrirExplorar);
document.getElementById('explorarSalir').addEventListener('click', cerrarExplorar);
document.getElementById('fichaCerrar').addEventListener('click', () => Placa.abrirPieza(null));
document.querySelector('.ficha-viaje').addEventListener('click', (e) => {
  e.preventDefault();
  const destino = e.currentTarget.getAttribute('href');
  cerrarExplorar();
  document.querySelector(destino).scrollIntoView({ behavior: 'smooth' });
});
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !document.body.classList.contains('explorando')) return;
  // Escape cierra primero la pieza abierta; si no hay ninguna, sale de Explorar
  if (Placa.piezaAbierta()) Placa.abrirPieza(null); else cerrarExplorar();
});

// Lista de piezas en Explorar: misma acción que pulsar en 3D, válida con teclado y en táctil
document.querySelectorAll('.lista-piezas button').forEach((b) => {
  b.addEventListener('click', () => Placa.alternarPieza(b.dataset.pieza));
});
document.addEventListener('pieza-abierta', (e) => {
  document.querySelectorAll('.lista-piezas button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pieza === e.detail));
});

// Portada: cada letra del título es un bit que se enciende en cadena al pulsar el interruptor
(() => {
  const h = document.querySelector('.titulo');
  if (!h) return;
  h.setAttribute('aria-label', [...h.childNodes].map((n) => n.nodeName === 'BR' ? ' ' : n.textContent).join('').replace(/\s+/g, ' ').trim());
  // Se construye con nodos y CSSOM (no con atributos style): la CSP de la página bloquea los estilos en línea
  let i = 0;
  const nodos = [];
  h.childNodes.forEach((n) => {
    if (n.nodeName === 'BR') { nodos.push(document.createElement('br')); return; }
    for (const c of n.textContent) {
      if (c === ' ') { nodos.push(' '); continue; }
      const sp = document.createElement('span');
      sp.setAttribute('aria-hidden', 'true'); sp.textContent = c; sp.style.setProperty('--i', i++);
      nodos.push(sp);
    }
  });
  h.replaceChildren(...nodos);
})();
