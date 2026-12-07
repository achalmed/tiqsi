// comandosTabla — lo que se hace con una tabla como en una hoja de cálculo (2026-11-12): numerar filas, fila de total y
// subtotales, formato y ancho de una columna, ordenar por una columna, insertar o borrar filas y columnas en bloque,
// duplicar o mover una fila, mayúsculas y minúsculas. Cada orden actúa sobre la tabla donde está el cursor y devuelve
// un texto si no pudo (para avisarlo), o null si lo hizo. Lo que se calcula (números, sumas) lo escribe HojaAutomatica.
import type { Editor } from '@tiptap/core'
import { Fragment, type Node as NodoPM } from '@tiptap/pm/model'
import type { Transaction } from '@tiptap/pm/state'
import { CellSelection, TableMap, addColumn, addRow, cellAround, removeColumn, removeRow, selectedRect, isInTable } from '@tiptap/pm/tables'
import { ANCHO_REFERENCIA, cambiarCaja, compararCeldas, escribirNumero, esNumeracionManual, formatear, leerFecha, leerNumero, type Formato, type Mayusculas, type Sumar, type TipoFila } from './hoja.ts'
import { planoDe } from './TablaHoja.ts'
import { desplazar, esFormula, trasladar } from './formulas.ts'

type Rect = { map: TableMap; tableStart: number; table: NodoPM; left: number; right: number; top: number; bottom: number }

/** La tabla del cursor: su posición, su mapa y la fila y la columna de la celda. */
export function tablaDelCursor(editor: Editor): (Rect & { pos: number }) | null {
  const { state } = editor
  if (!isInTable(state)) return null
  const r = selectedRect(state) as Rect
  return { ...r, pos: r.tableStart - 1 }
}

/** El rectángulo de la tabla en `pos` tal como está en `tr` (tras otros cambios del mismo paso). */
function rectEn(tr: Transaction, pos: number, fila = 0, col = 0): Rect {
  const table = tr.doc.nodeAt(pos)!
  const map = TableMap.get(table)
  return { map, tableStart: pos + 1, table, left: col, right: col + 1, top: fila, bottom: fila + 1 }
}

/** Posición de la fila `i` de la tabla en `pos`. */
function posFila(tr: Transaction, pos: number, i: number): number {
  const tabla = tr.doc.nodeAt(pos)!
  let p = pos + 1
  for (let k = 0; k < i; k++) p += tabla.child(k).nodeSize
  return p
}

function ponerTablaAttrs(tr: Transaction, pos: number, attrs: Record<string, unknown>) {
  const tabla = tr.doc.nodeAt(pos)!
  tr.setNodeMarkup(pos, undefined, { ...tabla.attrs, ...attrs })
}

/** Corre las referencias de las fórmulas de la tabla tras insertar (delta > 0) o eliminar (delta < 0) filas o
 *  columnas en `desde` (formulas.desplazar). Se llama con la tabla ya cambiada en `tr`. */
function ajustarFormulas(tr: Transaction, pos: number, eje: 'fila' | 'col', desde: number, delta: number) {
  const tabla = tr.doc.nodeAt(pos)
  if (!tabla) return
  tabla.descendants((n, p) => {
    if (n.attrs.formula) {
      const nueva = desplazar(String(n.attrs.formula), eje, desde, delta)
      if (nueva !== n.attrs.formula) tr.setNodeMarkup(pos + 1 + p, undefined, { ...n.attrs, formula: nueva })
    }
    return n.type.name !== 'paragraph'
  })
}

/** Escribe un texto en la celda `col` de la fila `i` (para el rótulo «Total» o «Subtotal»). */
function rotular(tr: Transaction, pos: number, i: number, col: number, texto: string) {
  const r = rectEn(tr, pos)
  const rel = r.map.map[i * r.map.width + Math.min(col, r.map.width - 1)]
  const p = pos + 1 + rel
  const celda = tr.doc.nodeAt(p)
  if (!celda || celda.textContent.trim()) return
  const schema = tr.doc.type.schema
  tr.replaceWith(p + 1, p + celda.nodeSize - 1, schema.nodes.paragraph.create(null, schema.text(texto)))
}

const conRowspan = (tabla: NodoPM) => {
  let hay = false
  tabla.descendants((n) => { if (Number(n.attrs.rowspan) > 1) hay = true; return !hay && n.type.name !== 'paragraph' })
  return hay
}

/** Numerar las filas: enciende (añade la columna «N.°», o adopta la que ya estaba escrita a mano) o apaga (la quita). */
export function alternarNumeracion(editor: Editor): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  if (t.table.attrs.numerar) {
    if (t.map.width < 2) return 'La tabla quedaría sin columnas.'
    removeColumn(tr, rectEn(tr, t.pos), 0)
    ponerTablaAttrs(tr, t.pos, { numerar: false })
    ajustarFormulas(tr, t.pos, 'col', 0, -1)
  } else {
    if (!esNumeracionManual(planoDe(t.table, t.pos).plano)) { addColumn(tr, rectEn(tr, t.pos), 0); ajustarFormulas(tr, t.pos, 'col', 0, 1) }
    ponerTablaAttrs(tr, t.pos, { numerar: true })
  }
  editor.view.dispatch(tr)
  return null
}

