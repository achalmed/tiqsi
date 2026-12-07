/**
 * ManijasTabla — la manipulación directa de la tabla activa (2026-11-12, Edison: «no solo opciones, también manipulación
 * de la misma tabla»). Alrededor de la tabla del cursor, como en una hoja de cálculo:
 *  · las LETRAS de las columnas (A, B, C…) encima: pulsar selecciona la columna, arrastrar la mueve, el borde derecho de
 *    una letra cambia su ancho;
 *  · los NÚMEROS de las filas a la izquierda: pulsar selecciona la fila, arrastrar la mueve;
 *  · el CUADRITO de la esquina de la celda (o de lo seleccionado): arrastrarlo hacia abajo rellena la serie (1, 2, 3…;
 *    fechas; «Ítem 4»; las fórmulas, con sus referencias corridas);
 *  · «+» al final de las letras y de los números: una columna o una fila más.
 * Se pinta DENTRO de la caja de la tabla (VistaTabla ignora lo que no es su tbody), así se desplaza con ella; con
 * eventos de puntero, sirve igual con el dedo. Nada de esto toca el PDF.
 */
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Editor } from '@tiptap/core'
import { CellSelection, TableMap } from '@tiptap/pm/tables'
import { letra } from './formulas'
import {
  insertarColumnas, insertarFilas, irACelda, moverColumnaA, moverFilaA, ponerAnchos, rellenar, seleccionarRango,
} from './comandosTabla'

// Lo indispensable para las manijas y la hoja, en TODOS los editores, aunque no esparzan `estiloTabla` (2026-11-12: el modo
// Word de Qillqasqa no lo hacía, y sin `position: relative` ni el margen de la tabla activa las letras caían sobre el texto).
const ESTILOS = `
.ProseMirror .tableWrapper { position: relative; overflow-x: auto; max-width: 100%; }
.ProseMirror .tableWrapper.tabla-activa { padding: 24px 26px 24px 26px; }
.ProseMirror tr.fila-oculta { display: none; }
.ProseMirror td.celda-repetida, .ProseMirror th.celda-repetida { box-shadow: inset 0 0 0 2px #e0a800; background: #fff7d6; }
.ProseMirror td[data-formula], .ProseMirror th[data-formula] { position: relative; }
.ProseMirror td[data-formula]::after { content: "fx"; position: absolute; top: 1px; left: 2px; font-size: 8px; font-style: italic; opacity: .45; pointer-events: none; }
.ProseMirror [data-fondo="gris"] { background: #e6e6e6; }
.ProseMirror [data-fondo="amarillo"] { background: #fff3bf; }
.ProseMirror [data-fondo="verde"] { background: #d3f0d8; }
.ProseMirror [data-fondo="rojo"] { background: #fbd5d5; }
.ProseMirror [data-fondo="azul"] { background: #d6e6fa; }
.ProseMirror td[style*="text-align: center"] p, .ProseMirror th[style*="text-align: center"] p { text-align: center; }
.ProseMirror td[style*="text-align: right"] p, .ProseMirror th[style*="text-align: right"] p { text-align: right; }
.ProseMirror table[data-vertical="centro"] td, .ProseMirror table[data-vertical="centro"] th { vertical-align: middle; }
.ProseMirror tr[data-tipo] > td, .ProseMirror tr[data-tipo] > th { font-weight: 600; }
.ProseMirror td, .ProseMirror th { hyphens: auto; -webkit-hyphens: auto; }
`
if (typeof document !== 'undefined' && !document.getElementById('tiqsi-hoja-tablas')) {
  const hoja = document.createElement('style')
  hoja.id = 'tiqsi-hoja-tablas'
  hoja.textContent = ESTILOS
  document.head.appendChild(hoja)
}

type Caja = { x: number; y: number; w: number; h: number }
type Plano = {
  pos: number
  envoltura: HTMLElement
  columnas: Caja[]
  filas: (Caja | null)[]
  /** Lo seleccionado (o la celda del cursor): filas y columnas, y su caja (para el cuadrito de rellenar). */
  sel: { arriba: number; abajo: number; izq: number; der: number; caja: Caja; filas?: boolean; columnas?: boolean } | null
}

const ANCHO_NUMEROS = 22
const ALTO_LETRAS = 20

