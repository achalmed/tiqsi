// TablaHoja — las tablas del editor como hoja de cálculo (2026-11-12, Edison: «que funcionen como un Excel real»).
//
// Lo que guarda cada nodo (atributos opcionales; una tabla sin ellos es la de siempre) lo describe hoja.ts. Aquí:
//   · FilaHoja: la fila con su `tipo` ('' | 'subtotal' | 'total').
//   · atributosHoja: el `formato` y el `sumar` de la columna, en las celdas de la primera fila.
//   · HojaAutomatica: tras cada cambio PROPIO, escribe en las celdas lo que calcula hoja.ts (número de orden,
//     subtotales, totales, el formato de la columna al salir de una celda) y pone las cifras a la derecha. Lo que
//     llega de otra persona por Yjs (`y-sync$`) no se recalcula: ya lo calculó quien lo escribió, y recalcularlo en
//     dos pantallas a la vez duplicaría el texto (docs/arquitectura.md §14).
//
// Lo calculado vive en el texto de las celdas: el Word, el Markdown y el lector lo ven sin saber nada de la hoja, y el
// PDF lo recalcula igual (qillqasqa/latex/hoja.py). Imports con `.ts`: lo carga también el servidor de colab.
import { Extension } from '@tiptap/core'
import { TableRow } from '@tiptap/extension-table'
import type { Node as NodoPM } from '@tiptap/pm/model'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { FORMATOS, planDeHoja, sumaDeColumna, columnasDe, type Formato, type Sumar, type TablaPlano, type TipoFila } from './hoja.ts'

export const FilaHoja = TableRow.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      tipo: {
        default: '',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-tipo') ?? '',
        renderHTML: (attrs: Record<string, unknown>) => (attrs.tipo ? { 'data-tipo': String(attrs.tipo) } : {}),
      },
      // El registro del consolidado que muestra la fila (una tabla vinculada; Qillqa, nodo_tabla): con él, mover, ordenar o
      // quitar la fila en el documento llega al consolidado (qillqasqa, TablaVinculada).
      registro: { default: '', parseHTML: (el: HTMLElement) => el.getAttribute('data-registro') ?? '', renderHTML: () => ({}) },
    }
  },
})

/** El formato y el sumar de la columna (solo cuentan en la primera fila). */
export const atributosHoja = {
  formato: {
    default: '',
    parseHTML: (el: HTMLElement) => el.getAttribute('data-formato') ?? '',
    renderHTML: (attrs: Record<string, unknown>) => (attrs.formato ? { 'data-formato': String(attrs.formato) } : {}),
  },
  sumar: {
    default: '',
    parseHTML: (el: HTMLElement) => el.getAttribute('data-sumar') ?? '',
    renderHTML: (attrs: Record<string, unknown>) => (attrs.sumar ? { 'data-sumar': String(attrs.sumar) } : {}),
  },
  // La fórmula de la celda («=SUMA(E2:E9)», formulas.ts) y lo último que la hoja escribió en ella: si el texto ya no es
  // ese, la persona escribió encima y la fórmula se quita (o se reemplaza, si escribió otra «=…»).
  formula: {
    default: '',
    parseHTML: (el: HTMLElement) => el.getAttribute('data-formula') ?? '',
    renderHTML: (attrs: Record<string, unknown>) => (attrs.formula ? { 'data-formula': String(attrs.formula) } : {}),
  },
  calculado: { default: null, parseHTML: () => null, renderHTML: () => ({}) },
  // El campo del consolidado que muestra la columna (en la primera fila de una tabla vinculada; Qillqa, nodo_tabla): con él,
  // quitar la columna en el documento la quita del consolidado (qillqasqa, componentes/TablaVinculada.tsx).
  campo: { default: '', parseHTML: (el: HTMLElement) => el.getAttribute('data-campo') ?? '', renderHTML: () => ({}) },
  // El fondo de la celda: un color de la lista (sale al PDF, tenue).
  fondo: {
    default: '',
    parseHTML: (el: HTMLElement) => el.getAttribute('data-fondo') ?? '',
    renderHTML: (attrs: Record<string, unknown>) => (attrs.fondo ? { 'data-fondo': String(attrs.fondo) } : {}),
  },
}

/** Los fondos de celda permitidos (los mismos en el PDF: qillqasqa/latex/serializador.py). */
export const FONDOS = ['', 'gris', 'amarillo', 'verde', 'rojo', 'azul'] as const

const TIPOS: TipoFila[] = ['', 'subtotal', 'total']
const esCelda = (n: NodoPM) => n.type.name === 'tableCell' || n.type.name === 'tableHeader'