export const tieneTotal = (tabla: NodoPM) => tabla.lastChild?.attrs.tipo === 'total'

/** La fila de total al final: la añade (con el rótulo «Total») o la quita. */
export function alternarTotal(editor: Editor): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  if (tieneTotal(t.table)) {
    if (t.map.height < 2) return 'La tabla quedaría sin filas.'
    removeRow(tr, rectEn(tr, t.pos), t.map.height - 1)
    ajustarFormulas(tr, t.pos, 'fila', t.map.height - 1, -1)
  } else {
    addRow(tr, rectEn(tr, t.pos), t.map.height)
    const p = posFila(tr, t.pos, t.map.height)
    tr.setNodeMarkup(p, undefined, { ...tr.doc.nodeAt(p)!.attrs, tipo: 'total' })
    rotular(tr, t.pos, t.map.height, t.table.attrs.numerar ? 1 : 0, 'Total')
  }
  editor.view.dispatch(tr)
  return null
}

/** Un subtotal debajo de la fila del cursor: suma las filas desde el subtotal anterior. */
export function insertarSubtotal(editor: Editor): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  const fila = t.bottom
  addRow(tr, rectEn(tr, t.pos), fila)
  const p = posFila(tr, t.pos, fila)
  tr.setNodeMarkup(p, undefined, { ...tr.doc.nodeAt(p)!.attrs, tipo: 'subtotal' })
  rotular(tr, t.pos, fila, t.table.attrs.numerar ? 1 : 0, 'Subtotal')
  ajustarFormulas(tr, t.pos, 'fila', fila, 1)
  editor.view.dispatch(tr)
  return null
}

/** El tipo de la fila del cursor ('' la vuelve una fila de datos). */
export function tipoDeFila(editor: Editor): TipoFila {
  const t = tablaDelCursor(editor)
  return t ? ((t.table.child(t.top).attrs.tipo as TipoFila) || '') : ''
}

export function ponerTipoDeFila(editor: Editor, tipo: TipoFila): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  const p = posFila(tr, t.pos, t.top)
  tr.setNodeMarkup(p, undefined, { ...tr.doc.nodeAt(p)!.attrs, tipo })
  editor.view.dispatch(tr)
  return null
}

export type PropiedadesColumna = { formato: Formato; sumar: Sumar; ancho: number | null }

/** Lo que rige la columna del cursor (de su celda en la primera fila). */
export function propiedadesColumna(editor: Editor): (PropiedadesColumna & { columna: number; encabezado: string }) | null {
  const t = tablaDelCursor(editor)
  if (!t) return null
  const rel = t.map.map[t.left]
  const celda = t.table.nodeAt(rel)!
  const colwidth = (celda.attrs.colwidth as number[] | null)?.[t.left - t.map.colCount(rel)]
  return {
    columna: t.left,
    encabezado: celda.textContent,
    formato: (celda.attrs.formato as Formato) || '',
    sumar: (celda.attrs.sumar as Sumar) || '',
    ancho: colwidth ? Math.round((colwidth / ANCHO_REFERENCIA) * 100) : null,
  }
}

/** Formato, suma y ancho (en % del total; null = automático) de la columna del cursor. */
export function ponerPropiedadesColumna(editor: Editor, p: PropiedadesColumna): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  const col = t.left
  const vistas = new Set<number>()
  for (let fila = 0; fila < t.map.height; fila++) {
    const rel = t.map.map[fila * t.map.width + col]
    if (vistas.has(rel)) continue
    vistas.add(rel)
    const celda = t.table.nodeAt(rel)!
    const attrs: Record<string, unknown> = { ...celda.attrs }
    if (fila === 0) { attrs.formato = p.formato; attrs.sumar = p.sumar }
    const span = Number(celda.attrs.colspan) || 1
    if (span === 1) attrs.colwidth = p.ancho ? [Math.round((Math.min(90, Math.max(3, p.ancho)) / 100) * ANCHO_REFERENCIA)] : null
    // Texto o fecha: vuelve a la izquierda lo que la hoja había alineado a la derecha.
    if ((p.formato === 'texto' || p.formato === 'fecha') && attrs.align === 'right') attrs.align = 'left'
    tr.setNodeMarkup(t.tableStart + rel, undefined, attrs)
  }
  editor.view.dispatch(tr)
  return null
}

/** Las filas que se mueven al ordenar: los tramos de filas de datos entre el encabezado, los subtotales y el total. */
function tramos(tabla: NodoPM): number[][] {
  const salida: number[][] = []
  let actual: number[] = []
  const encabezado = (() => { let todas = tabla.firstChild!.childCount > 0; tabla.firstChild!.forEach((c) => { if (c.type.name !== 'tableHeader') todas = false }); return todas })()
  tabla.forEach((f, _o, i) => {
    if ((i === 0 && encabezado) || f.attrs.tipo) { if (actual.length) salida.push(actual); actual = []; return }
    actual.push(i)
  })
  if (actual.length) salida.push(actual)
  return salida
}