function medir(editor: Editor): Plano | null {
  if (!editor.isEditable) return null
  const { state, view } = editor
  const $f = state.selection.$from
  let pos = -1
  for (let d = $f.depth; d > 0; d--) if ($f.node(d).type.name === 'table') { pos = $f.before(d); break }
  if (pos < 0) return null
  const tabla = state.doc.nodeAt(pos)!
  const envoltura = view.nodeDOM(pos) as HTMLElement | null
  if (!envoltura || !(envoltura instanceof HTMLElement)) return null
  const base = envoltura.getBoundingClientRect()
  const caja = (r: DOMRect): Caja => ({ x: r.left - base.left + envoltura.scrollLeft, y: r.top - base.top + envoltura.scrollTop, w: r.width, h: r.height })
  const mapa = TableMap.get(tabla)
  const dom = (rel: number) => view.nodeDOM(pos + 1 + rel) as HTMLElement | null
  const columnas: Caja[] = []
  for (let j = 0; j < mapa.width; j++) {
    // Una celda que empieza en esta columna y no se extiende a otras da su ancho exacto.
    let c: Caja | null = null
    for (let i = 0; i < mapa.height && !c; i++) {
      const rel = mapa.map[i * mapa.width + j]
      const empieza = j === 0 || mapa.map[i * mapa.width + j - 1] !== rel
      if (empieza && Number(tabla.nodeAt(rel)?.attrs.colspan) === 1) {
        const el = dom(rel)
        if (el) c = caja(el.getBoundingClientRect())
      }
    }
    if (!c) {
      const el = dom(mapa.map[j])
      if (!el) return null
      const r = caja(el.getBoundingClientRect())
      c = { ...r, w: r.w / (Number(tabla.nodeAt(mapa.map[j])?.attrs.colspan) || 1) }
    }
    columnas.push(c)
  }
  const filas: (Caja | null)[] = []
  let p = pos + 1
  tabla.forEach((fila) => {
    const el = view.nodeDOM(p) as HTMLElement | null
    const r = el?.getBoundingClientRect()
    filas.push(r && r.height > 0 ? caja(r) : null)
    p += fila.nodeSize
  })
  let sel: Plano['sel'] = null
  const s = state.selection
  const rect = (a: number, b: number) => {
    const ra = mapa.findCell(a - pos - 1)
    const rb = mapa.findCell(b - pos - 1)
    return { arriba: Math.min(ra.top, rb.top), abajo: Math.max(ra.bottom, rb.bottom) - 1, izq: Math.min(ra.left, rb.left), der: Math.max(ra.right, rb.right) - 1 }
  }
  try {
    let r: { arriba: number; abajo: number; izq: number; der: number } | null = null
    if (s instanceof CellSelection) r = rect(s.$anchorCell.pos, s.$headCell.pos)
    else {
      for (let d = $f.depth; d > 0; d--) {
        const n = $f.node(d).type.name
        if (n === 'tableCell' || n === 'tableHeader') { const pc = $f.before(d); r = rect(pc, pc); break }
      }
    }
    if (r) {
      const fa = filas[r.arriba]
      const fb = filas[r.abajo]
      const ca = columnas[r.izq]
      const cb = columnas[r.der]
      if (fa && fb && ca && cb) sel = {
        ...r, caja: { x: ca.x, y: fa.y, w: cb.x + cb.w - ca.x, h: fb.y + fb.h - fa.y },
        // ¿Están elegidas filas enteras o columnas enteras? (para arrastrarlas y moverlas)
        filas: s instanceof CellSelection && r.izq === 0 && r.der === mapa.width - 1,
        columnas: s instanceof CellSelection && r.arriba === 0 && r.abajo === mapa.height - 1,
      }
    }
  } catch {
    sel = null
  }
  return { pos, envoltura, columnas, filas, sel }
}

type Arrastre =
  | { tipo: 'fila'; desde: number; hasta: number; y: number }
  | { tipo: 'col'; desde: number; hasta: number; x: number }
  | { tipo: 'ancho'; col: number; x0: number; anchos: number[]; dx: number }
  | { tipo: 'rellenar'; hasta: number }