/** Celda «simple»: un párrafo de texto corrido (sin listas, notas ni saltos): su texto se puede reescribir. */
function esSimple(celda: NodoPM): boolean {
  if (celda.childCount > 1) return false
  const p = celda.firstChild
  if (!p) return true
  if (p.type.name !== 'paragraph') return false
  let ok = true
  p.forEach((h) => { if (!h.isText) ok = false })
  return ok
}

/** La tabla de ProseMirror en plano (hoja.ts) y la posición de cada celda. */
export function planoDe(tabla: NodoPM, posTabla: number): { plano: TablaPlano; pos: number[][] } {
  const filas: TablaPlano['filas'] = []
  const pos: number[][] = []
  let p = posTabla + 1
  tabla.forEach((fila, _o, i) => {
    const celdas: TablaPlano['filas'][number]['celdas'] = []
    const ps: number[] = []
    let q = p + 1
    let todasEncabezado = fila.childCount > 0
    fila.forEach((c) => {
      if (!esCelda(c)) return
      if (c.type.name !== 'tableHeader') todasEncabezado = false
      celdas.push({
        texto: c.textContent, colspan: Math.max(1, Number(c.attrs.colspan) || 1), rowspan: Math.max(1, Number(c.attrs.rowspan) || 1), simple: esSimple(c),
        ...(c.attrs.formula ? { formula: String(c.attrs.formula), ...(c.attrs.calculado != null ? { calculado: String(c.attrs.calculado) } : {}) } : {}),
      })
      ps.push(q)
      q += c.nodeSize
    })
    const encabezado = i === 0 && todasEncabezado
    const tipo = TIPOS.includes(fila.attrs.tipo) && !encabezado ? (fila.attrs.tipo as TipoFila) : ''
    filas.push({ tipo, encabezado, celdas })
    pos.push(ps)
    p += fila.nodeSize
  })
  const columnas: TablaPlano['columnas'] = []
  tabla.firstChild?.forEach((c) => {
    const formato = (FORMATOS.includes(c.attrs.formato) ? c.attrs.formato : '') as Formato
    const sumar = (c.attrs.sumar === 'si' || c.attrs.sumar === 'no' ? c.attrs.sumar : '') as Sumar
    columnas.push({ formato, sumar })
    for (let k = 1; k < (Number(c.attrs.colspan) || 1); k++) columnas.push({ formato: '', sumar: '' })
  })
  return { plano: { numerar: Boolean(tabla.attrs.numerar), filas, columnas }, pos }
}

/** ¿La tabla usa algo de la hoja? (como es_hoja de hoja.py) */
export function esHoja(tabla: NodoPM): boolean {
  if (tabla.attrs.numerar) return true
  let si = false
  tabla.forEach((f, _o, i) => { if (i > 0 && f.attrs.tipo) si = true })
  tabla.firstChild?.forEach((c) => { if (c.attrs.formato) si = true })
  // Una fórmula guardada, o una recién escrita en una celda («=…»), también la vuelve hoja.
  if (!si) tabla.descendants((n) => {
    if (n.attrs.formula || ((n.type.name === 'tableCell' || n.type.name === 'tableHeader') && /^\s*=\s*\S/.test(n.textContent))) si = true
    return !si && n.type.name !== 'paragraph'
  })
  return si
}

/** Escribe `texto` en la celda: un párrafo, con los atributos del primero y las marcas de su primer texto. */
function escribir(tr: Transaction, posCelda: number, texto: string): void {
  const celda = tr.doc.nodeAt(posCelda)
  if (!celda) return
  const schema = tr.doc.type.schema
  const parrafo = celda.firstChild?.type.name === 'paragraph' ? celda.firstChild : null
  const marcas = parrafo?.firstChild?.isText ? parrafo.firstChild.marks : []
  const nuevo = schema.nodes.paragraph.create(parrafo?.attrs ?? null, texto ? schema.text(texto, marcas) : null)
  tr.replaceWith(posCelda + 1, posCelda + celda.nodeSize - 1, nuevo)
}

