// hoja — la lógica de «hoja de cálculo» de las tablas del editor (2026-11-12, Edison: «que las tablas funcionen como un
// Excel real»; el caso que dolió, el cuadro de proyectos de un oficio con varios CUI). Pura: no conoce ProseMirror ni el
// DOM; la usan el editor (TablaHoja.ts, que escribe en las celdas lo que esta lógica calcula) y sus pruebas. Su espejo en
// Python es qillqasqa/latex/hoja.py: el PDF lo recalcula con las mismas reglas, y los dos pasan los mismos casos
// (web/pruebas/casos-hoja.json).
//
// El formato de la tabla (lo documenta docs/arquitectura.md de Qillqa, §Tablas como hoja de cálculo):
//   tabla.attrs.numerar  true → la primera columna es «N.°» y se numera sola (1, 2, 3… solo las filas de datos).
//   tabla.attrs.lineas   '' (como siempre: arriba, bajo el encabezado y abajo) | 'filas' (una línea fina entre filas)
//                        | 'cuadricula' (todas las líneas).
//   fila.attrs.tipo      '' (datos) | 'subtotal' (suma las filas de datos desde el subtotal anterior) | 'total' (todas).
//   celda.attrs.formato  en la PRIMERA fila, rige su columna: '' (automático) | 'texto' | 'numero' | 'moneda'
//                        | 'porcentaje' | 'fecha'.
//   celda.attrs.sumar    en la primera fila: '' (automático: solo columnas numéricas que no son códigos) | 'si' | 'no'.
//   celda.attrs.colwidth el ancho de la columna (px sobre 700 = todo el ancho), el atributo de siempre de las tablas.

export type Formato = '' | 'texto' | 'numero' | 'moneda' | 'porcentaje' | 'fecha'
export type Sumar = '' | 'si' | 'no'
export type TipoFila = '' | 'subtotal' | 'total'

import { esFormula, evaluar, type ErrorFormula, type Valor } from './formulas.ts'

export const FORMATOS: Formato[] = ['', 'texto', 'numero', 'moneda', 'porcentaje', 'fecha']
export const ANCHO_REFERENCIA = 700

/** La tabla en plano: lo que la lógica necesita saber de cada fila y celda. */
export type CeldaPlano = {
  texto: string; colspan: number; rowspan: number; simple: boolean
  /** La fórmula de la celda («=SUMA(E2:E9)») y lo último que la hoja escribió en ella (formulas.ts). */
  formula?: string; calculado?: string
}
export type FilaPlano = { tipo: TipoFila; encabezado: boolean; celdas: CeldaPlano[] }
export type ColumnaPlano = { formato: Formato; sumar: Sumar }
export type TablaPlano = { numerar: boolean; filas: FilaPlano[]; columnas: ColumnaPlano[] }

/** Lo que hay que escribir: el texto nuevo de la celda `celda` (índice entre sus hermanas) de la fila `fila`. */
export type Motivo = 'numero' | 'suma' | 'formato' | 'encabezado' | 'formula'
/** `formula`: la fórmula nueva de la celda ('' = ya no tiene), si cambia; `calculado`: lo que la hoja deja escrito. */
export type Cambio = { fila: number; celda: number; texto: string; motivo: Motivo; formula?: string; calculado?: string }

export type Numero = { valor: number; decimales: number; moneda: boolean; porcentaje: boolean; miles: boolean; entero: boolean }

const ESPACIOS = /[\s   ]+/g

/** Lee un número escrito a la peruana o a la inglesa: «S/ 1,250,000.50», «1 250 000,50», «12.5 %», «(300)».
 *  null si no es un número (texto, código con letras, vacío). */