/** Reordena las filas de la tabla del cursor: `orden` da, para cada fila, la que va en su lugar. */
function reordenar(editor: Editor, t: Rect & { pos: number }, orden: number[]) {
  const filas: NodoPM[] = orden.map((i) => t.table.child(i))
  // Lo que rige las columnas vive en la primera fila: si se movió, pasa a la nueva primera.
  if (orden[0] !== 0 && filas[0].childCount === t.table.child(0).childCount) {
    const vieja = t.table.child(0)
    const pasar = (de: NodoPM, a: NodoPM, conHoja: boolean) =>
      a.type.create(a.attrs, Fragment.from(a.content.content.map((c, k) => c.type.create({ ...c.attrs, formato: conHoja ? de.child(k).attrs.formato : '', sumar: conHoja ? de.child(k).attrs.sumar : '' }, c.content, c.marks))))
    const nueva = filas[0]
    filas[0] = pasar(vieja, nueva, true)
    const dondeVieja = orden.indexOf(0)
    filas[dondeVieja] = pasar(vieja, vieja, false)
  }
  const tr = editor.state.tr.replaceWith(t.tableStart, t.tableStart + t.table.content.size, Fragment.from(filas))
  editor.view.dispatch(tr)
}

/** Ordena por la columna del cursor (cifras como cifras, fechas como fechas, texto con tildes; vacías al final).
 *  Ordena cada tramo entre subtotales por separado; el encabezado y los totales no se mueven. */
export function ordenarPorColumna(editor: Editor, ascendente: boolean): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  if (conRowspan(t.table)) return 'No se puede ordenar una tabla con celdas combinadas hacia abajo: divídalas primero.'
  const col = t.left
  const texto = (i: number) => {
    const rel = t.map.map[i * t.map.width + col]
    return t.table.nodeAt(rel)?.textContent ?? ''
  }
  const orden = Array.from({ length: t.table.childCount }, (_, i) => i)
  for (const tramo of tramos(t.table)) {
    const ordenado = [...tramo].sort((a, b) => compararCeldas(texto(a), texto(b), ascendente) || a - b)
    tramo.forEach((pos, k) => { orden[pos] = ordenado[k] })
  }
  if (orden.every((v, i) => v === i)) return null
  reordenar(editor, t, orden)
  irACelda(editor, t.pos, 0, col)
  return null
}

/** Sube o baja la fila del cursor un lugar. */
export function moverFila(editor: Editor, paso: -1 | 1): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  if (conRowspan(t.table)) return 'No se puede mover una fila de una tabla con celdas combinadas hacia abajo.'
  const i = t.top
  const j = i + paso
  if (j < 0 || j >= t.table.childCount) return null
  const orden = Array.from({ length: t.table.childCount }, (_, k) => k)
  orden[i] = j
  orden[j] = i
  reordenar(editor, t, orden)
  irACelda(editor, t.pos, j, t.left)
  return null
}

/** Duplica la fila del cursor debajo de ella (como fila de datos). */
export function duplicarFila(editor: Editor): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  if (conRowspan(t.table)) return 'No se puede duplicar una fila de una tabla con celdas combinadas hacia abajo.'
  const fila = t.table.child(t.top)
  const tr = editor.state.tr
  const p = posFila(tr, t.pos, t.top) + fila.nodeSize
  const celdas = fila.content.content.map((c) => (c.type.name === 'tableHeader' ? editor.schema.nodes.tableCell.create({ ...c.attrs, formato: '', sumar: '' }, c.content) : c.type.create({ ...c.attrs, formato: '', sumar: '' }, c.content)))
  tr.insert(p, fila.type.create({ ...fila.attrs, tipo: '', registro: '' }, celdas))
  ajustarFormulas(tr, t.pos, 'fila', t.top + 1, 1)
  editor.view.dispatch(tr)
  return null
}

/** Inserta `n` filas arriba o debajo de la fila del cursor. */
export function insertarFilas(editor: Editor, n: number, donde: 'arriba' | 'debajo'): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  const fila = donde === 'arriba' ? t.top : t.bottom
  const cuantas = Math.min(200, Math.max(1, n))
  for (let k = 0; k < cuantas; k++) addRow(tr, rectEn(tr, t.pos), fila)
  ajustarFormulas(tr, t.pos, 'fila', fila, cuantas)
  editor.view.dispatch(tr)
  return null
}

/** Inserta `n` columnas a la izquierda o a la derecha de la del cursor. */
export function insertarColumnas(editor: Editor, n: number, donde: 'izquierda' | 'derecha'): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const col = donde === 'izquierda' ? t.left : t.right
  if (t.table.attrs.numerar && col === 0) return 'La primera columna es la del número de orden: inserte a su derecha.'
  const tr = editor.state.tr
  // addColumn lleva sus posiciones por TODOS los pasos de `tr`: se le da siempre la tabla de antes (las columnas nuevas
  // caen una tras otra). addRow y removeRow/removeColumn, en cambio, quieren la tabla como va quedando (rectEn).
  const antes = rectEn(tr, t.pos)
  const cuantas = Math.min(30, Math.max(1, n))
  for (let k = 0; k < cuantas; k++) addColumn(tr, antes, col)
  ajustarFormulas(tr, t.pos, 'col', col, cuantas)
  editor.view.dispatch(tr)
  return null
}