/** Aplica a `tr` lo que la hoja calcula en todas las tablas del documento; true si cambió algo. */
export function completarHojas(estado: EditorState, tr: Transaction): boolean {
  const head = estado.selection.$head.pos
  const textos: { pos: number; texto: string; formula?: string; calculado?: string }[] = []
  const marcas: { pos: number; attrs: Record<string, unknown> }[] = []
  estado.doc.descendants((nodo, posTabla) => {
    if (nodo.type.name !== 'table') return !nodo.isTextblock
    if (!esHoja(nodo)) return false
    const { plano, pos } = planoDe(nodo, posTabla)
    const fuera = (f: number, c: number) => {
      const p = pos[f][c]
      const celda = estado.doc.nodeAt(p)
      return !celda || head < p || head > p + celda.nodeSize
    }
    for (const c of planDeHoja(plano, fuera)) textos.push({ pos: pos[c.fila][c.celda], texto: c.texto, formula: c.formula, calculado: c.calculado })
    // Las cifras a la derecha y el número de orden al centro (si la celda sigue con la alineación por omisión).
    const cols = columnasDe(plano.filas)
    const ncols = plano.columnas.length
    const derecha = new Set<number>()
    for (let j = 0; j < ncols; j++) {
      if (plano.numerar && j === 0) continue
      const f = plano.columnas[j].formato
      if (f === 'numero' || f === 'moneda' || f === 'porcentaje' || sumaDeColumna(plano, j, cols).sumar) derecha.add(j)
    }
    plano.filas.forEach((f, i) => {
      if (i === 0 && f.encabezado) return
      f.celdas.forEach((c, k) => {
        if (c.colspan !== 1) return
        const j = cols[i][k]
        const quiere = plano.numerar && j === 0 ? 'center' : derecha.has(j) ? 'right' : null
        const celda = estado.doc.nodeAt(pos[i][k])
        if (quiere && celda && (celda.attrs.align ?? 'left') === 'left') marcas.push({ pos: pos[i][k], attrs: { ...celda.attrs, align: quiere } })
      })
    })
    return false
  })
  // Primero los atributos (no mueven nada), luego los textos de atrás hacia adelante.
  for (const m of marcas) tr.setNodeMarkup(m.pos, undefined, m.attrs)
  textos.sort((a, b) => b.pos - a.pos)
  for (const t of textos) {
    const celda = tr.doc.nodeAt(t.pos)
    if (celda && (t.formula !== undefined || t.calculado !== undefined)) {
      const attrs = { ...celda.attrs }
      if (t.formula !== undefined) attrs.formula = t.formula
      if (t.calculado !== undefined) attrs.calculado = t.calculado || null
      tr.setNodeMarkup(t.pos, undefined, attrs)
    }
    if (celda && celda.textContent !== t.texto) escribir(tr, t.pos, t.texto)
  }
  return textos.length > 0 || marcas.length > 0
}

export const claveHoja = new PluginKey('hojaAutomatica')

export const HojaAutomatica = Extension.create({
  name: 'hojaAutomatica',
  addProseMirrorPlugins() {
    const editor = this.editor
    return [
      new Plugin({
        key: claveHoja,
        appendTransaction(transacciones, _antes, estado) {
          if (!editor?.isEditable) return null
          // Lo que llega por Yjs ya viene calculado; lo nuestro no se recalcula dos veces.
          if (transacciones.some((t) => t.getMeta('y-sync$') || t.getMeta(claveHoja))) return null
          if (!transacciones.some((t) => t.docChanged || t.selectionSet)) return null
          const tr = estado.tr
          if (!completarHojas(estado, tr)) return null
          return tr.setMeta(claveHoja, true)
        },
      }),
    ]
  },
})

// --- Lo que solo se ve en pantalla (2026-11-12) -------------------------------------------------------------------
// La tabla activa (la del cursor) lleva la clase `tabla-activa`: deja sitio para las letras de las columnas y los números
// de las filas (componentes/ManijasTabla.tsx). Un FILTRO esconde en pantalla las filas de datos cuya celda no contiene un
// texto, y los DUPLICADOS de una columna se resaltan. Nada de esto cambia el documento ni sale al PDF.
export type VistaDeTabla = {
  filtro: { tabla: number; col: number; texto: string } | null
  duplicados: { tabla: number; col: number } | null
}
export const claveVista = new PluginKey<VistaDeTabla>('vistaHoja')

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** La celda (posición absoluta) en la fila `i` y la columna `col` de la tabla en `posTabla`, si existe. */
function celdasDeColumna(tabla: NodoPM, posTabla: number, col: number): { fila: number; pos: number; nodo: NodoPM }[] {
  const { plano, pos } = planoDe(tabla, posTabla)
  const cols = columnasDe(plano.filas)
  const out: { fila: number; pos: number; nodo: NodoPM }[] = []
  plano.filas.forEach((_f, i) => {
    const k = cols[i].indexOf(col)
    if (k >= 0) out.push({ fila: i, pos: pos[i][k], nodo: tabla.child(i).child(k) })
  })
  return out
}