export function leerNumero(texto: string): Numero | null {
  let s = (texto ?? '').replace(ESPACIOS, ' ').trim()
  if (!s) return null
  let negativo = false
  if (/^\(.*\)$/.test(s)) { negativo = true; s = s.slice(1, -1).trim() }
  let moneda = false
  const m = /^(?:S\/\.?|s\/\.?)\s*/.exec(s)
  if (m) { moneda = true; s = s.slice(m[0].length) }
  if (s.startsWith('-') || s.startsWith('−')) { negativo = !negativo; s = s.slice(1).trim() }
  if (!moneda) {
    const m2 = /^(?:S\/\.?|s\/\.?)\s*/.exec(s)
    if (m2) { moneda = true; s = s.slice(m2[0].length) }
  }
  let porcentaje = false
  if (s.endsWith('%')) { porcentaje = true; s = s.slice(0, -1).trim() }
  if (!s || !/^[\d.,' ]+$/.test(s) || !/\d/.test(s)) return null
  let miles = false
  // Miles con espacio o apóstrofo: «1 250 000», «1'250'000».
  if (/[ ']/.test(s)) {
    if (!/^\d{1,3}([ ']\d{3})+([.,]\d+)?$/.test(s)) return null
    s = s.replace(/[ ']/g, '')
    miles = true
  }
  const comas = (s.match(/,/g) ?? []).length
  const puntos = (s.match(/\./g) ?? []).length
  let entera = s
  let fraccion = ''
  if (comas && puntos) {
    // El último separador es el decimal.
    const dec = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.'
    const mil = dec === ',' ? '.' : ','
    const [e, f, ...resto] = s.split(dec)
    if (resto.length || !new RegExp(`^\\d{1,3}(\\${mil}\\d{3})*$`).test(e)) return null
    entera = e.split(mil).join('')
    fraccion = f
    miles = true
  } else if (comas || puntos) {
    const sep = comas ? ',' : '.'
    const n = comas || puntos
    const grupos = new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`)
    if (sep === ',' && grupos.test(s)) { entera = s.replace(/,/g, ''); miles = true }
    else if (sep === '.' && n > 1 && grupos.test(s)) { entera = s.replace(/\./g, ''); miles = true }
    else if (n === 1) { [entera, fraccion] = s.split(sep) }
    else return null
  }
  if (!/^\d*$/.test(entera) || !/^\d*$/.test(fraccion) || (!entera && !fraccion)) return null
  const valor = Number(`${entera || '0'}.${fraccion || '0'}`) * (negativo ? -1 : 1)
  if (!Number.isFinite(valor)) return null
  return { valor, decimales: fraccion.length, moneda, porcentaje, miles, entero: !fraccion && !miles && !moneda && !porcentaje }
}

/** Un guion o una raya sola es «sin dato», no texto: no impide que la columna se sume. */
export const sinDato = (texto: string) => /^[\s\-–—.]*$/.test(texto ?? '')

function agrupar(entera: string): string {
  return entera.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/** Escribe un número con miles «,» y decimales «.» (como los cuadros del despacho). */
export function escribirNumero(valor: number, decimales: number, miles = true): string {
  const negativo = valor < 0
  const fijo = Math.abs(valor).toFixed(Math.max(0, Math.min(6, decimales)))
  const [e, f] = fijo.split('.')
  const cuerpo = (miles ? agrupar(e) : e) + (f ? `.${f}` : '')
  return (negativo && Number(fijo) !== 0 ? '-' : '') + cuerpo
}

/** El texto de un valor en el formato de su columna. */
export function formatear(valor: number, formato: Formato, decimales: number, miles = true): string {
  if (formato === 'moneda') return `S/ ${escribirNumero(valor, 2)}`
  if (formato === 'porcentaje') return `${escribirNumero(valor, Math.min(decimales, 2), miles)} %`
  return escribirNumero(valor, decimales, miles)
}

/** «3/1/26», «2026-01-03», «03-01-2026» → «03/01/2026»; null si no es una fecha. */
export function leerFecha(texto: string): string | null {
  const s = (texto ?? '').trim()
  let d: number, m: number, a: number
  let r = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s)
  if (r) { a = +r[1]; m = +r[2]; d = +r[3] } else {
    r = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(s)
    if (!r) return null
    d = +r[1]; m = +r[2]; a = r[3].length === 2 ? 2000 + +r[3] : +r[3]
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate()
  if (d > dias) return null
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`
}

/** El texto de una celda de datos con el formato de su columna, o null si no cambia (texto que no es número). */
export function normalizar(texto: string, formato: Formato): string | null {
  if (!formato || formato === 'texto' || sinDato(texto)) return null
  if (formato === 'fecha') return leerFecha(texto)
  const n = leerNumero(texto)
  if (!n) return null
  const decimales = formato === 'moneda' ? 2 : n.decimales
  return formatear(n.valor, formato, decimales, formato === 'numero' ? true : n.miles || formato === 'porcentaje')
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Encabezados que nombran un CÓDIGO o un año: nunca se suman aunque sus valores sean cifras. */
const CODIGO = /\b(cui|snip|ruc|dni|ce|codigo|cod|ubigeo|ano|anos|anio|periodo|telefono|celular|expediente|item|partida|resolucion|oficio|registro|placa|carnet|cuenta|cci|meta|siaf|sec|func)\b/
const NUMERO_DE_ORDEN = /^\s*(n|nro|no|num|numero|#)\s*[.°º]*\s*$/

/** Encabezados de valores que no se suman aunque sean cifras: precios unitarios, tasas, promedios, índices. */
const NO_SE_SUMA = /\b(unitario|unitaria|precio|tasa|tarifa|promedio|indice|ratio|tipo de cambio)\b/
export const noSeSuma = (encabezado: string) => NO_SE_SUMA.test(sinTildes(encabezado ?? ''))

export function esEncabezadoDeCodigo(encabezado: string): boolean {
  const e = sinTildes(encabezado ?? '').replace(/(?<=[a-z])\.(?=[a-z])/g, '').replace(/[()[\]:]/g, ' ')
  return NUMERO_DE_ORDEN.test(e) || CODIGO.test(e)
}

/** Columna: índice de cada celda en la cuadrícula (cuenta colspan y las celdas tapadas por un rowspan de arriba). */
export function columnasDe(filas: FilaPlano[]): number[][] {
  const tapadas = new Map<number, number>()
  return filas.map((f) => {
    const enEsta = new Set([...tapadas].filter(([, v]) => v > 0).map(([k]) => k))
    const cols: number[] = []
    let j = 0
    for (const c of f.celdas) {
      while (enEsta.has(j)) j++
      cols.push(j)
      if (c.rowspan > 1) for (let k = j; k < j + c.colspan; k++) tapadas.set(k, c.rowspan - 1)
      j += c.colspan
    }
    for (const k of enEsta) tapadas.set(k, (tapadas.get(k) ?? 1) - 1)
    return cols
  })
}

/** La primera fila es el encabezado si todas sus celdas son de encabezado. */
const filasDeDatos = (t: TablaPlano) => t.filas.map((f, i) => ({ f, i })).filter(({ f, i }) => !(i === 0 && f.encabezado) && !f.tipo)

/** La celda (índice) que ocupa la columna `col` en la fila, solo si la ocupa ENTERA (sin colspan). */
function celdaEn(cols: number[], fila: FilaPlano, col: number): number {
  const k = cols.indexOf(col)
  return k >= 0 && fila.celdas[k].colspan === 1 ? k : -1
}

export type Suma = { sumar: boolean; formato: Formato; decimales: number; miles: boolean }

/** ¿Se suma la columna `col`? Y con qué forma se escribe su suma. */
export function sumaDeColumna(t: TablaPlano, col: number, cols = columnasDe(t.filas)): Suma {
  const columna = t.columnas[col] ?? { formato: '', sumar: '' }
  const no: Suma = { sumar: false, formato: columna.formato, decimales: 0, miles: true }
  if (t.numerar && col === 0) return no
  if (columna.sumar === 'no' || columna.formato === 'texto' || columna.formato === 'fecha') return no
  const encabezado = t.filas[0]?.encabezado ? (() => { const k = cols[0].indexOf(col); return k >= 0 ? t.filas[0].celdas[k].texto : '' })() : ''
  const valores: Numero[] = []
  let texto = false
  for (const { f, i } of filasDeDatos(t)) {
    const k = celdaEn(cols[i], f, col)
    if (k < 0) continue
    const s = f.celdas[k].texto
    if (sinDato(s)) continue
    const n = leerNumero(s)
    if (n) valores.push(n)
    else texto = true
  }
  const decimales = columna.formato === 'moneda' ? 2 : Math.min(2, Math.max(0, ...valores.map((v) => v.decimales)))
  const forma: Formato = columna.formato || (valores.some((v) => v.moneda) ? 'moneda' : valores.some((v) => v.porcentaje) ? 'porcentaje' : '')
  const miles = columna.formato === 'numero' || columna.formato === 'moneda' || valores.some((v) => v.miles || v.moneda)
  const si: Suma = { sumar: true, formato: forma, decimales, miles }
  if (columna.sumar === 'si') return si
  // Automático: solo columnas de cifras, y no las de códigos (CUI, SNIP, RUC, DNI) ni las de años.
  if (texto || !valores.length || esEncabezadoDeCodigo(encabezado) || noSeSuma(encabezado)) return no
  if (!columna.formato && valores.every((v) => v.entero)) {
    if (valores.every((v) => v.valor >= 1900 && v.valor <= 2100)) return no
    const crudos = filasDeDatos(t).map(({ f, i }) => { const k = celdaEn(cols[i], f, col); return k < 0 ? '' : f.celdas[k].texto.trim() }).filter((s) => s && !sinDato(s))
    if (crudos.some((s) => s.length >= 6 || /^0\d/.test(s))) return no
  }
  return si
}

const redondear = (x: number) => Math.round(x * 1e8) / 1e8

/** El resultado de una fórmula como texto de la celda: con el formato de su columna, o con miles y hasta 2 decimales. */
export function escribirValor(v: Valor | ErrorFormula, formato: Formato): string {
  if (typeof v === 'boolean') return v ? 'VERDADERO' : 'FALSO'
  if (typeof v === 'string') return v
  const x = redondear(v)
  if (formato === 'moneda' || formato === 'numero' || formato === 'porcentaje') {
    const d = formato === 'moneda' ? 2 : Number.isInteger(Math.round(x * 100) / 100) ? 0 : 2
    return formatear(x, formato, d, true)
  }
  return escribirNumero(x, Number.isInteger(Math.round(x * 100) / 100) ? 0 : 2, true)
}

/** Todo lo que la hoja escribiría en la tabla: números de orden, subtotales, totales y formatos.
 *  `fuera(fila, celda)`: false para la celda donde está el cursor (no se le cambia el formato mientras se escribe). */
export function planDeHoja(t: TablaPlano, fuera: (fila: number, celda: number) => boolean = () => true): Cambio[] {
  const cols = columnasDe(t.filas)
  const ncols = Math.max(0, ...t.filas.map((f, i) => f.celdas.reduce((s, c, k) => Math.max(s, cols[i][k] + c.colspan), 0)))
  // Se trabaja sobre una copia de los textos; al final, lo que cambió es el plan.
  const w: TablaPlano = { ...t, filas: t.filas.map((f) => ({ ...f, celdas: f.celdas.map((c) => ({ ...c })) })) }
  const motivo = new Map<string, Motivo>()
  const clave = (i: number, k: number) => `${i}:${k}`
  const poner = (i: number, k: number, texto: string, m: Motivo) => {
    const c = t.filas[i].celdas[k]
    if (m === 'formato' && !c.simple) return
    if (w.filas[i].celdas[k].texto === texto) return
    w.filas[i].celdas[k].texto = texto
    motivo.set(clave(i, k), m)
  }
  const conEncabezado = Boolean(t.filas[0]?.encabezado)
  // 0. Las fórmulas: la que tenía la celda, una nueva («=…» escrito en ella) o ninguna (se escribió otra cosa encima).
  const formulas = new Map<string, string>()
  const formulaNueva = new Map<string, string>()
  t.filas.forEach((f, i) => f.celdas.forEach((c, k) => {
    const libre = fuera(i, k)
    if (c.formula) {
      const tocada = libre && c.calculado !== undefined && c.texto !== c.calculado
      if (tocada && esFormula(c.texto)) { formulas.set(clave(i, k), c.texto.trim()); formulaNueva.set(clave(i, k), c.texto.trim()) }
      else if (tocada) formulaNueva.set(clave(i, k), '')
      else formulas.set(clave(i, k), c.formula)
    } else if (libre && c.simple && esFormula(c.texto)) {
      formulas.set(clave(i, k), c.texto.trim())
      formulaNueva.set(clave(i, k), c.texto.trim())
    }
  }))
  // 1. Número de orden.
  if (t.numerar) {
    if (conEncabezado) {
      const k = celdaEn(cols[0], t.filas[0], 0)
      if (k >= 0 && !t.filas[0].celdas[k].texto.trim()) poner(0, k, 'N.°', 'encabezado')
    }
    let n = 0
    t.filas.forEach((f, i) => {
      if ((i === 0 && conEncabezado) || f.tipo) return
      n++
      const k = celdaEn(cols[i], f, 0)
      if (k >= 0 && !formulas.has(clave(i, k))) poner(i, k, String(n), 'numero')
    })
  }
  // 2. Formato de las celdas de datos (no las de fórmula: su resultado ya sale con formato).
  for (let col = 0; col < ncols; col++) {
    const formato = t.columnas[col]?.formato ?? ''
    if (!formato || formato === 'texto' || (t.numerar && col === 0)) continue
    for (const { f, i } of filasDeDatos(t)) {
      const k = celdaEn(cols[i], f, col)
      if (k < 0 || !fuera(i, k) || formulas.has(clave(i, k))) continue
      const nuevo = normalizar(f.celdas[k].texto, formato)
      if (nuevo !== null) poner(i, k, nuevo, 'formato')
    }
  }
  // 3. Fórmulas, subtotales y totales, y otra vez fórmulas (una fórmula puede usar el total, y el total la fórmula).
  const datos = filasDeDatos(t).map(({ i }) => i)
  const calcularFormulas = () => {
    const memo = new Map<string, Valor | ErrorFormula>()
    const pila = new Set<string>()
    const celdaDe = (f: number, c: number) => { if (f < 0 || f >= w.filas.length) return -1; return cols[f].indexOf(c) }
    const valorDe = (f: number, c: number): Valor | ErrorFormula | undefined => {
      const k = celdaDe(f, c)
      if (k < 0) return f < w.filas.length && c < ncols ? undefined : undefined
      const id = clave(f, k)
      const formula = formulas.get(id)
      if (formula !== undefined) {
        if (memo.has(id)) return memo.get(id)
        if (pila.has(id)) return '#CICLO!'
        pila.add(id)
        const r = evaluar(formula, { valor: valorDe, filasDeDatos: datos.filter((x) => x !== f), filas: w.filas.length, columnas: ncols })
        pila.delete(id)
        memo.set(id, r)
        return r
      }
      const s = w.filas[f].celdas[k].texto
      if (sinDato(s)) return s.trim() ? undefined : undefined
      const n = leerNumero(s)
      return n ? n.valor : s.trim()
    }
    for (const id of formulas.keys()) {
      const [i, k] = id.split(':').map(Number)
      const r = valorDe(i, cols[i][k]) as Valor | ErrorFormula
      if (fuera(i, k)) poner(i, k, escribirValor(r, t.columnas[cols[i][k]]?.formato ?? ''), 'formula')
    }
  }
  const sumar = () => {
    if (!t.filas.some((f) => f.tipo)) return
    for (let col = 0; col < ncols; col++) {
      const suma = sumaDeColumna(w, col, cols)
      if (!suma.sumar) continue
      let grupo = 0
      let total = 0
      w.filas.forEach((f, i) => {
        if (i === 0 && conEncabezado) return
        const k = celdaEn(cols[i], f, col)
        if (!f.tipo) {
          const n = k >= 0 ? leerNumero(f.celdas[k].texto) : null
          if (n) { grupo += n.valor; total += n.valor }
          return
        }
        const valor = redondear(f.tipo === 'total' ? total : grupo)
        if (f.tipo === 'subtotal') grupo = 0
        if (k >= 0 && !formulas.has(clave(i, k))) poner(i, k, formatear(valor, suma.formato, suma.decimales, suma.miles), 'suma')
      })
    }
  }
  if (formulas.size) calcularFormulas()
  sumar()
  if (formulas.size) calcularFormulas()
  // El plan: cada celda que cambió de texto o de fórmula, en orden.
  const cambios: Cambio[] = []
  t.filas.forEach((f, i) => f.celdas.forEach((c, k) => {
    const id = clave(i, k)
    const texto = w.filas[i].celdas[k].texto
    const nueva = formulaNueva.get(id)
    const conFormula = formulas.has(id) && nueva !== ''
    if (texto === c.texto && nueva === undefined && !(conFormula && c.calculado !== texto)) return
    const cambio: Cambio = { fila: i, celda: k, texto, motivo: motivo.get(id) ?? (nueva !== undefined ? 'formula' : 'formula') }
    if (nueva !== undefined) cambio.formula = nueva
    if (conFormula) cambio.calculado = texto
    if (nueva === '') cambio.calculado = ''
    cambios.push(cambio)
  }))
  return cambios
}

/** Clave para ordenar una celda: número, fecha (aaaammdd) o texto. */
export function claveOrden(texto: string): { tipo: 0 | 1 | 2; n: number; s: string } {
  if (sinDato(texto)) return { tipo: 2, n: 0, s: '' }
  const f = leerFecha(texto)
  if (f) { const [d, m, a] = f.split('/'); return { tipo: 0, n: Number(a + m + d), s: '' } }
  const n = leerNumero(texto)
  if (n) return { tipo: 0, n: n.valor, s: '' }
  return { tipo: 1, n: 0, s: texto.trim() }
}

/** Compara dos celdas para ordenar (las vacías, siempre al final). */
export function compararCeldas(a: string, b: string, ascendente = true): number {
  const x = claveOrden(a)
  const y = claveOrden(b)
  if (x.tipo === 2 || y.tipo === 2) return x.tipo === y.tipo ? 0 : x.tipo === 2 ? 1 : -1
  let r: number
  if (x.tipo === 0 && y.tipo === 0) r = x.n - y.n
  else if (x.tipo !== y.tipo) r = x.tipo - y.tipo
  else r = x.s.localeCompare(y.s, 'es', { numeric: true, sensitivity: 'base' })
  return ascendente ? r : -r
}

export type Mayusculas = 'mayusculas' | 'minusculas' | 'oracion' | 'titulo'

const MENORES = new Set(['a', 'al', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'o', 'u', 'y', 'e', 'por', 'para', 'con', 'sin', 'su', 'sus', 'un', 'una'])

/** Cambia mayúsculas y minúsculas. `inicio`: el tramo empieza una oración (para «Tipo oración» y «Tipo título»). */
export function cambiarCaja(texto: string, modo: Mayusculas, inicio = true): string {
  if (modo === 'mayusculas') return texto.toLocaleUpperCase('es')
  if (modo === 'minusculas') return texto.toLocaleLowerCase('es')
  const bajo = texto.toLocaleLowerCase('es')
  if (modo === 'oracion') {
    let primero = inicio
    return bajo.replace(/\p{L}|[.!?]\s+/gu, (ch) => {
      if (/[.!?]/.test(ch)) { primero = true; return ch }
      if (primero) { primero = false; return ch.toLocaleUpperCase('es') }
      return ch
    })
  }
  let k = 0
  return bajo.replace(/\p{L}[\p{L}\p{M}'’]*/gu, (w) => {
    const menor = !(k === 0 && inicio) && MENORES.has(w)
    k++
    return menor ? w : w.charAt(0).toLocaleUpperCase('es') + w.slice(1)
  })
}

/** ¿La columna 0 ya es un número de orden escrito a mano? (encabezado «N.°» o «Ítem» y filas 1, 2, 3… o vacías). */
export function esNumeracionManual(t: TablaPlano): boolean {
  const cols = columnasDe(t.filas)
  const conEncabezado = Boolean(t.filas[0]?.encabezado)
  if (conEncabezado) {
    const k = celdaEn(cols[0], t.filas[0], 0)
    if (k < 0 || !NUMERO_DE_ORDEN.test(sinTildes(t.filas[0].celdas[k].texto)) && !/^\s*item\s*$/.test(sinTildes(t.filas[0].celdas[k].texto))) return false
  }
  let n = 0
  let alguno = false
  for (const { f, i } of filasDeDatos(t)) {
    n++
    const k = celdaEn(cols[i], f, 0)
    if (k < 0) return false
    const s = f.celdas[k].texto.trim().replace(/[.)°º]$/, '')
    if (!s) continue
    if (s !== String(n)) return false
    alguno = true
  }
  return alguno || conEncabezado
}

// --- Revisar la tabla (2026-11-12) ---------------------------------------------------------------------------------
// Lo que se le escapa a quien arma un cuadro a mano: un CUI repetido (el oficio de los 33 CUI llevaba dos), celdas
// vacías, texto en una columna de cifras, errores de fórmula. Determinista, sin IA: solo mira la tabla.
export type Hallazgo = { fila: number; col: number; tipo: 'repetido' | 'vacio' | 'texto' | 'error'; mensaje: string }

export function revisar(t: TablaPlano): Hallazgo[] {
  const cols = columnasDe(t.filas)
  const ncols = Math.max(0, ...t.filas.map((f, i) => f.celdas.reduce((s, c, k) => Math.max(s, cols[i][k] + c.colspan), 0)))
  const datos = filasDeDatos(t)
  const encabezado = (col: number) => {
    if (!t.filas[0]?.encabezado) return ''
    const k = cols[0].indexOf(col)
    return k >= 0 ? t.filas[0].celdas[k].texto.trim() : ''
  }
  const nombre = (col: number) => encabezado(col) || `columna ${String.fromCharCode(65 + (col % 26))}`
  const out: Hallazgo[] = []
  for (let col = 0; col < ncols; col++) {
    if (t.numerar && col === 0) continue
    const celdas = datos.map(({ f, i }) => { const k = celdaEn(cols[i], f, col); return { i, texto: k >= 0 ? f.celdas[k].texto.trim() : null } }).filter((c) => c.texto !== null) as { i: number; texto: string }[]
    // Repetidos: en una columna de códigos (CUI, SNIP, DNI…), cualquier repetición; en otra, solo si toda la fila se repite.
    if (esEncabezadoDeCodigo(encabezado(col)) && !NUMERO_DE_ORDEN.test(sinTildes(encabezado(col)))) {
      const vistos = new Map<string, number>()
      for (const c of celdas) {
        if (!c.texto || sinDato(c.texto)) continue
        const previo = vistos.get(c.texto)
        if (previo !== undefined) out.push({ fila: c.i, col, tipo: 'repetido', mensaje: `${nombre(col)} ${c.texto} repetido: ya está en la fila ${previo + 1}.` })
        else vistos.set(c.texto, c.i)
      }
    }
    const llenas = celdas.filter((c) => c.texto && !sinDato(c.texto))
    const cifras = llenas.filter((c) => leerNumero(c.texto))
    if (llenas.length >= 3 && cifras.length / llenas.length >= 0.6 && cifras.length < llenas.length)
      for (const c of llenas) if (!leerNumero(c.texto) && !c.texto.startsWith('#')) out.push({ fila: c.i, col, tipo: 'texto', mensaje: `«${c.texto}» en ${nombre(col)}, una columna de cifras.` })
    if (llenas.length >= Math.max(2, celdas.length / 2))
      for (const c of celdas) if (!c.texto) out.push({ fila: c.i, col, tipo: 'vacio', mensaje: `${nombre(col)} vacía.` })
  }
  t.filas.forEach((f, i) => f.celdas.forEach((c, k) => {
    if (/^#(REF!|DIV\/0!|VALOR!|NOMBRE\?|CICLO!|ERROR!)$/.test(c.texto.trim())) out.push({ fila: i, col: cols[i][k], tipo: 'error', mensaje: `Fórmula con error ${c.texto.trim()}${c.formula ? ` (${c.formula})` : ''}.` })
  }))
  // Filas enteras repetidas (sin contar el número de orden).
  const vistas = new Map<string, number>()
  for (const { f, i } of datos) {
    const clave = f.celdas.filter((_c, k) => !(t.numerar && cols[i][k] === 0)).map((c) => c.texto.trim().toLowerCase()).join('|')
    if (!clave.replace(/\|/g, '')) continue
    const previo = vistas.get(clave)
    if (previo !== undefined) out.push({ fila: i, col: t.numerar ? 1 : 0, tipo: 'repetido', mensaje: `La fila ${i + 1} repite la fila ${previo + 1}.` })
    else vistas.set(clave, i)
  }
  return out.sort((a, b) => a.fila - b.fila || a.col - b.col)
}