/** Elimina `n` filas desde la del cursor hacia abajo (si serían todas, la tabla entera). */
export function eliminarFilas(editor: Editor, n: number): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const cuantas = Math.min(Math.max(1, n), t.map.height - t.top)
  if (cuantas >= t.map.height) { editor.chain().focus().deleteTable().run(); return null }
  const tr = editor.state.tr
  for (let k = 0; k < cuantas; k++) removeRow(tr, rectEn(tr, t.pos), t.top)
  ajustarFormulas(tr, t.pos, 'fila', t.top, -cuantas)
  editor.view.dispatch(tr)
  return null
}

/** Elimina `n` columnas desde la del cursor hacia la derecha. */
export function eliminarColumnas(editor: Editor, n: number): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const cuantas = Math.min(Math.max(1, n), t.map.width - t.left)
  if (cuantas >= t.map.width) { editor.chain().focus().deleteTable().run(); return null }
  const tr = editor.state.tr
  for (let k = 0; k < cuantas; k++) removeColumn(tr, rectEn(tr, t.pos), t.left)
  if (t.table.attrs.numerar && t.left === 0) ponerTablaAttrs(tr, t.pos, { numerar: false })
  ajustarFormulas(tr, t.pos, 'col', t.left, -cuantas)
  editor.view.dispatch(tr)
  return null
}

/** Elimina las filas de datos vacías (la numeración se rehace sola). Devuelve cuántas quitó en el aviso. */
export function eliminarFilasVacias(editor: Editor): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const numerar = Boolean(t.table.attrs.numerar)
  const vacias: number[] = []
  t.table.forEach((f, _o, i) => {
    if (i === 0 || f.attrs.tipo) return
    let texto = ''
    f.forEach((c, _p, k) => { if (!(numerar && k === 0)) texto += c.textContent })
    if (!texto.trim()) vacias.push(i)
  })
  if (!vacias.length) return 'No hay filas vacías.'
  if (vacias.length >= t.map.height) return 'La tabla quedaría sin filas.'
  const tr = editor.state.tr
  for (const i of vacias.reverse()) { removeRow(tr, rectEn(tr, t.pos), i); ajustarFormulas(tr, t.pos, 'fila', i, -1) }
  editor.view.dispatch(tr)
  return null
}

/** Las líneas de la tabla en el PDF: '' (las de siempre), 'filas' o 'cuadricula'. */
export function ponerLineas(editor: Editor, lineas: '' | 'filas' | 'cuadricula'): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  ponerTablaAttrs(tr, t.pos, { lineas })
  editor.view.dispatch(tr)
  return null
}

/** Mayúsculas, minúsculas, tipo oración o tipo título de la selección; sin selección dentro de una tabla, de la celda. */
export function cambiarMayusculas(editor: Editor, modo: Mayusculas): string | null {
  const { state } = editor
  let rangos = state.selection.ranges.map((r) => ({ desde: r.$from.pos, hasta: r.$to.pos }))
  if (state.selection.empty) {
    const $celda = cellAround(state.selection.$from)
    if (!$celda) return 'Seleccione el texto que quiere cambiar.'
    const celda = state.doc.nodeAt($celda.pos)!
    rangos = [{ desde: $celda.pos + 1, hasta: $celda.pos + celda.nodeSize - 1 }]
  }
  const tr = state.tr
  const cambios: { desde: number; hasta: number; nodo: NodoPM }[] = []
  for (const { desde, hasta } of rangos) {
    state.doc.nodesBetween(desde, hasta, (bloque, posBloque) => {
      if (!bloque.isTextblock) return true
      // El tramo del bloque dentro del rango, cambiado entero (para que «Tipo oración» vea los puntos) y repartido
      // de vuelta en sus textos (con sus marcas).
      const piezas: { desde: number; texto: string; nodo: NodoPM }[] = []
      bloque.forEach((h, off) => {
        if (!h.isText) return
        const a = posBloque + 1 + off
        const i = Math.max(desde, a)
        const f = Math.min(hasta, a + h.nodeSize)
        if (i < f) piezas.push({ desde: i, texto: h.text!.slice(i - a, f - a), nodo: h })
      })
      if (!piezas.length) return false
      const inicio = piezas[0].desde <= posBloque + 1 || /[.!?]\s*$/.test(state.doc.textBetween(posBloque + 1, piezas[0].desde))
      const junto = piezas.map((p) => p.texto).join('')
      const nuevo = cambiarCaja(junto, modo, inicio)
      let k = 0
      for (const p of piezas) {
        const parte = nuevo.length === junto.length ? nuevo.slice(k, k + p.texto.length) : cambiarCaja(p.texto, modo, k === 0 && inicio)
        k += p.texto.length
        if (parte !== p.texto) cambios.push({ desde: p.desde, hasta: p.desde + p.texto.length, nodo: state.schema.text(parte, p.nodo.marks) })
      }
      return false
    })
  }
  if (!cambios.length) return null
  cambios.sort((a, b) => b.desde - a.desde)
  for (const c of cambios) tr.replaceWith(c.desde, c.hasta, c.nodo)
  editor.view.dispatch(tr)
  return null
}

