// formulas — las fórmulas de las tablas del editor, como en una hoja de cálculo (2026-11-12, Edison: «que las tablas
// tengan capacidades de Excel sin dejar de ser tablas del documento»). Puro: sin ProseMirror. Lo usa hoja.ts al
// recalcular la tabla; su espejo en Python es qillqasqa/latex/formulas.py (los mismos casos en casos-hoja.json).
//
// Referencias como en Excel: columnas A, B, C… y filas 1, 2, 3… contando TODAS las filas de la tabla (la 1 suele ser
// el encabezado). `$` se admite y se ignora al calcular (solo cuenta al rellenar). Rangos `B2:D9`, columnas enteras
// `E:E` (sus filas de datos: sin el encabezado, los subtotales ni el total) y funciones en castellano o en inglés:
// SUMA, PROMEDIO, CONTAR, CONTARA, MAX, MIN, REDONDEAR, ABS, SI. Argumentos separados por «;» o «,»; decimales con «.».

export type Valor = number | string | boolean
export type ErrorFormula = '#REF!' | '#DIV/0!' | '#VALOR!' | '#NOMBRE?' | '#CICLO!' | '#ERROR!'
export const ERRORES: ErrorFormula[] = ['#REF!', '#DIV/0!', '#VALOR!', '#NOMBRE?', '#CICLO!', '#ERROR!']

class Falla extends globalThis.Error {
  codigo: ErrorFormula
  constructor(codigo: ErrorFormula) { super(codigo); this.codigo = codigo }
}

/** Lo que la fórmula necesita saber de la tabla. */
export type Contexto = {
  /** El valor de la celda (fila y columna desde 0): número, texto, o undefined si no existe. */
  valor: (fila: number, col: number) => Valor | undefined
  /** Las filas de datos (desde 0) de la tabla: para los rangos de columna entera `E:E`. */
  filasDeDatos: number[]
  filas: number
  columnas: number
}

export function letra(col: number): string {
  let s = ''
  let n = col + 1
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26) }
  return s
}

