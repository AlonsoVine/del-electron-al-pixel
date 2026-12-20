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
      bD.textContent = d; bD.classList.toggle('uno', !!d);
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
  const CORAZON = [0x66, 0xff, 0x7e, 0x3c, 0x18];
  const LINEAS = [
    { alto: 'pantalla[1] = corazón[0]', asm: ['LDA 12', 'STA 25'] },
    { alto: 'pantalla[2] = corazón[1]', asm: ['LDA 13', 'STA 26'] },
    { alto: 'pantalla[3] = corazón[1]', asm: ['STA 27'], nota: 'El compilador ve que el dato ya está en A y se ahorra una lectura.' },
    { alto: 'pantalla[4] = corazón[2]', asm: ['LDA 14', 'STA 28'] },
    { alto: 'pantalla[5] = corazón[3]', asm: ['LDA 15', 'STA 29'] },
    { alto: 'pantalla[6] = corazón[4]', asm: ['LDA 16', 'STA 30'] },
    { alto: 'fin', asm: ['HLT'] },
  ];
  const PROG_CORAZON = LINEAS.flatMap((l) => l.asm);
  const DATOS_CORAZON = Object.fromEntries(CORAZON.map((v, i) => [12 + i, v]));
  W.cargarCorazon = (cpu) => cpu.cargar(PROG_CORAZON, DATOS_CORAZON);

  W.compilador = (raiz, cpu) => {
    const tabla = h('div', { class: 'traductor' });
    tabla.append(h('div', { class: 'cab' }, 'Tu lenguaje'), h('div', { class: 'cab' }, 'Ensamblador'), h('div', { class: 'cab' }, 'Bytes'));
    tabla.append(h('div', { class: 'alto mono comentario' }, 'corazón = [01100110, 11111111, 01111110, 00111100, 00011000]'), h('div', { class: 'mono comentario' }, 'datos'), h('div', { class: 'mono comentario' }, 'casillas 12 a 16'));
    let casilla = 0;
    const filas = LINEAS.map((l) => {
      const asm = l.asm.map((a) => h('span', {}, a));
      const bytes = l.asm.map((a) => h('span', { title: `casilla ${casilla++}` }, bin(ensamblar(a))));
      const f = [h('div', { class: 'alto mono' }, l.alto, l.nota ? h('small', {}, l.nota) : null), h('div', { class: 'mono' }, asm), h('div', { class: 'mono' }, bytes)];
      tabla.append(...f);
      return f;
    });
    const bComp = h('button', { class: 'accion', type: 'button' }, 'Compilar');
    const bCarga = h('button', { class: 'accion', type: 'button', disabled: '' }, 'Cargar en la memoria');
    const nota = h('p', { class: 'lectura', 'aria-live': 'polite' });
    bComp.addEventListener('click', () => {
      tabla.classList.add('compilando');
      filas.forEach((f, i) => setTimeout(() => f.forEach((c) => c.classList.add('hecho')), 260 * i + 100));
      setTimeout(() => { bCarga.removeAttribute('disabled'); nota.textContent = '12 instrucciones y 5 datos: 17 bytes en total.'; }, 260 * filas.length + 200);
    });
    bCarga.addEventListener('click', () => {
      W.cargarCorazon(cpu);
      nota.textContent = 'Cargado. En la placa, las casillas lila son el programa. El PC apunta a la 0: la máquina está lista para arrancar.';
    });
    raiz.append(tabla, h('div', { class: 'mandos' }, bComp, bCarga), nota);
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
    const traza = h('p', { class: 'traza', 'aria-live': 'polite' });
    const cuenta = h('p', { class: 'lectura' });
    let timer = null;
    boton.addEventListener('click', () => {
      if (timer) return;
      W.cargarCorazon(cpu);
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
          cuenta.textContent = `Hecho: ese corazón lo ha dibujado el programa que acabas de ver, en ${cpu.fases} fases de reloj. A 4 GHz, una fase por tic, serían unos ${Math.round(cpu.fases / 4)} nanosegundos; una CPU real además solapa varias instrucciones a la vez.`;
          document.body.classList.add('terminado');
          return;
        }
        // Las primeras instrucciones, despacio, para seguirlas con la vista; luego acelera
        timer = setTimeout(tic, cpu.fases < 12 ? 480 : 190);
      };
      timer = setTimeout(tic, 300);
    }
    raiz.append(boton, traza, cuenta);
  };

  window.Bancos = W;
})();