// --- Manipulación directa y datos (2026-11-12): lo que usan las manijas de la tabla y su barra ----------------------

/** La tabla en la posición `pos` como rectángulo (para las órdenes que no parten del cursor). */
function tablaEn(editor: Editor, pos: number): (Rect & { pos: number }) | null {
  const table = editor.state.doc.nodeAt(pos)
  if (!table || table.type.name !== 'table') return null
  return { map: TableMap.get(table), tableStart: pos + 1, table, left: 0, right: 1, top: 0, bottom: 1, pos }
}

/** Selecciona la fila `i` (o la columna `j`) entera, como al pulsar su número (o su letra). */
export function seleccionarFila(editor: Editor, pos: number, i: number) {
  const t = tablaEn(editor, pos)
  if (!t || i < 0 || i >= t.map.height) return
  const a = t.tableStart + t.map.map[i * t.map.width]
  const b = t.tableStart + t.map.map[i * t.map.width + t.map.width - 1]
  editor.view.dispatch(editor.state.tr.setSelection(CellSelection.rowSelection(editor.state.doc.resolve(a), editor.state.doc.resolve(b))))
  editor.view.focus()
}
export function seleccionarColumna(editor: Editor, pos: number, j: number) {
  const t = tablaEn(editor, pos)
  if (!t || j < 0 || j >= t.map.width) return
  const a = t.tableStart + t.map.map[j]
  const b = t.tableStart + t.map.map[(t.map.height - 1) * t.map.width + j]
  editor.view.dispatch(editor.state.tr.setSelection(CellSelection.colSelection(editor.state.doc.resolve(a), editor.state.doc.resolve(b))))
  editor.view.focus()
}

/** Selecciona un rango: las filas `a..b` enteras, las columnas `a..b` enteras, o la tabla entera (como al arrastrar sobre
 *  los números, sobre las letras, o pulsar la esquina). */
export function seleccionarRango(editor: Editor, pos: number, eje: 'filas' | 'columnas' | 'tabla', a = 0, b = 0) {
  const t = tablaEn(editor, pos)
  if (!t) return
  const w = t.map.width
  const h = t.map.height
  const [i0, i1] = eje === 'filas' ? [Math.min(a, b), Math.max(a, b)] : [0, h - 1]
  const [j0, j1] = eje === 'columnas' ? [Math.min(a, b), Math.max(a, b)] : [0, w - 1]
  if (i0 < 0 || i1 >= h || j0 < 0 || j1 >= w) return
  const doc = editor.state.doc
  const ancla = doc.resolve(t.tableStart + t.map.map[i0 * w + j0])
  const cabeza = doc.resolve(t.tableStart + t.map.map[i1 * w + j1])
  editor.view.dispatch(editor.state.tr.setSelection(new CellSelection(ancla, cabeza)))
  editor.view.focus()
}

/** Pone el cursor en la celda (fila `i`, columna `j`). */
export function irACelda(editor: Editor, pos: number, i: number, j: number) {
  const t = tablaEn(editor, pos)
  if (!t || i < 0 || j < 0 || i >= t.map.height || j >= t.map.width) return
  const p = t.tableStart + t.map.map[i * t.map.width + j]
  editor.chain().focus().setTextSelection(p + 2).scrollIntoView().run()
}

/** Lleva la fila `desde` al lugar `hasta` (arrastrando su número). */
export function moverFilaA(editor: Editor, pos: number, desde: number, hasta: number): string | null {
  const t = tablaEn(editor, pos)
  if (!t || desde === hasta) return null
  if (conRowspan(t.table)) return 'No se pueden mover filas de una tabla con celdas combinadas hacia abajo.'
  const orden = Array.from({ length: t.table.childCount }, (_, k) => k)
  const [x] = orden.splice(desde, 1)
  orden.splice(hasta, 0, x)
  reordenar(editor, t, orden)
  irACelda(editor, pos, hasta, 0)
  return null
}

/** Lleva la columna `desde` al lugar `hasta` (arrastrando su letra). */
export function moverColumnaA(editor: Editor, pos: number, desde: number, hasta: number): string | null {
  const t = tablaEn(editor, pos)
  if (!t || desde === hasta) return null
  let combinada = false
  t.table.descendants((n) => { if (Number(n.attrs.colspan) > 1 || Number(n.attrs.rowspan) > 1) combinada = true; return n.type.name === 'table' || n.type.name === 'tableRow' })
  if (combinada) return 'No se pueden mover columnas de una tabla con celdas combinadas: divídalas primero.'
  if (t.table.attrs.numerar && (desde === 0 || hasta === 0)) return 'La primera columna es la del número de orden: no se mueve.'
  const filas = t.table.content.content.map((f) => {
    const celdas = [...f.content.content]
    const [x] = celdas.splice(desde, 1)
    celdas.splice(hasta, 0, x)
    // Lo que rige la columna (formato, sumar) viaja con su celda de la primera fila: nada que hacer.
    return f.type.create(f.attrs, Fragment.from(celdas))
  })
  editor.view.dispatch(editor.state.tr.replaceWith(t.tableStart, t.tableStart + t.table.content.size, Fragment.from(filas)))
  irACelda(editor, pos, 0, hasta)
  return null
}

