// Los bancos de pruebas de cada capítulo.
(function () {
  const { bin, OPS, QUE_HACE, ensamblar, desensamblar, VIDEO } = window.Juguete;

  function h(tag, attrs = {}, ...hijos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'html') n.innerHTML = v;
      else n.setAttribute(k, v);
    }
    hijos.flat().forEach((c) => c != null && n.append(c.nodeType ? c : document.createTextNode(c)));
    return n;
  }

  // Fila de bits pulsables. Bit más significativo a la izquierda.
  function bits(n, valor, alCambiar, etiqueta) {
    const caja = h('div', { class: 'bits', role: 'group', 'aria-label': etiqueta || `${n} bits` });
    const botones = [];
    for (let i = n - 1; i >= 0; i--) {
      const b = h('button', { class: 'bit', type: 'button', 'aria-label': `${etiqueta ? etiqueta + ', ' : ''}bit de valor ${2 ** i}` });
      b.addEventListener('click', () => {
        valor ^= 1 << i;
        pintar();
        alCambiar(valor);
      });
      botones.push([b, i]);
      caja.append(b);
    }
    function pintar() {
      botones.forEach(([b, i]) => {
        const on = !!(valor & (1 << i));
        b.textContent = on ? '1' : '0';
        b.classList.toggle('uno', on);
        b.setAttribute('aria-pressed', on);
        b.setAttribute('aria-label', `${etiqueta ? etiqueta + ', ' : ''}bit de valor ${2 ** i}: ${on ? 1 : 0}`); // el nombre incluye el número que se ve
      });
    }
    pintar();
    return { caja, get valor() { return valor; }, set valor(v) { valor = v; pintar(); } };
  }

  const lampara = (on, texto) => h('span', { class: 'lampara' + (on ? ' on' : '') }, texto ?? (on ? '1' : '0'));

  const W = {};

  // 0001 · Tensión
  W.tension = (raiz) => {
    const salida = h('p', { class: 'lectura', 'aria-live': 'polite' });
    const barra = h('div', { class: 'medidor' },
      h('div', { class: 'zona cero' }, h('span', {}, '0')),
      h('div', { class: 'zona prohibida' }, h('span', {}, '?')),
      h('div', { class: 'zona uno' }, h('span', {}, '1')),
      h('div', { class: 'aguja' }));
    const rango = h('input', { type: 'range', min: 0, max: 5, step: 0.1, value: 0.3, 'aria-label': 'Tensión en voltios' });
    const pintar = () => {
      const v = +rango.value;
      barra.querySelector('.aguja').style.left = (v / 5) * 100 + '%';
      let t, cls;
      if (v <= 0.8) { t = `${v.toFixed(1)} V: el circuito lee un 0.`; cls = 'cero'; }
      else if (v < 2) { t = `${v.toFixed(1)} V: zona prohibida. Ni 0 ni 1; un buen circuito nunca se queda aquí.`; cls = 'prohibida'; }
      else { t = `${v.toFixed(1)} V: el circuito lee un 1.`; cls = 'uno'; }
      salida.textContent = t;
      salida.dataset.estado = cls;
      Placa.tension && Placa.tension(v);
    };
    rango.addEventListener('input', pintar);
    raiz.append(h('label', { class: 'rotulo' }, 'Tensión en el cable'), rango, barra, salida);
    pintar();
  };

  // 0010 · Transistor
  W.transistor = (raiz) => {
    let on = false;
    const svg = `
      <svg viewBox="0 0 260 170" class="esquema" aria-hidden="true">
        <line x1="150" y1="10" x2="150" y2="56" class="cable fuente-c"/>
        <line x1="150" y1="114" x2="150" y2="160" class="cable salida-c"/>
        <line x1="150" y1="56" x2="170" y2="56" class="cable"/>
        <line x1="150" y1="114" x2="170" y2="114" class="cable"/>
        <line x1="170" y1="50" x2="170" y2="120" class="canal"/>
        <line x1="158" y1="60" x2="158" y2="110" class="cable puerta-c"/>
        <line x1="40" y1="85" x2="158" y2="85" class="cable puerta-c"/>
        <circle cx="210" cy="160" r="12" class="led"/>
        <line x1="150" y1="160" x2="198" y2="160" class="cable salida-c"/>
        <text x="40" y="76">puerta</text>
        <text x="160" y="22">+V</text>
        <text x="190" y="140">luz</text>
      </svg>`;
    const caja = h('div', { class: 'transistor', html: svg });
    const boton = h('button', { class: 'accion', type: 'button' });
    const texto = h('p', { class: 'lectura', 'aria-live': 'polite' });
    const pintar = () => {
      caja.classList.toggle('conduce', on);
      boton.textContent = on ? 'Quitar tensión de la puerta' : 'Dar tensión a la puerta';
      texto.textContent = on ? 'La puerta tiene un 1: el canal conduce y la luz se enciende.' : 'La puerta tiene un 0: el canal está cortado y no pasa corriente.';
    };
    boton.addEventListener('click', () => { on = !on; pintar(); });
    raiz.append(caja, boton, texto);
    pintar();
  };

  // 0011 · Puertas
  W.puertas = (raiz) => {
    const PUERTAS = {
      NOT: { f: (a) => +!a, una: true, tr: 2, txt: 'Invierte: lo que entra, sale al revés.' },
      NAND: { f: (a, b) => +!(a && b), tr: 4, txt: 'Da 0 solo si las dos entradas son 1. Con ella se construye todo.' },
      AND: { f: (a, b) => +(a && b), tr: 6, txt: 'Da 1 solo si las dos entradas son 1. Es una NAND seguida de una NOT.' },
      OR: { f: (a, b) => +(a || b), tr: 6, txt: 'Da 1 si cualquiera de las dos es 1.' },
      XOR: { f: (a, b) => +(a !== b), tr: 12, txt: 'Da 1 si las entradas son distintas. Será la clave para sumar.' },
    };
    let actual = 'NAND', a = 0, b = 0;
    const selector = h('div', { class: 'selector', role: 'group', 'aria-label': 'Elige puerta' });
    Object.keys(PUERTAS).forEach((k) => selector.append(h('button', { type: 'button', 'data-k': k, onclick: () => { actual = k; pintar(); } }, k)));
    const bA = h('button', { class: 'bit', type: 'button', 'aria-label': 'Entrada A', onclick: () => { a ^= 1; pintar(); } });
    const bB = h('button', { class: 'bit', type: 'button', 'aria-label': 'Entrada B', onclick: () => { b ^= 1; pintar(); } });
    const sal = h('span');
    const tabla = h('table', { class: 'verdad' });
    const nota = h('p', { class: 'lectura', 'aria-live': 'polite' });
    raiz.append(selector, h('div', { class: 'circuito' },
      h('div', { class: 'entradas' }, h('label', {}, 'A ', bA), h('label', { class: 'entB' }, 'B ', bB)),
      h('div', { class: 'cuerpo-puerta' }), h('div', { class: 'salida' }, 'Salida ', sal)), tabla, nota);
    function pintar() {
      const P = PUERTAS[actual];
      selector.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.k === actual));
      [[bA, a], [bB, b]].forEach(([x, v]) => { x.textContent = v; x.classList.toggle('uno', !!v); x.setAttribute('aria-pressed', !!v); x.setAttribute('aria-label', `${x === bA ? 'Entrada A' : 'Entrada B'}: ${v}`); });
      raiz.querySelector('.entB').style.visibility = P.una ? 'hidden' : 'visible';
      raiz.querySelector('.cuerpo-puerta').textContent = actual;
      const s = P.una ? P.f(a) : P.f(a, b);
      raiz.querySelector('.salida').lastChild.replaceWith(lampara(s));
      const filas = P.una ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]];
      tabla.innerHTML = `<tr><th>A</th>${P.una ? '' : '<th>B</th>'}<th>Salida</th></tr>` +
        filas.map((r) => `<tr class="${(r[0] === a && (P.una || r[1] === b)) ? 'aqui' : ''}">${r.map((x) => `<td>${x}</td>`).join('')}<td>${P.f(...r)}</td></tr>`).join('');
      nota.textContent = `Salida: ${s}. ${P.txt} En su versión más habitual lleva ${P.tr} transistores.`;
    }
    pintar();
  };

  // 0100 · Sumador de 4 bits
  W.sumador = (raiz) => {
    let x = 5, y = 3;
    const res = h('div', { class: 'resultado' });
    const cadena = h('div', { class: 'cadena', 'aria-hidden': 'true' });
    const bx = bits(4, x, (v) => { x = v; pintar(); }, 'Primer número');
    const by = bits(4, y, (v) => { y = v; pintar(); }, 'Segundo número');
    raiz.append(
      h('div', { class: 'operacion' },
        h('div', { class: 'fila' }, bx.caja, h('span', { class: 'dec' })),
        h('div', { class: 'fila' }, h('span', { class: 'op' }, '+'), by.caja, h('span', { class: 'dec' })),
        cadena,
        h('div', { class: 'fila total', 'aria-live': 'polite', 'aria-atomic': 'true' }, res, h('span', { class: 'dec' }))));
    function pintar() {
      const decs = raiz.querySelectorAll('.dec');
      decs[0].textContent = x; decs[1].textContent = y; decs[2].textContent = x + y;
      let c = 0;
      const llevadas = [];
      let suma = 0;
      for (let i = 0; i < 4; i++) {
        const a = (x >> i) & 1, b = (y >> i) & 1;
        const s = a ^ b ^ c;
        c = (a & b) | (c & (a ^ b));
        llevadas[i] = c;
        suma |= s << i;
      }
      res.innerHTML = '';
      res.append(lampara(c, c ? '1' : '0'));
      res.firstChild.classList.add('llevada');
      res.firstChild.title = 'Llevada final: el quinto bit';
      for (let i = 3; i >= 0; i--) res.append(lampara((suma >> i) & 1));
      cadena.innerHTML = '';
      for (let i = 3; i >= 0; i--) cadena.append(h('span', { class: 'me-llevo' + (llevadas[i] ? ' on' : '') }, llevadas[i] ? '↙ 1' : ''));
    }
    pintar();
  };

  // 0101 · ALU
  W.alu = (raiz) => {
    let x = 9, y = 9, op = 'resta';
    const OPS_ALU = {
      suma: (a, b) => a + b,
      resta: (a, b) => a + ((~b) & 15) + 1,
      AND: (a, b) => a & b,
      OR: (a, b) => a | b,
    };
    const bx = bits(4, x, (v) => { x = v; pintar(); }, 'Entrada A');
    const by = bits(4, y, (v) => { y = v; pintar(); }, 'Entrada B');
    const sel = h('div', { class: 'selector', role: 'group', 'aria-label': 'Operación' });
    Object.keys(OPS_ALU).forEach((k) => sel.append(h('button', { type: 'button', 'data-k': k, onclick: () => { op = k; pintar(); } }, k)));
    const sal = h('div', { class: 'resultado' });
    const banderas = h('div', { class: 'banderas' });
    const nota = h('p', { class: 'lectura', 'aria-live': 'polite' });
    raiz.append(h('div', { class: 'fila' }, h('span', { class: 'op' }, 'A'), bx.caja, h('span', { class: 'dec' })),
      h('div', { class: 'fila' }, h('span', { class: 'op' }, 'B'), by.caja, h('span', { class: 'dec' })),
      h('label', { class: 'rotulo' }, 'Operación'), sel,
      h('div', { class: 'fila total' }, h('span', { class: 'op' }, '='), sal, h('span', { class: 'dec' })), banderas, nota);
    function pintar() {
      sel.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === op));
      const r = OPS_ALU[op](x, y);
      const v = r & 15;
      const lleva = r > 15;
      const decs = raiz.querySelectorAll('.dec');
      decs[0].textContent = x; decs[1].textContent = y;
      decs[2].textContent = op === 'resta' ? (x - y) + (x < y ? ' (en 4 bits sale ' + v.toString(2).padStart(4, '0') + ', que sin signo se lee ' + v + ')' : '') : v;
      sal.innerHTML = '';
      for (let i = 3; i >= 0; i--) sal.append(lampara((v >> i) & 1));
      banderas.innerHTML = '';
      banderas.append(h('span', { class: 'bandera' + (v === 0 ? ' on' : '') }, 'cero'), h('span', { class: 'bandera' + (lleva ? ' on' : '') }, 'llevada'));
      nota.textContent = op === 'resta'
        ? `Complemento a dos: la ALU invierte B (${bin(y, 4)} pasa a ${bin((~y) & 15, 4)}), le suma 1 y usa el mismo sumador.`
        : op === 'suma' ? 'El sumador del capítulo anterior, tal cual.' : `Aplica ${op} bit a bit, columna por columna.`;
    }
    pintar();
  };

  // 0110 · Biestable
  W.biestable = (raiz) => {
    let d = 1, q = 0, guardando = false;
    const bD = h('button', { class: 'bit', type: 'button', 'aria-label': 'Dato', onclick: () => { d ^= 1; if (guardando) q = d; pintar(); } });
    const bG = h('button', { class: 'accion', type: 'button' }, 'Guardar (mantén para seguir copiando)');
    const qS = h('span');
    const nota = h('p', { class: 'lectura', 'aria-live': 'polite' });
    const on = () => { guardando = true; q = d; pintar(); };
    const off = () => { guardando = false; pintar(); };
    bG.addEventListener('pointerdown', on);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((e) => bG.addEventListener(e, off));
    bG.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); on(); } });
    bG.addEventListener('keyup', off);
    raiz.append(h('div', { class: 'circuito' },
      h('div', { class: 'entradas' }, h('label', {}, 'Dato ', bD)),
      h('div', { class: 'cuerpo-puerta lazo', html: '<svg viewBox="0 0 80 60" aria-hidden="true"><path d="M10 15 h40 a10 10 0 0 1 0 30 h-40" /><path d="M70 30 h8"/></svg>' }),
      h('div', { class: 'salida' }, 'Recuerda ', qS)), bG, nota);
    function pintar() {
      bD.textContent = d; bD.classList.toggle('uno', !!d); bD.setAttribute('aria-label', `Dato ${d}`); // la etiqueta incluye el valor visible
      raiz.querySelector('.salida').lastChild.replaceWith(lampara(q));
      raiz.querySelector('.lazo').classList.toggle('activo', guardando);
      nota.textContent = guardando
        ? 'Guardando: lo que recuerda copia el dato al instante.'
        : (d === q ? 'Cambia el dato: lo que recuerda no se mueve hasta que vuelvas a guardar.' : `El dato es ${d}, pero recuerda ${q}. Esto es memoria.`);
    }
    pintar();
  };

  // 0111 · Reloj
  W.reloj = (raiz) => {
    // El osciloscopio arranca con la señal plana a 0 V, como uno de verdad antes de conectar el reloj
    let n = 0, alto = false, timer = null, rastro = Array(24).fill(false), tics = 0;
    const onda = h('div', { class: 'osciloscopio', 'aria-hidden': 'true' });
    const reg = bits(4, 0, (v) => { n = v; pintar(); }, 'Registro contador');
    const boton = h('button', { class: 'accion', type: 'button' });
    const nota = h('p', { class: 'lectura', 'aria-live': 'polite' });
    raiz.append(onda, h('div', { class: 'fila' }, h('span', { class: 'op' }, 'Registro'), reg.caja, h('span', { class: 'dec' })), boton, nota);
    function tic() {
      alto = !alto; tics++;
      rastro.push(alto);
      if (rastro.length > 24) rastro.shift();
      if (alto) { n = (n + 1) & 15; reg.valor = n; }
      window.Sonido && Sonido.tic(alto);
      pintar();
    }
    function pintar() {
      onda.innerHTML = rastro.map((a, i) => `<i class="${a ? 'alto' : ''}${a && !rastro[i - 1] ? ' subida' : ''}"></i>`).join('');
      raiz.querySelector('.dec').textContent = n;
      boton.textContent = timer ? 'Parar el reloj' : 'Poner el reloj en marcha';
      nota.textContent = n === 0 && tics > 2 ? 'Al pasar de 15 vuelve a 0: con 4 bits no cabe el 16.' : 'Cada subida (en oro) es un tic: el registro guarda su valor más uno.';
    }
    boton.addEventListener('click', () => {
      if (timer) { clearInterval(timer); timer = null; Placa.latir(false); }
      else { timer = setInterval(tic, 420); Placa.latir(true); }
      pintar();
    });
    W._pararReloj = () => { if (timer) { clearInterval(timer); timer = null; Placa.latir(false); pintar(); } };
    pintar();
  };

  // 1000 · Memoria
  W.memoria = (raiz, cpu) => {
    let dir = 7, dato = 42;
    const nota = h('p', { class: 'lectura', 'aria-live': 'polite' });
    const bDir = bits(5, dir, (v) => { dir = v; nota.textContent = ''; pintar(); }, 'Dirección');
    const bDato = bits(8, dato, (v) => { dato = v; }, 'Dato a escribir');
    const leido = h('span', { class: 'mono' });
    raiz.append(
      h('div', { class: 'fila' }, h('span', { class: 'op' }, 'Dirección'), bDir.caja, h('span', { class: 'dec' })),
      h('div', { class: 'fila' }, h('span', { class: 'op' }, 'Contiene'), leido),
      h('div', { class: 'fila' }, h('span', { class: 'op' }, 'Dato'), bDato.caja),
      h('button', { class: 'accion', type: 'button', onclick: () => { cpu.escribir(dir, dato); nota.textContent = `Escrito ${bin(dato)} en la casilla ${dir}.${dir >= VIDEO ? ' Es memoria de vídeo: cuando montes la pantalla se verá.' : ''}`; pintar(); } }, 'Escribir en esa casilla'),
      nota);
    function pintar() {
      raiz.querySelector('.dec').textContent = dir;
      leido.textContent = `${bin(cpu.mem[dir])}  (${cpu.mem[dir]})`;
      cpu.ultimo = { tipo: 'lee', casilla: dir };
      cpu.avisar();
    }
    W._pintarMemoria = pintar;
    nota.textContent = 'Elige una dirección: en la placa se ilumina su casilla.';
    raiz.__pintar = pintar;
  };

  // 1001 · Instrucciones
  W.instrucciones = (raiz) => {
    let byte = ensamblar('LDI 5');
    const b = bits(8, byte, (v) => { byte = v; pintar(); }, 'Byte de instrucción');
    const dec = h('p', { class: 'traduccion' });
    const tabla = h('table', { class: 'verdad ordenes' });
    tabla.innerHTML = '<tr><th>Bits</th><th>Orden</th><th>Qué hace</th></tr>' +
      OPS.map((o, i) => `<tr data-op="${i}"><td class="mono">${bin(i, 3)}</td><td class="mono">${o}</td><td>${QUE_HACE[o]('n')}</td></tr>`).join('');
    raiz.append(h('div', { class: 'byte-partido' }, b.caja), dec, tabla);
    function pintar() {
      const op = byte >> 5, n = byte & 31;
      dec.innerHTML = `<span class="mono">${bin(op, 3)}</span> · <span class="mono">${bin(n, 5)}</span> = <b class="mono">${desensamblar(byte)}</b>: ${QUE_HACE[OPS[op]](n)}.`;
      tabla.querySelectorAll('tr[data-op]').forEach((tr) => tr.classList.toggle('aqui', +tr.dataset.op === op));
    }
    pintar();
  };

  // Mandos comunes para ejecutar programas en la placa.
  function mandos(cpu, { alCargar, velocidad = 650, textoCargar }) {
    let timer = null;
    const msg = h('p', { class: 'traza', 'aria-live': 'polite' });
    const bPaso = h('button', { class: 'accion', type: 'button' }, 'Siguiente fase');
    const bRun = h('button', { class: 'accion', type: 'button' }, 'Ejecutar solo');
    const bReset = h('button', { class: 'accion sec', type: 'button' }, textoCargar || 'Volver a cargar');
    const parar = () => { if (timer) { clearInterval(timer); timer = null; Placa.latir(false); } bRun.textContent = 'Ejecutar solo'; };
    bPaso.addEventListener('click', () => { parar(); cpu.paso(); });
    bRun.addEventListener('click', () => {
      if (timer) return parar();
      if (cpu.parada) alCargar();
      Placa.latir(true);
      bRun.textContent = 'Pausar';
      timer = setInterval(() => { if (!cpu.paso()) parar(); }, velocidad);
    });
    bReset.addEventListener('click', () => { parar(); alCargar(); });
    const caja = h('div', { class: 'mandos' }, bPaso, bRun, bReset);
    return { caja, msg, parar };
  }

  // 1010 · CPU
  W.cpu = (raiz, cpu) => {
    const PROG = ['LDI 2', 'ADD 6', 'STA 7', 'HLT'];
    const cargar = () => cpu.cargar(PROG, { 6: 3 });
    const listado = h('ol', { class: 'listado', start: 0 });
    PROG.forEach((l, i) => listado.append(h('li', { 'data-i': i }, h('span', { class: 'mono' }, bin(ensamblar(l))), h('span', { class: 'mono asm' }, l), h('span', {}, QUE_HACE[l.split(' ')[0]](+l.split(' ')[1] || 0)))));
    listado.append(h('li', { 'data-i': 6, class: 'dato' }, h('span', { class: 'mono' }, bin(3)), h('span', { class: 'mono asm' }, 'casilla 6'), h('span', {}, 'el dato 3')));
    const m = mandos(cpu, { alCargar: cargar });
    raiz.append(listado, m.msg, m.caja);
    cpu.alCambiar((c) => {
      if (!raiz.closest('.capitulo').classList.contains('actual')) return;
      m.msg.textContent = c.mensaje + (c.parada && c.mem[7] === 5 ? ' En la casilla 7 hay un 5.' : '');
      listado.querySelectorAll('li').forEach((li) => li.classList.toggle('aqui', c.fase !== 'buscar' && +li.dataset.i === ((c.PC + 31) & 31) && !c.parada));
    });
    W._entrarCPU = () => { cargar(); m.msg.textContent = 'Programa cargado en las casillas 0 a 3, y el dato 3 en la casilla 6. Pulsa Siguiente fase.'; };
    W._salirCPU = m.parar;
  };

  // 1011 · Compilador
  // Dibujos de 8×8 que el compilador sabe traducir; «tu dibujo» se añade al pasar por Pantalla
  const DIBUJOS = {
    corazon: { nombre: 'Corazón', frase: 'ese corazón', filas: [0x00, 0x66, 0xff, 0xff, 0x7e, 0x3c, 0x18, 0x00] },
    cara: { nombre: 'Cara', frase: 'esa cara', filas: [0x3c, 0x42, 0xa5, 0x81, 0xa5, 0x99, 0x42, 0x3c] },
    rayo: { nombre: 'Rayo', frase: 'ese rayo', filas: [0x0c, 0x18, 0x30, 0x7e, 0x0c, 0x18, 0x30, 0x20] },
    marciano: { nombre: 'Marciano', frase: 'ese marciano', filas: [0x18, 0x3c, 0x7e, 0xdb, 0xff, 0x24, 0x5a, 0xa5] },
  };
  const LIBRES = VIDEO; // casillas 0 a 23: programa y datos tienen que caber ahí
  let eleccion = 'corazon';
  W.dibujos = DIBUJOS;
  W.eleccion = () => eleccion;
  W.elegir = (k) => { if (!DIBUJOS[k] || k === eleccion) return; eleccion = k; document.dispatchEvent(new CustomEvent('programa-cambia', { detail: k })); };
  // Al salir de Pantalla se guarda lo que pintaste; si es tuyo (no el corazón de partida), pasa a ser el programa elegido
  W.guardarDibujo = (filas) => {
    const f = [...filas];
    if (f.every((v) => v === 0) || f.every((v, i) => v === DIBUJOS.corazon.filas[i])) return;
    const cabe = compilar(f).cabe;
    DIBUJOS.tu = { nombre: cabe ? 'Tu dibujo' : 'Tu dibujo (no cabe)', frase: 'tu dibujo', filas: f };
    if (cabe) eleccion = 'tu';
    document.dispatchEvent(new CustomEvent('programa-cambia', { detail: 'tu' }));
  };

  // El compilador de verdad: traduce «pantalla[fila] = dibujo[fila]» a instrucciones y las optimiza como uno real
  function compilar(filas) {
    const lineas = [];
    const datos = new Map(); // valor → casilla (se asigna al final, tras el programa)
    let A = null;
    filas.forEach((v, f) => {
      if (!v) return; // la pantalla empieza a 0: una fila vacía no necesita código
      const asm = [];
      let nota = null;
      if (v === A) nota = 'El dato ya está en el acumulador: el compilador se ahorra una lectura.';
      else if (v <= 31) { asm.push({ op: 'LDI', n: v }); nota = `${v} cabe en 5 bits: va dentro de la propia orden, sin casilla de datos.`; A = v; }
      else { if (datos.has(v)) nota = 'Fila repetida: reutiliza la misma casilla de datos.'; else datos.set(v, null); asm.push({ op: 'LDA', dato: v }); A = v; }
      asm.push({ op: 'STA', n: VIDEO + f });
      lineas.push({ alto: `pantalla[${f}] = ${bin(v)}`, asm, nota });
    });
    lineas.push({ alto: 'fin', asm: [{ op: 'HLT' }] });
    const instrucciones = lineas.reduce((n, l) => n + l.asm.length, 0);
    let c = instrucciones;
    for (const v of datos.keys()) datos.set(v, c++);
    const texto = (a) => (a.op === 'HLT' ? 'HLT' : a.op === 'LDA' ? `LDA ${datos.get(a.dato)}` : `${a.op} ${a.n}`);
    lineas.forEach((l) => (l.asm = l.asm.map(texto)));
    return {
      lineas, instrucciones, nDatos: datos.size, total: c, cabe: c <= LIBRES,
      programa: lineas.flatMap((l) => l.asm),
      datos: Object.fromEntries([...datos].map(([v, casilla]) => [casilla, v])),
    };
  }
  W.compilar = compilar;
  W.cargarElegido = (cpu) => { const r = compilar(DIBUJOS[eleccion].filas); if (r.cabe) cpu.cargar(r.programa, r.datos); return r; };

  // Selector de dibujo con su miniatura; varios selectores (Compilador y Encender) se mantienen sincronizados
  function selectorDibujo() {
    const caja = h('div', { class: 'elige-dibujo' });
    const grupo = h('div', { class: 'selector', role: 'group', 'aria-label': 'Qué dibuja el programa' });
    const mini = h('div', { class: 'mini-dibujo', 'aria-hidden': 'true' });
    for (let k = 0; k < 64; k++) mini.append(h('i'));
    function pintar() {
      grupo.replaceChildren(...Object.entries(DIBUJOS).map(([k, d]) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': String(k === eleccion), onclick: () => W.elegir(k) }, d.nombre)));
      const filas = DIBUJOS[eleccion].filas;
      [...mini.children].forEach((px, k) => px.classList.toggle('on', !!(filas[k >> 3] & (128 >> (k & 7)))));
    }
    document.addEventListener('programa-cambia', pintar);
    pintar();
    caja.append(grupo, mini);
    return caja;
  }

  W.compilador = (raiz, cpu) => {
    const tabla = h('div', { class: 'traductor' });
    const bComp = h('button', { class: 'accion', type: 'button' }, 'Compilar');
    const bCarga = h('button', { class: 'accion', type: 'button', disabled: '' }, 'Cargar en la memoria');
    const nota = h('p', { class: 'lectura', 'aria-live': 'polite' });
    let filas = [], r = null;
    const tira = h('div', { class: 'tira-mem', role: 'img' });
    function traducir() {
      const d = DIBUJOS[eleccion];
      r = compilar(d.filas);
      tabla.classList.remove('compilando');
      tabla.replaceChildren(h('div', { class: 'cab' }, 'Tu lenguaje'), h('div', { class: 'cab' }, 'Ensamblador'), h('div', { class: 'cab' }, 'Bytes'),
        h('div', { class: 'alto mono comentario' }, `dibujo = ${d.nombre.toLowerCase()}`), h('div', { class: 'mono comentario' }, 'datos'), h('div', { class: 'mono comentario' }, r.nDatos ? `casillas ${r.instrucciones} a ${r.total - 1}` : 'ninguno'));
      let casilla = 0;
      filas = r.lineas.map((l) => {
        const f = [h('div', { class: 'alto mono' }, l.alto, l.nota ? h('small', {}, l.nota) : null),
          h('div', { class: 'mono' }, l.asm.map((a) => h('span', {}, a))),
          h('div', { class: 'mono' }, l.asm.map((a) => h('span', { title: `casilla ${casilla++}` }, bin(ensamblar(a)))))];
        tabla.append(...f);
        return f;
      });
      bCarga.setAttribute('disabled', '');
      nota.textContent = 'Pulsa Compilar para traducirlo y ver cuánta memoria ocupa.';
      // La memoria entera, casilla a casilla: programa, datos, libre y vídeo; lo que no cabe pisa el vídeo en rojo
      tira.replaceChildren(...Array.from({ length: 32 }, (_, i) => {
        const c = i < r.instrucciones ? 'prog' : i < r.total ? (i >= VIDEO ? 'pisa' : 'dato') : i >= VIDEO ? 'video' : 'libre';
        return h('i', { class: c, title: `casilla ${i}` });
      }));
      tira.setAttribute('aria-label', `Memoria: ${r.instrucciones} casillas de programa, ${r.nDatos} de datos${r.cabe ? '' : `; ${r.total - VIDEO} pisarían la memoria de vídeo`}.`);
    }
    bComp.addEventListener('click', () => {
      traducir();
      nota.textContent = 'Compilando: cada línea de tu lenguaje se convierte en instrucciones y bytes…';
      tabla.classList.add('compilando');
      filas.forEach((f, i) => setTimeout(() => f.forEach((c) => c.classList.add('hecho')), 200 * i + 100));
      setTimeout(() => {
        if (r.cabe) { bCarga.removeAttribute('disabled'); nota.textContent = `${r.instrucciones} instrucciones y ${r.nDatos} datos: ${r.total} bytes de los ${LIBRES} que hay antes de la memoria de vídeo.`; }
        else nota.textContent = `No cabe: son ${r.total} bytes y solo hay ${LIBRES} casillas antes de la memoria de vídeo. Simplifica el dibujo (filas repetidas, vacías o con números pequeños ocupan menos).`;
      }, 200 * filas.length + 200);
    });
    bCarga.addEventListener('click', () => {
      cpu.cargar(r.programa, r.datos);
      nota.textContent = 'Cargado. En la sonda de abajo, las casillas lila son el programa. El PC apunta a la 0: la máquina está lista para arrancar.';
    });
    document.addEventListener('programa-cambia', traducir);
    traducir();
    // Botones y resultado arriba: en móvil la tabla es larga y el aviso quedaría fuera de la vista
    raiz.append(selectorDibujo(), h('div', { class: 'mandos' }, bComp, bCarga), nota, h('div', { class: 'memoria-uso' }, tira, h('p', { class: 'leyenda-tira' }, h('span', { class: 'prog' }, 'programa'), h('span', { class: 'dato' }, 'datos'), h('span', { class: 'libre' }, 'libre'), h('span', { class: 'video' }, 'vídeo (24–31)'), h('span', { class: 'pisa' }, 'no cabe'))), tabla);
  };

  // 1101 · Móntalo tú: el lector elige cada pieza; el orden lo marcan las dependencias reales, no una lista fija
  const PIEZAS_M = {
    placabase: 'Placa base', fuente: 'Fuente de alimentación', cpu: 'CPU', disipador: 'Disipador', ram: 'Memoria RAM', ssd: 'SSD',
    hdd: 'Disco duro', grafica: 'Tarjeta gráfica', monitor: 'Monitor', teclado: 'Teclado', raton: 'Ratón', cristal: 'Cristal lateral',
  };
  // Cómo se nombra cada pieza dentro de una frase
  const EN_FRASE = { placabase: 'la placa base', fuente: 'la fuente', cpu: 'la CPU', disipador: 'el disipador', ram: 'la RAM', ssd: 'el SSD', hdd: 'el disco duro', grafica: 'la gráfica', teclado: 'el teclado', raton: 'el ratón' };
  const mayus = (t) => t[0].toUpperCase() + t.slice(1);
  const BANDEJA = ['ram', 'cristal', 'fuente', 'monitor', 'cpu', 'raton', 'hdd', 'placabase', 'grafica', 'teclado', 'disipador', 'ssd'];
  const DENTRO = ['placabase', 'fuente', 'cpu', 'disipador', 'ram', 'ssd', 'hdd', 'grafica'];
  // Devuelve por qué no se puede montar aún (o null si se puede)
  function porQueNo(id, hechas) {
    const falta = (x) => !hechas.has(x);
    if (id === 'disipador' && falta('cpu')) return 'El disipador va encima de la CPU, con pasta térmica en medio: sin CPU no tiene nada que enfriar.';
    if (id === 'monitor' && falta('grafica')) return 'El cable del monitor sale de la tarjeta gráfica: monta antes la gráfica.';
    if (id === 'cristal') {
      const quedan = DENTRO.filter(falta);
      if (quedan.length) return `Si cierras ya la caja, no podrás meter ${new Intl.ListFormat('es', { type: 'conjunction' }).format(quedan.map((x) => EN_FRASE[x]))}. Monta antes lo de dentro.`;
    }
    if (falta('placabase')) {
      if (id === 'cpu') return 'La CPU va en el zócalo de la placa base (su hueco con cientos de contactos): sin placa no hay dónde ponerla.';
      if (id === 'ram' || id === 'ssd' || id === 'grafica') return `${mayus(EN_FRASE[id])} va en una ranura de la placa base: sin placa no hay dónde pincharla.`;
      if (id === 'teclado' || id === 'raton') return `${mayus(EN_FRASE[id])} se enchufa a un puerto USB de la placa base: monta antes la placa.`;
      if (id === 'hdd') return 'El disco duro necesita un cable de datos hasta la placa base: monta antes la placa.';
    }
    if (id === 'hdd' && falta('fuente')) return 'El disco duro gira con un motor: necesita el cable de corriente de la fuente. Monta antes la fuente.';
    return null;
  }
  W.montaje = (raiz) => {
    const pasos = Object.fromEntries([...document.querySelectorAll('#pasosMontaje li')].map((li) => [li.dataset.pieza, li.textContent.trim()]));
    const hechas = new Set();
    const bandeja = h('div', { class: 'bandeja', role: 'group', 'aria-label': 'Piezas por montar' });
    const msg = h('p', { class: 'lectura', 'aria-live': 'polite' }, 'Elige la primera pieza. Pista: casi todo se apoya en otra.');
    const cuenta = h('span', { class: 'montaje-cuenta' });
    const sola = h('button', { class: 'enlace-boton', type: 'button' }, 'Que se monte sola');
    const otra = h('button', { class: 'enlace-boton', type: 'button', hidden: '' }, 'Desmontar y repetir');
    const bitacora = h('ol', { class: 'pasos-montaje', 'aria-label': 'Lo que has montado' });
    const botones = {};
    BANDEJA.forEach((id) => {
      const b = h('button', { type: 'button', 'data-pieza': id }, PIEZAS_M[id]);
      b.addEventListener('click', () => elegir(id, b));
      b.addEventListener('animationend', () => b.classList.remove('no'));
      botones[id] = b; bandeja.append(b);
    });
    function pintarCuenta() {
      cuenta.textContent = `${hechas.size} de 12 montadas`;
      document.dispatchEvent(new CustomEvent('montaje-cuenta', { detail: hechas.size }));
      if (hechas.size === 12) {
        msg.textContent = 'Montado. Lo has hecho tú, pieza a pieza, en un orden que funciona de verdad. Baja y enciéndelo.';
        sola.hidden = true; otra.hidden = false;
        document.dispatchEvent(new Event('montaje-hecho'));
      }
    }
    function montar(id) {
      hechas.add(id);
      Placa.encajar(id);
      const b = botones[id]; b.setAttribute('aria-disabled', 'true');
      bitacora.append(h('li', {}, pasos[id] || PIEZAS_M[id]));
      pintarCuenta();
    }
    function elegir(id, b) {
      if (hechas.has(id)) return;
      const no = porQueNo(id, hechas);
      if (!document.querySelector('#c-montaje.actual')) document.dispatchEvent(new Event('montaje-activar'));
      if (no) {
        Placa.rechazar(id);
        msg.textContent = no; msg.classList.add('montaje-error');
        b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
        window.Sonido && Sonido.error();
        return;
      }
      if (!document.querySelector('#c-montaje.actual')) document.dispatchEvent(new Event('montaje-activar'));
      msg.classList.remove('montaje-error');
      montar(id);
      if (hechas.size < 12) msg.textContent = `${pasos[id] || PIEZAS_M[id]} ¿Qué va ahora?`;
    }
    sola.addEventListener('click', () => {
      // Sigue el orden de un montaje de verdad con lo que falte, una pieza cada medio segundo
      const orden = Object.keys(pasos).filter((id) => !hechas.has(id));
      msg.classList.remove('montaje-error');
      orden.forEach((id, k) => setTimeout(() => !hechas.has(id) && montar(id), k * 450));
    });
    W._montarResto = () => {
      const resto = Object.keys(pasos).filter((id) => !hechas.has(id));
      resto.forEach((id) => { hechas.add(id); botones[id].setAttribute('aria-disabled', 'true'); bitacora.append(h('li', {}, pasos[id])); });
      msg.classList.remove('montaje-error');
      msg.textContent = resto.length === 12 ? 'Te la saltaste: la montamos por ti. Puedes volver y desmontarla para hacerlo tú.' : 'Terminamos por ti lo que faltaba. Puedes volver y desmontarla para hacerlo tú.';
      sola.hidden = true; otra.hidden = false; cuenta.textContent = '12 de 12 montadas';
      return resto;
    };
    otra.addEventListener('click', () => {
      hechas.clear(); Placa.desmontar(); bitacora.replaceChildren();
      Object.values(botones).forEach((b) => b.removeAttribute('aria-disabled'));
      sola.hidden = false; otra.hidden = true;
      msg.textContent = 'Todo desmontado. Elige la primera pieza.';
      pintarCuenta();
    });
    pintarCuenta();
    // El mensaje va encima de la bandeja: así se lee justo al pulsar, sin tener que bajar
    raiz.append(msg, bandeja, h('div', { class: 'montaje-pie' }, cuenta, sola, otra), bitacora);
  };

  // 1100 · Pantalla
  W.pantalla = (raiz, cpu) => {
    const rejilla = h('div', { class: 'lienzo', role: 'group', 'aria-label': 'Píxeles de la pantalla' });
    const bytes = h('div', { class: 'bytes-video' });
    const botones = [];
    let trazo = null;
    window.addEventListener('pointerup', () => (trazo = null));
    for (let f = 0; f < 8; f++) {
      for (let c = 0; c < 8; c++) {
        const b = h('button', { type: 'button', class: 'pixel', 'aria-label': `Píxel fila ${f + 1}, columna ${c + 1}`, tabindex: f + c === 0 ? '0' : '-1' });
        const poner = (on) => { const v = cpu.mem[VIDEO + f], bit = 128 >> c; if (!!(v & bit) !== on) cpu.escribir(VIDEO + f, v ^ bit); };
        // Pintar arrastrando: el primer píxel decide si se enciende o se apaga el trazo
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); trazo = !(cpu.mem[VIDEO + f] & (128 >> c)); poner(trazo); b.releasePointerCapture && b.releasePointerCapture(e.pointerId); });
        b._poner = poner;
        b.addEventListener('keydown', (e) => {
          const mov = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
          if (mov) { e.preventDefault(); const nf = (f + mov[0] + 8) % 8, nc = (c + mov[1] + 8) % 8; b.tabIndex = -1; const d = botones[nf * 8 + nc]; d.tabIndex = 0; d.focus(); }
          else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); cpu.escribir(VIDEO + f, cpu.mem[VIDEO + f] ^ (128 >> c)); }
        });
        botones.push(b);
        rejilla.append(b);
      }
      bytes.append(h('div', { class: 'mono' }));
    }
    const pintar = () => {
      for (let f = 0; f < 8; f++) {
        const v = cpu.mem[VIDEO + f];
        for (let c = 0; c < 8; c++) botones[f * 8 + c].classList.toggle('luce', !!(v & (128 >> c)));
        bytes.children[f].textContent = `${VIDEO + f}: ${bin(v)}`;
      }
    };
    // Arrastre con ratón o con el dedo: se pinta el píxel que queda bajo el puntero
    rejilla.addEventListener('pointermove', (e) => {
      if (trazo === null) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && el._poner) el._poner(trazo);
    });
    cpu.alCambiar(pintar);
    raiz.append(h('div', { class: 'dibujo' }, rejilla, bytes), h('button', { class: 'accion sec', type: 'button', onclick: () => { for (let f = 0; f < 8; f++) cpu.mem[VIDEO + f] = 0; cpu.avisar(); } }, 'Borrar'));
    pintar();
  };

  // 1101 · Encender
  W.encender = (raiz, cpu) => {
    const boton = h('button', { class: 'accion grande', type: 'button' }, 'Encender');
    const traza = h('p', { class: 'traza', 'aria-live': 'polite' }, 'Apagada. Sin corriente no pasa nada: elige qué va a ejecutar y pulsa Encender.');
    const cuenta = h('p', { class: 'lectura' });
    let timer = null;
    let comp = null;
    boton.addEventListener('click', () => {
      if (timer) return;
      comp = W.cargarElegido(cpu);
      if (!comp.cabe) {
        traza.replaceChildren(`Tu dibujo no cabe en la memoria: su programa ocupa ${comp.total} bytes y solo hay ${LIBRES} casillas. `, h('button', { class: 'enlace-boton', type: 'button', onclick: () => { W.elegir('corazon'); boton.click(); } }), ' o vuelve a «Bits que se ven» y simplifícalo (filas repetidas o vacías ocupan menos).');
        traza.querySelector('button').textContent = 'Ejecutar el corazón';
        return;
      }
      cuenta.textContent = '';
      boton.textContent = 'Arrancando…';
      boton.disabled = true;
      traza.textContent = 'La fuente da tensión, avisa de que está estable y la CPU arranca leyendo el firmware de la placa, que comprueba las piezas (POST).';
      Placa.arrancar();
      if (window.Sonido) { Sonido.ventilador(true); setTimeout(Sonido.pitido, 1400); }
      setTimeout(() => { Placa.latir(true); boton.textContent = 'Ejecutando…'; arrancarCPU(); }, 3100);
    });
    function arrancarCPU() {
      const tic = () => {
        const sigue = cpu.paso();
        window.Sonido && Sonido.tic(cpu.fases < 12);
        traza.textContent = cpu.mensaje;
        if (!sigue) {
          clearTimeout(timer); timer = null;
          Placa.latir(false);
          boton.disabled = false;
          boton.textContent = 'Encender otra vez';
          cuenta.textContent = `Hecho: ${eleccion === 'tu' ? 'tu dibujo lo ha pintado' : `${DIBUJOS[eleccion].frase} lo ha pintado`} el programa compilado, ${comp.instrucciones} instrucciones, en ${cpu.fases} fases de reloj. A 4 GHz, una fase por tic, serían unos ${Math.round(cpu.fases / 4)} nanosegundos; una CPU real además solapa varias instrucciones a la vez.`;
          document.body.classList.add('terminado');
          return;
        }
        // Las primeras instrucciones, despacio, para seguirlas con la vista; luego acelera
        timer = setTimeout(tic, cpu.fases < 12 ? 480 : 190);
      };
      timer = setTimeout(tic, 300);
    }
    raiz.append(h('p', { class: 'rotulo' }, 'Qué va a ejecutar'), selectorDibujo(), boton, traza, cuenta);
  };

  window.Bancos = W;
})();