export const VistaHoja = Extension.create({
  name: 'vistaHoja',
  addProseMirrorPlugins() {
    return [
      new Plugin<VistaDeTabla>({
        key: claveVista,
        state: {
          init: () => ({ filtro: null, duplicados: null }),
          apply(tr, valor) {
            const meta = tr.getMeta(claveVista) as Partial<VistaDeTabla> | undefined
            let v = meta ? { ...valor, ...meta } : valor
            if (tr.docChanged) {
              const mapear = <T extends { tabla: number }>(x: T | null): T | null => {
                if (!x) return null
                const r = tr.mapping.mapResult(x.tabla)
                return r.deleted ? null : { ...x, tabla: r.pos }
              }
              v = { filtro: mapear(v.filtro), duplicados: mapear(v.duplicados) }
            }
            return v
          },
        },
        props: {
          // Las letras, los números y el cuadrito de rellenar (ManijasTabla) viven dentro de la tabla: ProseMirror no debe
          // tomar sus pulsaciones como un clic en el texto.
          handleDOMEvents: Object.fromEntries(['mousedown', 'pointerdown', 'touchstart', 'click', 'dragstart'].map((n) => [
            n, (_v: unknown, e: Event) => Boolean((e.target as HTMLElement | null)?.closest?.('[data-manija]')),
          ])),
          decorations(estado) {
            const deco: Decoration[] = []
            const $f = estado.selection.$from
            for (let d = $f.depth; d > 0; d--) {
              if ($f.node(d).type.name === 'table') {
                const p = $f.before(d)
                deco.push(Decoration.node(p, p + $f.node(d).nodeSize, { class: 'tabla-activa' }))
                break
              }
            }
            const v = claveVista.getState(estado)
            const doc = estado.doc
            if (v?.filtro) {
              const tabla = doc.nodeAt(v.filtro.tabla)
              if (tabla?.type.name === 'table') {
                const buscado = normal(v.filtro.texto)
                const { plano } = planoDe(tabla, v.filtro.tabla)
                const celdas = celdasDeColumna(tabla, v.filtro.tabla, v.filtro.col)
                let p = v.filtro.tabla + 1
                tabla.forEach((fila, _o, i) => {
                  const esDato = !(i === 0 && plano.filas[0].encabezado) && !plano.filas[i].tipo
                  const celda = celdas.find((c) => c.fila === i)
                  if (esDato && !(celda && normal(celda.nodo.textContent).includes(buscado))) deco.push(Decoration.node(p, p + fila.nodeSize, { class: 'fila-oculta' }))
                  p += fila.nodeSize
                })
              }
            }
            if (v?.duplicados) {
              const tabla = doc.nodeAt(v.duplicados.tabla)
              if (tabla?.type.name === 'table') {
                const { plano } = planoDe(tabla, v.duplicados.tabla)
                const celdas = celdasDeColumna(tabla, v.duplicados.tabla, v.duplicados.col)
                  .filter((c) => !(c.fila === 0 && plano.filas[0].encabezado) && !plano.filas[c.fila].tipo && normal(c.nodo.textContent))
                const cuenta = new Map<string, number>()
                for (const c of celdas) cuenta.set(normal(c.nodo.textContent), (cuenta.get(normal(c.nodo.textContent)) ?? 0) + 1)
                for (const c of celdas) if ((cuenta.get(normal(c.nodo.textContent)) ?? 0) > 1) deco.push(Decoration.node(c.pos, c.pos + c.nodo.nodeSize, { class: 'celda-repetida' }))
              }
            }
            return deco.length ? DecorationSet.create(doc, deco) : null
          },
        },
      }),
    ]
  },
})

/** Pone o quita (texto vacío) el filtro de la tabla del cursor por la columna `col`. */
export function ponerFiltro(editor: { state: EditorState; view: { dispatch: (tr: Transaction) => void } }, tabla: number, col: number, texto: string) {
  editor.view.dispatch(editor.state.tr.setMeta(claveVista, { filtro: texto.trim() ? { tabla, col, texto } : null }))
}

/** Resalta (o deja de resaltar, con col = null) los valores repetidos de una columna. */
export function resaltarDuplicados(editor: { state: EditorState; view: { dispatch: (tr: Transaction) => void } }, tabla: number, col: number | null) {
  editor.view.dispatch(editor.state.tr.setMeta(claveVista, { duplicados: col === null ? null : { tabla, col } }))
}