/** Los anchos de las columnas en px (al arrastrar el borde de una letra): se guardan en todas sus celdas (colwidth). */
export function ponerAnchos(editor: Editor, pos: number, anchos: number[]) {
  const t = tablaEn(editor, pos)
  if (!t) return
  const tr = editor.state.tr
  const vistas = new Set<number>()
  t.map.map.forEach((rel, idx) => {
    if (vistas.has(rel)) return
    vistas.add(rel)
    const celda = t.table.nodeAt(rel)!
    const col = idx % t.map.width
    const span = Number(celda.attrs.colspan) || 1
    tr.setNodeMarkup(t.tableStart + rel, undefined, { ...celda.attrs, colwidth: Array.from({ length: span }, (_, k) => Math.max(24, Math.round(anchos[col + k] ?? 80))) })
  })
  editor.view.dispatch(tr)
}

/** «Ajustar al contenido» (el PDF reparte según el texto) o «Distribuir uniformemente»: quita los anchos pedidos. */
export function repartirAnchos(editor: Editor, modo: 'contenido' | 'iguales'): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  t.table.descendants((n, p) => {
    if (n.attrs.colwidth) tr.setNodeMarkup(t.tableStart + p, undefined, { ...n.attrs, colwidth: null })
    return n.type.name === 'table' || n.type.name === 'tableRow'
  })
  ponerTablaAttrs(tr, t.pos, { anchos: modo === 'contenido' ? 'contenido' : '' })
  editor.view.dispatch(tr)
  return null
}

/** Atributos de la tabla del cursor (estilo, vertical, horizontal…). */
export function ponerAtributosTabla(editor: Editor, attrs: Record<string, unknown>): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  ponerTablaAttrs(tr, t.pos, attrs)
  editor.view.dispatch(tr)
  return null
}

/** Las celdas seleccionadas (o la del cursor): [posición absoluta, nodo]. */
function celdasSeleccionadas(editor: Editor): { pos: number; nodo: NodoPM }[] {
  const sel = editor.state.selection
  const out: { pos: number; nodo: NodoPM }[] = []
  if (sel instanceof CellSelection) sel.forEachCell((nodo, pos) => out.push({ pos, nodo }))
  else {
    const $c = cellAround(sel.$from)
    if ($c) out.push({ pos: $c.pos, nodo: editor.state.doc.nodeAt($c.pos)! })
  }
  return out
}

/** El fondo de las celdas seleccionadas ('' lo quita). */
export function ponerFondo(editor: Editor, fondo: string): string | null {
  const celdas = celdasSeleccionadas(editor)
  if (!celdas.length) return 'Ponga el cursor en la tabla.'
  const tr = editor.state.tr
  for (const c of celdas) tr.setNodeMarkup(c.pos, undefined, { ...c.nodo.attrs, fondo })
  editor.view.dispatch(tr)
  return null
}

/** La celda del cursor: su dirección («E12»), su fila y columna, y lo que muestra la barra de fórmulas. */
export function celdaActiva(editor: Editor): { pos: number; tabla: number; fila: number; col: number; contenido: string; formula: boolean } | null {
  const t = tablaDelCursor(editor)
  const $c = cellAround(editor.state.selection.$head)
  if (!t || !$c) return null
  const rel = $c.pos - t.tableStart
  const idx = t.map.map.indexOf(rel)
  if (idx < 0) return null
  const nodo = editor.state.doc.nodeAt($c.pos)!
  const formula = String(nodo.attrs.formula || '')
  return { pos: $c.pos, tabla: t.pos, fila: Math.floor(idx / t.map.width), col: idx % t.map.width, contenido: formula || nodo.textContent, formula: Boolean(formula) }
}

/** Lo escrito en la barra de fórmulas: «=…» es una fórmula; otra cosa, el texto de la celda (y quita la fórmula). */
export function escribirEnCelda(editor: Editor, posCelda: number, contenido: string) {
  const celda = editor.state.doc.nodeAt(posCelda)
  if (!celda) return
  const tr = editor.state.tr
  const formula = esFormula(contenido) ? contenido.trim() : ''
  tr.setNodeMarkup(posCelda, undefined, { ...celda.attrs, formula, calculado: null })
  const parrafo = celda.firstChild?.type.name === 'paragraph' ? celda.firstChild : null
  const marcas = parrafo?.firstChild?.isText ? parrafo.firstChild.marks : []
  const texto = formula ? '' : contenido
  tr.replaceWith(posCelda + 1, posCelda + celda.nodeSize - 1, editor.schema.nodes.paragraph.create(parrafo?.attrs ?? null, texto ? editor.schema.text(texto, marcas) : null))
  editor.view.dispatch(tr)
}