export function numeroDeLetra(l: string): number {
  let n = 0
  for (const ch of l.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

/** «E12» de la fila 11 y la columna 4 (desde 0). */
export const direccion = (fila: number, col: number) => `${letra(col)}${fila + 1}`

type Ficha = { t: 'num'; v: number } | { t: 'txt'; v: string } | { t: 'ref'; v: string } | { t: 'nom'; v: string } | { t: 'op'; v: string }

function fichas(s: string): Ficha[] {
  const out: Ficha[] = []
  let i = 0
  while (i < s.length) {
    const ch = s[i]
    if (/\s/.test(ch)) { i++; continue }
    if (ch === '"') {
      let j = i + 1
      let v = ''
      while (j < s.length && !(s[j] === '"' && s[j + 1] !== '"')) { if (s[j] === '"') j++; v += s[j]; j++ }
      if (j >= s.length) throw new Falla('#ERROR!')
      out.push({ t: 'txt', v }); i = j + 1; continue
    }
    const ref = /^\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?|^\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}(?![\w(])/.exec(s.slice(i))
    if (ref && !/^[A-Za-z]+\(/.test(s.slice(i))) { out.push({ t: 'ref', v: ref[0].replace(/\$/g, '').toUpperCase() }); i += ref[0].length; continue }
    const num = /^\d+(?:\.\d+)?/.exec(s.slice(i))
    if (num) { out.push({ t: 'num', v: Number(num[0]) }); i += num[0].length; continue }
    const nom = /^[A-Za-zÁÉÍÓÚáéíóúÑñ_][\wÁÉÍÓÚáéíóúÑñ.]*/.exec(s.slice(i))
    if (nom) { out.push({ t: 'nom', v: nom[0].toUpperCase() }); i += nom[0].length; continue }
    const op = /^(<=|>=|<>|[-+*/^%(),;:=<>&])/.exec(s.slice(i))
    if (op) { out.push({ t: 'op', v: op[0] }); i += op[0].length; continue }
    throw new Falla('#ERROR!')
  }
  return out
}

type Nodo =
  | { k: 'num'; v: number } | { k: 'txt'; v: string } | { k: 'ref'; f: number; c: number }
  | { k: 'rango'; f1: number; c1: number; f2: number; c2: number } | { k: 'col'; c1: number; c2: number }
  | { k: 'fun'; n: string; a: Nodo[] } | { k: 'bin'; o: string; a: Nodo; b: Nodo } | { k: 'neg'; a: Nodo } | { k: 'pct'; a: Nodo }

function analizar(texto: string): Nodo {
  const fs = fichas(texto)
  let i = 0
  const ver = () => fs[i]
  const es = (v: string) => fs[i]?.t === 'op' && fs[i].v === v
  const tomar = (v: string) => { if (!es(v)) throw new Falla('#ERROR!'); i++ }
  const op = (): string => { const f = fs[i]; return f && f.t === 'op' ? f.v : '' }
  const siguienteOp = (): string => { const o = op(); i++; return o }
  const comparacion = (): Nodo => {
    let a = concatena()
    while (['=', '<>', '<', '>', '<=', '>='].includes(op())) { const o = siguienteOp(); a = { k: 'bin', o, a, b: concatena() } }
    return a
  }
  const concatena = (): Nodo => {
    let a = suma()
    while (es('&')) { i++; a = { k: 'bin', o: '&', a, b: suma() } }
    return a
  }
  const suma = (): Nodo => {
    let a = producto()
    while (es('+') || es('-')) { const o = siguienteOp(); a = { k: 'bin', o, a, b: producto() } }
    return a
  }
  const producto = (): Nodo => {
    let a = potencia()
    while (es('*') || es('/')) { const o = siguienteOp(); a = { k: 'bin', o, a, b: potencia() } }
    return a
  }
  const potencia = (): Nodo => {
    const a = unario()
    if (es('^')) { i++; return { k: 'bin', o: '^', a, b: potencia() } }
    return a
  }
  const unario = (): Nodo => {
    if (es('-')) { i++; return { k: 'neg', a: unario() } }
    if (es('+')) { i++; return unario() }
    let a = primario()
    while (es('%')) { i++; a = { k: 'pct', a } }
    return a
  }
  const primario = (): Nodo => {
    const f = ver()
    if (!f) throw new Falla('#ERROR!')
    i++
    if (f.t === 'num') return { k: 'num', v: f.v }
    if (f.t === 'txt') return { k: 'txt', v: f.v }
    if (f.t === 'ref') {
      const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(f.v)
      if (m) {
        const f1 = Number(m[2]) - 1
        const c1 = numeroDeLetra(m[1])
        if (!m[3]) return { k: 'ref', f: f1, c: c1 }
        return { k: 'rango', f1, c1, f2: Number(m[4]) - 1, c2: numeroDeLetra(m[3]) }
      }
      const [a, b] = f.v.split(':')
      return { k: 'col', c1: numeroDeLetra(a), c2: numeroDeLetra(b) }
    }
    if (f.t === 'nom') {
      if (f.v === 'VERDADERO' || f.v === 'TRUE') return { k: 'num', v: 1 }
      if (f.v === 'FALSO' || f.v === 'FALSE') return { k: 'num', v: 0 }
      tomar('(')
      const a: Nodo[] = []
      if (!es(')')) {
        a.push(comparacion())
        while (es(';') || es(',')) { i++; a.push(comparacion()) }
      }
      tomar(')')
      return { k: 'fun', n: f.v, a }
    }
    if (f.t === 'op' && f.v === '(') { const a = comparacion(); tomar(')'); return a }
    throw new Falla('#ERROR!')
  }
  const raiz = comparacion()
  if (i < fs.length) throw new Falla('#ERROR!')
  return raiz
}

const FUNCIONES: Record<string, string> = {
  SUMA: 'SUMA', SUM: 'SUMA', PROMEDIO: 'PROMEDIO', AVERAGE: 'PROMEDIO', CONTAR: 'CONTAR', COUNT: 'CONTAR',
  CONTARA: 'CONTARA', COUNTA: 'CONTARA', MAX: 'MAX', MIN: 'MIN', REDONDEAR: 'REDONDEAR', ROUND: 'REDONDEAR',
  ABS: 'ABS', SI: 'SI', IF: 'SI',
}

function comoNumero(v: Valor | undefined): number {
  if (v === undefined || v === '') return 0
  if (typeof v === 'number') return v
  if (typeof v === 'boolean') return v ? 1 : 0
  throw new Falla('#VALOR!')
}

/** Calcula la fórmula (con o sin «=» delante). Devuelve el valor o el código de error. */
export function evaluar(formula: string, ctx: Contexto): Valor | ErrorFormula {
  try {
    const arbol = analizar(formula.replace(/^\s*=/, ''))
    const enRango = (f: number, c: number) => f >= 0 && c >= 0 && f < ctx.filas && c < ctx.columnas
    const leer = (f: number, c: number): Valor | undefined => {
      if (!enRango(f, c)) throw new Falla('#REF!')
      const v = ctx.valor(f, c)
      if (typeof v === 'string' && (ERRORES as string[]).includes(v)) throw new Falla(v as ErrorFormula)
      return v
    }
    const lista = (n: Nodo): (Valor | undefined)[] => {
      if (n.k === 'rango') {
        const out: (Valor | undefined)[] = []
        for (let f = Math.min(n.f1, n.f2); f <= Math.max(n.f1, n.f2); f++)
          for (let c = Math.min(n.c1, n.c2); c <= Math.max(n.c1, n.c2); c++) out.push(leer(f, c))
        return out
      }
      if (n.k === 'col') {
        const out: (Valor | undefined)[] = []
        for (const f of ctx.filasDeDatos) for (let c = Math.min(n.c1, n.c2); c <= Math.max(n.c1, n.c2); c++) out.push(leer(f, c))
        return out
      }
      return [calc(n)]
    }
    const numeros = (args: Nodo[]) => args.flatMap(lista).filter((v): v is number => typeof v === 'number')
    const calc = (n: Nodo): Valor => {
      switch (n.k) {
        case 'num': return n.v
        case 'txt': return n.v
        case 'ref': return leer(n.f, n.c) ?? 0
        case 'rango': case 'col': throw new Falla('#VALOR!')
        case 'neg': return -comoNumero(calc(n.a))
        case 'pct': return comoNumero(calc(n.a)) / 100
        case 'bin': {
          const a = calc(n.a)
          const b = calc(n.b)
          if (n.o === '&') return `${a}${b}`
          if (['=', '<>', '<', '>', '<=', '>='].includes(n.o)) {
            const x = typeof a === 'string' || typeof b === 'string' ? String(a).toLowerCase() : comoNumero(a)
            const y = typeof a === 'string' || typeof b === 'string' ? String(b).toLowerCase() : comoNumero(b)
            return n.o === '=' ? x === y : n.o === '<>' ? x !== y : n.o === '<' ? x < y : n.o === '>' ? x > y : n.o === '<=' ? x <= y : x >= y
          }
          const x = comoNumero(a)
          const y = comoNumero(b)
          if (n.o === '+') return x + y
          if (n.o === '-') return x - y
          if (n.o === '*') return x * y
          if (n.o === '/') { if (y === 0) throw new Falla('#DIV/0!'); return x / y }
          return Math.pow(x, y)
        }
        case 'fun': {
          const f = FUNCIONES[n.n]
          if (!f) throw new Falla('#NOMBRE?')
          if (f === 'SUMA') return numeros(n.a).reduce((s, x) => s + x, 0)
          if (f === 'PROMEDIO') { const v = numeros(n.a); if (!v.length) throw new Falla('#DIV/0!'); return v.reduce((s, x) => s + x, 0) / v.length }
          if (f === 'CONTAR') return numeros(n.a).length
          if (f === 'CONTARA') return n.a.flatMap(lista).filter((v) => v !== undefined && v !== '').length
          if (f === 'MAX') { const v = numeros(n.a); return v.length ? Math.max(...v) : 0 }
          if (f === 'MIN') { const v = numeros(n.a); return v.length ? Math.min(...v) : 0 }
          if (f === 'ABS') { if (n.a.length !== 1) throw new Falla('#VALOR!'); return Math.abs(comoNumero(calc(n.a[0]))) }
          if (f === 'REDONDEAR') {
            if (n.a.length < 1 || n.a.length > 2) throw new Falla('#VALOR!')
            const d = n.a.length > 1 ? Math.trunc(comoNumero(calc(n.a[1]))) : 0
            const m = Math.pow(10, d)
            const x = comoNumero(calc(n.a[0]))
            return Math.sign(x) * Math.round(Math.abs(x) * m + 1e-9) / m
          }
          // SI(condición; si es verdad; si no)
          if (n.a.length < 2 || n.a.length > 3) throw new Falla('#VALOR!')
          const c = calc(n.a[0])
          const verdad = typeof c === 'string' ? c !== '' : comoNumero(c) !== 0
          return verdad ? calc(n.a[1]) : n.a.length > 2 ? calc(n.a[2]) : false
        }
      }
    }
    const r = calc(arbol)
    if (typeof r === 'number' && !Number.isFinite(r)) return '#DIV/0!'
    return r
  } catch (e) {
    if (e instanceof Falla) return e.codigo
    return '#ERROR!'
  }
}

/** ¿El texto es una fórmula? («=» seguido de algo). */
export const esFormula = (texto: string) => /^\s*=\s*\S/.test(texto ?? '')

/** Corre las referencias de una fórmula cuando se insertan (delta > 0) o eliminan (delta < 0) filas o columnas en
 *  `desde` (índice desde 0). Una referencia a lo eliminado queda como #REF!. Las columnas enteras `E:E` siguen igual. */
export function desplazar(formula: string, eje: 'fila' | 'col', desde: number, delta: number): string {
  // Un índice tras el cambio, o null si se eliminó. En un rango, un extremo eliminado se recorta al borde (como Excel).
  const mover = (n: number): number | null => {
    if (n < desde) return n
    if (delta < 0 && n < desde - delta) return null
    return n + delta
  }
  const extremo = (n: number, inicio: boolean): number | null => {
    const m = mover(n)
    if (m !== null) return m
    return inicio ? desde : desde - 1
  }
  const ref = (l: string, num: string, inicioDeRango?: boolean): [number, number] | null => {
    let col = numeroDeLetra(l)
    let fila = Number(num) - 1
    if (eje === 'col') { const c = inicioDeRango === undefined ? mover(col) : extremo(col, inicioDeRango); if (c === null) return null; col = c }
    else { const f = inicioDeRango === undefined ? mover(fila) : extremo(fila, inicioDeRango); if (f === null) return null; fila = f }
    return [fila, col]
  }
  const escribir = (d1: string, d2: string, [f, c]: [number, number]) => `${d1}${letra(c)}${d2}${f + 1}`
  const partes = formula.split(/("(?:[^"]|"")*")/)
  return partes.map((p, k) => (k % 2 ? p : p.replace(
    /(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?::(\$?)([A-Za-z]{1,3})(\$?)(\d+))?(?![\w(])/g,
    (todo, a1, l1, a2, n1, b1, l2, b2, n2, pos, s) => {
      if (/[A-Za-z_]/.test(s[pos - 1] ?? '')) return todo
      if (l2 === undefined) { const r = ref(l1, n1); return r ? escribir(a1, a2, r) : '#REF!' }
      const r1 = ref(l1, n1, true)
      const r2 = ref(l2, n2, false)
      if (!r1 || !r2 || r1[0] > r2[0] || r1[1] > r2[1]) return '#REF!'
      return `${escribir(a1, a2, r1)}:${escribir(b1, b2, r2)}`
    },
  ))).join('')
}

/** Copia una fórmula `df` filas y `dc` columnas más allá (rellenar): las referencias relativas se corren, las que llevan
 *  `$` se quedan. */
export function trasladar(formula: string, df: number, dc: number): string {
  const partes = formula.split(/("(?:[^"]|"")*")/)
  return partes.map((p, k) => (k % 2 ? p : p.replace(/(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![\w(])/g, (todo, d1, l, d2, num, pos, s) => {
    if (/[A-Za-z_]/.test(s[pos - 1] ?? '')) return todo
    const col = d1 ? numeroDeLetra(l) : numeroDeLetra(l) + dc
    const fila = d2 ? Number(num) - 1 : Number(num) - 1 + df
    if (col < 0 || fila < 0) return '#REF!'
    return `${d1}${letra(col)}${d2}${fila + 1}`
  }))).join('')
}