export default function ManijasTabla({ editor }: { editor: Editor | null }) {
  const [, refrescar] = useReducer((n: number) => n + 1, 0)
  const [arrastre, setArrastre] = useState<Arrastre | null>(null)
  const plano = useRef<Plano | null>(null)
  plano.current = editor && !editor.isDestroyed ? medir(editor) : null

  useEffect(() => {
    if (!editor) return
    const alCambiar = () => refrescar()
    editor.on('transaction', alCambiar)
    editor.on('focus', alCambiar)
    window.addEventListener('resize', alCambiar)
    return () => { editor.off('transaction', alCambiar); editor.off('focus', alCambiar); window.removeEventListener('resize', alCambiar) }
  }, [editor])
  // La tabla cambia de tamaño sin transacción (el texto se reacomoda, se abre un panel): se vuelve a medir.
  const env = plano.current?.envoltura
  useLayoutEffect(() => {
    if (!env || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => refrescar())
    ro.observe(env)
    return () => ro.disconnect()
  }, [env])

  const p = plano.current
  if (!editor || !p) return null

  /** Un gesto con el puntero: `mover` mientras se arrastra, `soltar` al final; si apenas se movió, es un clic. */
  const gesto = (e: React.PointerEvent, mover: (ev: PointerEvent) => void, soltar: (movio: boolean, ev: PointerEvent) => void) => {
    e.preventDefault()
    e.stopPropagation()
    const x0 = e.clientX
    const y0 = e.clientY
    let movio = false
    let ultimo: PointerEvent | MouseEvent = e.nativeEvent
    let terminado = false
    const alMover = (ev: PointerEvent | MouseEvent) => {
      ultimo = ev
      if (!movio && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return
      movio = true
      mover(ev as PointerEvent)
    }
    // Se escucha el puntero y el ratón: algunos navegadores (y la automatización) no mandan el `pointerup`.
    const alSoltar = (ev: PointerEvent | MouseEvent) => {
      if (terminado) return
      terminado = true
      for (const n of ['pointermove', 'mousemove'] as const) window.removeEventListener(n, alMover)
      for (const n of ['pointerup', 'mouseup', 'pointercancel'] as const) window.removeEventListener(n, alSoltar)
      try {
        soltar(movio, (ev.type === 'pointercancel' ? ultimo : ev) as PointerEvent)
      } finally {
        setArrastre(null)
      }
    }
    for (const n of ['pointermove', 'mousemove'] as const) window.addEventListener(n, alMover)
    for (const n of ['pointerup', 'mouseup', 'pointercancel'] as const) window.addEventListener(n, alSoltar)
  }
  const local = (ev: PointerEvent) => {
    const r = p.envoltura.getBoundingClientRect()
    return { x: ev.clientX - r.left + p.envoltura.scrollLeft, y: ev.clientY - r.top + p.envoltura.scrollTop }
  }
  const filaEn = (y: number) => {
    let mejor = 0
    p.filas.forEach((f, i) => { if (f && y >= f.y) mejor = i })
    return mejor
  }
  const colEn = (x: number) => {
    let mejor = 0
    p.columnas.forEach((c, j) => { if (x >= c.x) mejor = j })
    return mejor
  }
  const enEdicion = (f: () => void) => { f(); editor.view.focus() }

  const sinTexto = { userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'none' } as const
  const estiloManija = (activa: boolean): React.CSSProperties => ({
    position: 'absolute', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box',
    fontSize: 11, fontFamily: 'system-ui, sans-serif', color: activa ? 'var(--manija-activa, #fff)' : 'var(--manija-texto, #666)',
    background: activa ? 'var(--manija-fondo-activo, #3a6ea5)' : 'var(--manija-fondo, rgba(127,127,127,0.10))',
    border: '1px solid var(--manija-borde, rgba(127,127,127,0.25))', cursor: 'grab', ...sinTexto,
  })
  const primera = p.columnas[0]
  const arriba = Math.min(...p.filas.filter(Boolean).map((f) => f!.y)) - ALTO_LETRAS - 2
  const izquierda = (primera?.x ?? 0) - ANCHO_NUMEROS - 2
  const ultimaFila = [...p.filas].reverse().find(Boolean)
  const ultimaCol = p.columnas[p.columnas.length - 1]
  const sel = p.sel

  const capa = (
    <div contentEditable={false} data-manija="" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }}>
      {/* La esquina: toda la tabla */}
      {primera && (
        <div data-manija="" title="Seleccionar toda la tabla" style={{ ...estiloManija(false), pointerEvents: 'auto', left: izquierda, top: arriba, width: ANCHO_NUMEROS, height: ALTO_LETRAS, cursor: 'pointer' }}
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); enEdicion(() => seleccionarRango(editor, p.pos, 'tabla')) }}>◢</div>
      )}
      {/* Letras de las columnas */}
      {p.columnas.map((c, j) => {
        const activa = Boolean(sel && j >= sel.izq && j <= sel.der)
        return (
          <div key={`c${j}`} data-manija="" title={`Columna ${letra(j)}: pulse para seleccionarla; arrastre sobre las letras para elegir varias (o Mayús + clic); arrastre una ya elegida para moverla`}
            style={{ ...estiloManija(activa), pointerEvents: 'auto', left: c.x, top: arriba, width: c.w, height: ALTO_LETRAS }}
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onPointerDown={(e) => {
              // Como en Excel: arrastrar una columna YA seleccionada la mueve; si no, arrastrar selecciona varias, y
              // Mayús + clic amplía la selección desde la columna activa.
              const mover = Boolean(sel?.columnas && j >= sel.izq && j <= sel.der)
              if (e.shiftKey && sel) { e.preventDefault(); e.stopPropagation(); enEdicion(() => seleccionarRango(editor, p.pos, 'columnas', sel.izq, j)); return }
              gesto(e,
                (ev) => mover
                  ? setArrastre({ tipo: 'col', desde: j, hasta: colEn(local(ev).x), x: local(ev).x })
                  : seleccionarRango(editor, p.pos, 'columnas', j, colEn(local(ev).x)),
                (movio, ev) => enEdicion(() => {
                  if (!movio) seleccionarRango(editor, p.pos, 'columnas', j, j)
                  else if (mover) moverColumnaA(editor, p.pos, j, colEn(local(ev).x))
                }))
            }}>
            {letra(j)}
            {/* El borde derecho: el ancho de la columna */}
            <div data-manija="" title="Arrastre para cambiar el ancho" style={{ position: 'absolute', right: -4, top: 0, width: 8, height: '100%', cursor: 'col-resize', zIndex: 1, ...sinTexto }}
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
              onPointerDown={(e) => {
                const anchos = p.columnas.map((x) => x.w)
                const x0 = e.clientX
                gesto(e,
                  (ev) => setArrastre({ tipo: 'ancho', col: j, x0, anchos, dx: ev.clientX - x0 }),
                  (movio, ev) => {
                    if (!movio) return
                    const nuevos = [...anchos]
                    const dx = ev.clientX - x0
                    nuevos[j] = Math.max(28, anchos[j] + dx)
                    // La tabla va a todo el ancho: lo que gana una columna lo pierde la de al lado.
                    if (j + 1 < nuevos.length) nuevos[j + 1] = Math.max(28, anchos[j + 1] - dx)
                    enEdicion(() => ponerAnchos(editor, p.pos, nuevos))
                  })
              }} />
          </div>
        )
      })}
      {ultimaCol && (
        <div data-manija="" title="Una columna más al final" style={{ ...estiloManija(false), pointerEvents: 'auto', left: ultimaCol.x + ultimaCol.w + 2, top: arriba, width: ALTO_LETRAS, height: ALTO_LETRAS, cursor: 'pointer', fontSize: 14 }}
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); enEdicion(() => { irACelda(editor, p.pos, 0, p.columnas.length - 1); insertarColumnas(editor, 1, 'derecha') }) }}>+</div>
      )}
      {/* Números de las filas */}
      {p.filas.map((f, i) => {
        if (!f) return null
        const activa = Boolean(sel && i >= sel.arriba && i <= sel.abajo)
        return (
          <div key={`f${i}`} data-manija="" title={`Fila ${i + 1}: pulse para seleccionarla; arrastre sobre los números para elegir varias (o Mayús + clic); arrastre una ya elegida para moverla`}
            style={{ ...estiloManija(activa), pointerEvents: 'auto', left: izquierda, top: f.y, width: ANCHO_NUMEROS, height: f.h }}
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
            onPointerDown={(e) => {
              const mover = Boolean(sel?.filas && i >= sel.arriba && i <= sel.abajo)
              if (e.shiftKey && sel) { e.preventDefault(); e.stopPropagation(); enEdicion(() => seleccionarRango(editor, p.pos, 'filas', sel.arriba, i)); return }
              gesto(e,
                (ev) => mover
                  ? setArrastre({ tipo: 'fila', desde: i, hasta: filaEn(local(ev).y), y: local(ev).y })
                  : seleccionarRango(editor, p.pos, 'filas', i, filaEn(local(ev).y)),
                (movio, ev) => enEdicion(() => {
                  if (!movio) seleccionarRango(editor, p.pos, 'filas', i, i)
                  else if (mover) moverFilaA(editor, p.pos, i, filaEn(local(ev).y))
                }))
            }}>
            {i + 1}
          </div>
        )
      })}
      {ultimaFila && (
        <div data-manija="" title="Una fila más al final" style={{ ...estiloManija(false), pointerEvents: 'auto', left: izquierda, top: ultimaFila.y + ultimaFila.h + 2, width: ANCHO_NUMEROS, height: ALTO_LETRAS, cursor: 'pointer', fontSize: 14 }}
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
          onPointerDown={(e) => {
            e.preventDefault(); e.stopPropagation()
            const ultima = p.filas.length - 1
            const conTotal = editor.state.doc.nodeAt(p.pos)?.lastChild?.attrs.tipo === 'total'
            enEdicion(() => { irACelda(editor, p.pos, ultima, 0); insertarFilas(editor, 1, conTotal ? 'arriba' : 'debajo') })
          }}>+</div>
      )}
      {/* El cuadrito de rellenar, en la esquina de lo seleccionado */}
      {sel && (
        <div data-manija="" title="Arrastre hacia abajo para rellenar la serie"
          style={{ position: 'absolute', pointerEvents: 'auto', left: sel.caja.x + sel.caja.w - 5, top: sel.caja.y + sel.caja.h - 5, width: 10, height: 10,
            background: 'var(--manija-fondo-activo, #3a6ea5)', border: '2px solid #fff', borderRadius: 2, cursor: 'crosshair', boxSizing: 'border-box', ...sinTexto }}
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
          onPointerDown={(e) => gesto(e,
            (ev) => setArrastre({ tipo: 'rellenar', hasta: Math.max(sel.abajo, filaEn(local(ev).y)) }),
            (movio, ev) => {
              if (!movio) return
              const hasta = Math.max(sel.abajo, filaEn(local(ev).y))
              enEdicion(() => rellenar(editor, p.pos, { arriba: sel.arriba, abajo: sel.abajo, izq: sel.izq, der: sel.der }, hasta))
            })} />
      )}
      {/* Lo que se ve mientras se arrastra */}
      {arrastre?.tipo === 'fila' && p.filas[arrastre.hasta] && (
        <div style={{ position: 'absolute', left: izquierda, width: (ultimaCol ? ultimaCol.x + ultimaCol.w : 0) - izquierda, top: arrastre.hasta > arrastre.desde ? p.filas[arrastre.hasta]!.y + p.filas[arrastre.hasta]!.h - 1 : p.filas[arrastre.hasta]!.y - 1, height: 3, background: 'var(--manija-fondo-activo, #3a6ea5)' }} />
      )}
      {arrastre?.tipo === 'col' && p.columnas[arrastre.hasta] && (
        <div style={{ position: 'absolute', top: arriba, height: (ultimaFila ? ultimaFila.y + ultimaFila.h : 0) - arriba, left: arrastre.hasta > arrastre.desde ? p.columnas[arrastre.hasta].x + p.columnas[arrastre.hasta].w - 1 : p.columnas[arrastre.hasta].x - 1, width: 3, background: 'var(--manija-fondo-activo, #3a6ea5)' }} />
      )}
      {arrastre?.tipo === 'ancho' && (
        <div style={{ position: 'absolute', top: arriba, height: (ultimaFila ? ultimaFila.y + ultimaFila.h : 0) - arriba, left: p.columnas[arrastre.col].x + p.columnas[arrastre.col].w + arrastre.dx - 1, width: 2, background: 'var(--manija-fondo-activo, #3a6ea5)' }} />
      )}
      {arrastre?.tipo === 'rellenar' && sel && p.filas[arrastre.hasta] && (
        <div style={{ position: 'absolute', left: sel.caja.x, width: sel.caja.w, top: sel.caja.y, height: p.filas[arrastre.hasta]!.y + p.filas[arrastre.hasta]!.h - sel.caja.y, border: '2px dashed var(--manija-fondo-activo, #3a6ea5)', boxSizing: 'border-box' }} />
      )}
    </div>
  )
  return createPortal(capa, p.envoltura)
}