/** El siguiente valor de una serie (rellenar): cifras con su paso, fechas por días, «Ítem 3» → «Ítem 4»; lo demás se copia. */
function serie(valores: string[], k: number): string {
  const ultimo = valores[valores.length - 1] ?? ''
  const nums = valores.map((v) => leerNumero(v))
  if (nums.every(Boolean) && nums.length) {
    const paso = nums.length > 1 ? nums[nums.length - 1]!.valor - nums[nums.length - 2]!.valor : nums[0]!.entero ? 1 : 0
    const n = nums[nums.length - 1]!
    const v = n.valor + paso * (k + 1)
    const formato: Formato = n.moneda ? 'moneda' : n.porcentaje ? 'porcentaje' : n.miles ? 'numero' : ''
    return formato ? formatear(v, formato, n.decimales, n.miles) : escribirNumero(v, n.decimales, false)
  }
  const f = leerFecha(ultimo)
  if (f) {
    const [d, m, a] = f.split('/').map(Number)
    const fecha = new Date(Date.UTC(a, m - 1, d + k + 1))
    return `${String(fecha.getUTCDate()).padStart(2, '0')}/${String(fecha.getUTCMonth() + 1).padStart(2, '0')}/${fecha.getUTCFullYear()}`
  }
  const r = /^(.*?)(\d+)(\D*)$/.exec(ultimo)
  if (r && valores.length === 1) return `${r[1]}${Number(r[2]) + k + 1}${r[3]}`
  return valores[k % valores.length]
}

/** Rellena hacia abajo (el controlador de la esquina, o «Rellenar»): desde las filas `arriba..abajo` (las de origen) hasta la
 *  fila `hasta`, en las columnas `izq..der`. Las fórmulas se copian corriendo sus referencias. */
export function rellenar(editor: Editor, pos: number, origen: { arriba: number; abajo: number; izq: number; der: number }, hasta: number): string | null {
  const t = tablaEn(editor, pos)
  if (!t) return null
  if (hasta <= origen.abajo) return null
  const tr = editor.state.tr
  for (let col = origen.izq; col <= origen.der; col++) {
    const valores: string[] = []
    const formulas: string[] = []
    for (let f = origen.arriba; f <= origen.abajo; f++) {
      const celda = t.table.nodeAt(t.map.map[f * t.map.width + col])!
      valores.push(celda.textContent)
      formulas.push(String(celda.attrs.formula || ''))
    }
    for (let f = origen.abajo + 1; f <= Math.min(hasta, t.map.height - 1); f++) {
      const k = f - origen.abajo - 1
      const rel = t.map.map[f * t.map.width + col]
      const p = tr.mapping.map(t.tableStart + rel)
      const celda = tr.doc.nodeAt(p)
      if (!celda || t.table.child(f).attrs.tipo) continue
      const base = (k % formulas.length)
      const formula = formulas[base] ? trasladar(formulas[base], f - (origen.arriba + base), 0) : ''
      const texto = formula ? '' : serie(valores, k)
      tr.setNodeMarkup(p, undefined, { ...celda.attrs, formula, calculado: null })
      const parrafo = celda.firstChild?.type.name === 'paragraph' ? celda.firstChild : null
      tr.replaceWith(p + 1, p + celda.nodeSize - 1, editor.schema.nodes.paragraph.create(parrafo?.attrs ?? null, texto ? editor.schema.text(texto) : null))
    }
  }
  editor.view.dispatch(tr)
  return null
}

/** «Rellenar hacia abajo» desde el menú: la primera fila de la selección (o de la columna) hasta la última seleccionada. */
export function rellenarSeleccion(editor: Editor): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  if (t.bottom - t.top < 2) return 'Seleccione varias celdas de una columna (la primera, o las primeras, son el modelo).'
  return rellenar(editor, t.pos, { arriba: t.top, abajo: t.top, izq: t.left, der: t.right - 1 }, t.bottom - 1)
}

/** Elimina las filas de datos cuyo valor en la columna del cursor ya apareció antes (queda la primera). */
export function eliminarDuplicados(editor: Editor): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  if (conRowspan(t.table)) return 'No se puede con celdas combinadas hacia abajo.'
  const vistos = new Set<string>()
  const quitar: number[] = []
  const encabezado = (() => { let todas = true; t.table.firstChild!.forEach((c) => { if (c.type.name !== 'tableHeader') todas = false }); return todas })()
  t.table.forEach((f, _o, i) => {
    if ((i === 0 && encabezado) || f.attrs.tipo) return
    const v = (t.table.nodeAt(t.map.map[i * t.map.width + t.left])?.textContent ?? '').trim().toLowerCase()
    if (!v) return
    if (vistos.has(v)) quitar.push(i)
    else vistos.add(v)
  })
  if (!quitar.length) return 'No hay valores repetidos en esta columna.'
  const tr = editor.state.tr
  for (const i of quitar.reverse()) { removeRow(tr, rectEn(tr, t.pos), i); ajustarFormulas(tr, t.pos, 'fila', i, -1) }
  editor.view.dispatch(tr)
  return `Se quitaron ${quitar.length} fila${quitar.length === 1 ? '' : 's'} repetida${quitar.length === 1 ? '' : 's'}.`
}

