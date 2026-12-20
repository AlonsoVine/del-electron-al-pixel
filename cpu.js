// Una CPU de juguete de 8 bits que funciona de verdad.
// Memoria: 32 casillas de un byte. Casillas 24-31 = memoria de vídeo (8x8 píxeles).
// Instrucción: 3 bits de orden + 5 bits de argumento.
(function () {
  const OPS = ['HLT', 'LDA', 'ADD', 'SUB', 'STA', 'LDI', 'JMP', 'JZ'];
  const QUE_HACE = {
    HLT: () => 'detente',
    LDA: (n) => `copia la casilla ${n} al acumulador`,
    ADD: (n) => `suma la casilla ${n} al acumulador`,
    SUB: (n) => `resta la casilla ${n} al acumulador`,
    STA: (n) => `guarda el acumulador en la casilla ${n}`,
    LDI: (n) => `pon el número ${n} en el acumulador`,
    JMP: (n) => `salta a la casilla ${n}`,
    JZ: (n) => `si el acumulador es 0, salta a la casilla ${n}`,
  };
  const VIDEO = 24;

  const bin = (v, n = 8) => v.toString(2).padStart(n, '0');

  function ensamblar(linea) {
    const [op, arg = '0'] = linea.trim().split(/\s+/);
    const codigo = OPS.indexOf(op.toUpperCase());
    if (codigo < 0) throw new Error('Orden desconocida: ' + op);
    return (codigo << 5) | (parseInt(arg, 10) & 31);
  }

  function desensamblar(byte) {
    const op = OPS[byte >> 5];
    const arg = byte & 31;
    return op === 'HLT' ? 'HLT' : `${op} ${arg}`;
  }

  class CPU {
    constructor() {
      this.mem = new Array(32).fill(0);
      this.oyentes = [];
      this.programa = new Set();
      this.reiniciar();
    }
    reiniciar() {
      this.A = 0;
      this.PC = 0;
      this.IR = 0;
      this.Z = true;
      this.fase = 'buscar'; this.faseHecha = null;
      this.parada = false;
      this.fases = 0;
      this.ultimo = null; // {tipo, casilla}
      this.mensaje = 'Lista. El contador de programa apunta a la casilla 0.';
      this.avisar();
    }
    cargar(bytes, datos = {}, { borrarVideo = true } = {}) {
      for (let i = 0; i < (borrarVideo ? 32 : VIDEO); i++) this.mem[i] = 0;
      this.programa = new Set();
      bytes.forEach((b, i) => {
        this.mem[i] = typeof b === 'string' ? ensamblar(b) : b;
        this.programa.add(i);
      });
      Object.entries(datos).forEach(([k, v]) => (this.mem[+k] = v & 255));
      this.reiniciar();
    }
    escribir(casilla, valor) {
      this.mem[casilla & 31] = valor & 255;
      this.ultimo = { tipo: 'escribe', casilla: casilla & 31 };
      this.avisar();
    }
    paso() {
      if (this.parada) return false;
      this.fases++;
      this.faseHecha = this.fase; // la fase que se acaba de hacer (la que explica el texto)
      if (this.fase === 'buscar') {
        const c = this.PC;
        this.IR = this.mem[c];
        this.PC = (this.PC + 1) & 31;
        this.ultimo = { tipo: 'lee', casilla: c };
        this.mensaje = `Buscar: la CPU lee la casilla ${c} y copia ${bin(this.IR)} al registro de instrucción. El PC pasa a ${this.PC}.`;
        this.fase = 'decodificar';
      } else if (this.fase === 'decodificar') {
        const op = OPS[this.IR >> 5];
        const arg = this.IR & 31;
        this.ultimo = null;
        this.mensaje = `Decodificar: ${bin(this.IR >> 5, 3)} es ${op} y ${bin(arg, 5)} es ${arg}. Significa «${QUE_HACE[op](arg)}».`;
        this.fase = 'ejecutar';
      } else {
        const op = OPS[this.IR >> 5];
        const n = this.IR & 31;
        this.ultimo = null;
        switch (op) {
          case 'HLT':
            this.parada = true;
            this.mensaje = 'Ejecutar: HLT. El programa ha terminado.';
            break;
          case 'LDA':
            this.A = this.mem[n];
            this.ultimo = { tipo: 'lee', casilla: n, unidad: 'registros' };
            this.mensaje = `Ejecutar: el acumulador recibe ${bin(this.A)} (${this.A}) de la casilla ${n}.`;
            break;
          case 'ADD':
          case 'SUB': {
            const b = this.mem[n];
            const r = op === 'ADD' ? this.A + b : this.A - b;
            this.mensaje = `Ejecutar: la ALU calcula ${this.A} ${op === 'ADD' ? '+' : '−'} ${b} = ${r & 255}.`;
            this.A = r & 255;
            this.ultimo = { tipo: 'lee', casilla: n, unidad: 'alu' };
            break;
          }
          case 'STA':
            this.mem[n] = this.A;
            this.ultimo = { tipo: 'escribe', casilla: n, unidad: n >= VIDEO ? 'video' : 'ram' };
            this.mensaje =
              n >= VIDEO
                ? `Ejecutar: ${bin(this.A)} se guarda en la casilla ${n}, que es memoria de vídeo: se encienden píxeles en la fila ${n - VIDEO}.`
                : `Ejecutar: ${this.A} se guarda en la casilla ${n}.`;
            break;
          case 'LDI':
            this.A = n;
            this.ultimo = { tipo: 'nada', unidad: 'registros' };
            this.mensaje = `Ejecutar: el acumulador vale ahora ${n}.`;
            break;
          case 'JMP':
            this.PC = n;
            this.mensaje = `Ejecutar: el PC salta a la casilla ${n}.`;
            break;
          case 'JZ':
            if (this.A === 0) this.PC = n;
            this.mensaje = this.A === 0 ? `Ejecutar: el acumulador es 0, así que el PC salta a ${n}.` : 'Ejecutar: el acumulador no es 0, así que sigue en orden.';
            break;
        }
        this.Z = this.A === 0;
        this.fase = 'buscar';
      }
      this.avisar();
      return !this.parada;
    }
    alCambiar(fn) {
      this.oyentes.push(fn);
    }
    avisar() {
      this.oyentes.forEach((fn) => fn(this));
    }
  }

  window.Juguete = { CPU, OPS, QUE_HACE, VIDEO, bin, ensamblar, desensamblar };
})();