/** La tabla del cursor como datos (para exportar a CSV o Excel, o copiar). */
export function datosDeTabla(editor: Editor): { cabecera: string[]; filas: string[][]; titulo: string } | null {
  const t = tablaDelCursor(editor)
  if (!t) return null
  const filas: string[][] = []
  for (let i = 0; i < t.map.height; i++) {
    const fila: string[] = []
    for (let j = 0; j < t.map.width; j++) fila.push(t.table.nodeAt(t.map.map[i * t.map.width + j])?.textContent ?? '')
    filas.push(fila)
  }
  const [cabecera, ...resto] = filas
  return { cabecera, filas: resto, titulo: String(t.table.attrs.titulo || '') }
}

/** Una tabla nueva a partir de filas de texto (importar CSV, convertir texto en tabla). La primera fila, encabezado. */
function nodoTabla(editor: Editor, filas: string[][]): NodoPM {
  const s = editor.schema
  const ancho = Math.max(1, ...filas.map((f) => f.length))
  const celda = (texto: string, enc: boolean) =>
    (enc ? s.nodes.tableHeader : s.nodes.tableCell).create(null, s.nodes.paragraph.create(null, texto ? s.text(texto) : null))
  return s.nodes.table.create(null, filas.map((f, i) => s.nodes.tableRow.create(null, Array.from({ length: ancho }, (_, j) => celda((f[j] ?? '').trim(), i === 0)))))
}

/** Lee un CSV (separado por «;», «,» o tabulaciones; con comillas) en filas. */
export function leerCsv(texto: string): string[][] {
  const limpio = texto.replace(/^﻿/, '')
  const primera = limpio.split(/\r?\n/, 1)[0] ?? ''
  const sep = ['\t', ';', ','].map((c) => [c, primera.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const filas: string[][] = []
  let fila: string[] = []
  let campo = ''
  let comillas = false
  for (let i = 0; i < limpio.length; i++) {
    const ch = limpio[i]
    if (comillas) {
      if (ch === '"' && limpio[i + 1] === '"') { campo += '"'; i++ } else if (ch === '"') comillas = false
      else campo += ch
    } else if (ch === '"') comillas = true
    else if (ch === sep) { fila.push(campo); campo = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && limpio[i + 1] === '\n') i++
      fila.push(campo); campo = ''
      if (fila.some((c) => c.trim())) filas.push(fila)
      fila = []
    } else campo += ch
  }
  fila.push(campo)
  if (fila.some((c) => c.trim())) filas.push(fila)
  return filas
}

/** Inserta una tabla con esas filas donde está el cursor (fuera de una tabla). */
export function insertarTablaDeFilas(editor: Editor, filas: string[][]): string | null {
  if (!filas.length) return 'El archivo no tiene filas.'
  if (filas.length > 2000) return 'Son más de 2000 filas: demasiado para un documento.'
  editor.chain().focus().insertContent(nodoTabla(editor, filas).toJSON()).run()
  return null
}

/** «Convertir texto en tabla»: los párrafos seleccionados, partidos por tabulación, «;» o «|», pasan a ser una tabla. */
export function textoATabla(editor: Editor): string | null {
  const { from, to } = editor.state.selection
  const lineas: string[] = []
  editor.state.doc.nodesBetween(from, to, (n) => { if (n.isTextblock) { lineas.push(n.textContent); return false } return true })
  const llenas = lineas.filter((l) => l.trim())
  if (llenas.length < 1) return 'Seleccione los párrafos que serán las filas (las columnas, separadas con tabulación, «;» o «|»).'
  const sep = ['\t', '|', ';'].find((c) => llenas.every((l) => l.includes(c))) ?? (llenas.every((l) => / {2,}/.test(l)) ? 'espacios' : null)
  if (!sep) return 'No encontré un separador común (tabulación, «|», «;» o dos espacios) en todas las líneas.'
  const filas = llenas.map((l) => (sep === 'espacios' ? l.trim().split(/ {2,}/) : l.split(sep).map((c) => c.trim())).filter((c, i, a) => !(sep === '|' && !c && (i === 0 || i === a.length - 1))))
  const $a = editor.state.doc.resolve(from)
  const $b = editor.state.doc.resolve(to)
  const desde = $a.before(1)
  const hasta = $b.after(1)
  editor.view.dispatch(editor.state.tr.replaceWith(desde, hasta, nodoTabla(editor, filas)))
  return null
}

/** «Convertir tabla en texto»: cada fila, un párrafo con sus celdas separadas por tabulaciones. */
export function tablaATexto(editor: Editor): string | null {
  const t = tablaDelCursor(editor)
  if (!t) return 'Ponga el cursor en la tabla.'
  const s = editor.schema
  const parrafos = t.table.content.content.map((f) => {
    const celdas: string[] = []
    f.forEach((c) => celdas.push(c.textContent))
    return s.nodes.paragraph.create(null, celdas.join('\t') ? s.text(celdas.join('\t')) : null)
  })
  editor.view.dispatch(editor.state.tr.replaceWith(t.pos, t.pos + t.table.nodeSize, parrafos))
  return null
}
