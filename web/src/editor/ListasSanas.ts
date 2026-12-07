/**
 * ListasSanas — repara y mantiene sanas las listas mientras se edita (2026-11-28).
 *
 * Edison probó el editor a conciencia (Enter, Tab, borrar, dar formato dos veces) y la estructura se
 * rompía enseguida: elementos donde no se podía escribir, numeraciones que volvían a 1, un nivel 3
 * que aparecía como nivel 1. Al mirar el documento guardado estaban las tres causas, y las tres eran
 * de ESTRUCTURA, no de pintura:
 *
 *   · `listItem` SIN contenido. El esquema exige que un elemento empiece por un párrafo; sin él no
 *     hay dónde poner el cursor («no deja escribir») y, como el elemento existe, el PDF lo numera
 *     igual y corre la cuenta de los que siguen.
 *   · Dos listas HERMANAS pegadas, del mismo tipo. El navegador y LaTeX cuentan cada una por su
 *     lado, así que la segunda vuelve a empezar en 1 («está en 1 cuando debe ser 3»).
 *   · Un `listItem` que empieza por una sublista, sin párrafo propio: se ve una marca suelta («2.»)
 *     seguida de la marca de la sublista («2.1.»), que es justo lo que parecía texto duplicado.
 *
 * Esta extensión no decide nada de estilo: solo deja el árbol como el esquema manda, con una
 * pasada al abrir el documento (los ya guardados rotos) y otra tras cada cambio. Cada reparación es
 * la mínima: poner el párrafo que falta o unir dos nodos que nunca debieron separarse; nunca borra.
 */
import { Extension } from '@tiptap/core'
import type { Node as NodoPM } from '@tiptap/pm/model'
import type { Transaction } from '@tiptap/pm/state'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { canJoin } from '@tiptap/pm/transform'

const esLista = (n: NodoPM) => n.type.name === 'bulletList' || n.type.name === 'orderedList'

/**
 * ¿Son la misma lista partida en dos? Mismo tipo de lista, misma marca y misma numeración; y la
 * segunda no declara un arranque propio (o arranca justo donde la primera terminó, que es lo que
 * ocurre cuando se parte una lista por la mitad). Una lista cortada a propósito —«empieza en 7»—
 * declara su `start` y no se toca.
 */
function unibles(a: NodoPM, b: NodoPM): boolean {
  if (a.type !== b.type) return false
  if (a.type.name === 'bulletList') return true
  const x = a.attrs as Record<string, unknown>
  const y = b.attrs as Record<string, unknown>
  // La segunda NO declara marca propia: nació del botón o del menú «+» de la barra, pegada a la
  // primera. En Word eso no existe —una lista nueva justo debajo de otra continúa la de arriba—, y
  // dejarlas separadas es lo que hacía que la de abajo volviera a empezar en 1.
  if (y.type == null && y.delim == null && y.prefijo == null && (Number(y.start) || 1) === 1) return true
  if ((x.type ?? null) !== (y.type ?? null)) return false
  if ((x.delim ?? null) !== (y.delim ?? null)) return false
  if ((x.prefijo ?? null) !== (y.prefijo ?? null)) return false
  if (Boolean(x.conPadre) !== Boolean(y.conPadre)) return false
  const arranca = Number(y.start) || 1
  return arranca === 1 || arranca === (Number(x.start) || 1) + a.childCount
}

type Arreglo = { tipo: 'parrafo' | 'unir'; pos: number }

/**
 * La PRIMERA cosa que arreglar, o null si el árbol ya está sano. De una en una: cada arreglo mueve
 * las posiciones, así que se aplica y se vuelve a mirar.
 */
function primerArreglo(doc: NodoPM): Arreglo | null {
  let hallado: Arreglo | null = null
  const visitar = (padre: NodoPM, base: number) => {
    let anterior: NodoPM | null = null
    padre.forEach((hijo, offset) => {
      if (hallado) return
      const pos = base + offset
      // Un elemento sin párrafo: no admite cursor.
      if (hijo.type.name === 'listItem' && hijo.childCount === 0) { hallado = { tipo: 'parrafo', pos }; return }
      if (anterior) {
        // Dos listas hermanas que son la misma.
        if (esLista(hijo) && esLista(anterior) && unibles(anterior, hijo) && canJoin(doc, pos)) { hallado = { tipo: 'unir', pos }; return }
        // Un elemento que empieza por una sublista: la sublista pertenece al elemento de antes.
        if (anterior.type.name === 'listItem' && hijo.type.name === 'listItem' && hijo.firstChild && esLista(hijo.firstChild) && canJoin(doc, pos)) {
          hallado = { tipo: 'unir', pos }
          return
        }
      }
      visitar(hijo, pos + 1)
      anterior = hijo
    })
  }
  visitar(doc, 0)
  return hallado
}

/** Deja el árbol sano. Devuelve cuántos arreglos hizo (0 = no había nada que hacer). */
export function sanearListas(tr: Transaction): number {
  let hechos = 0
  // Un tope por si un documento muy raro hiciera oscilar dos reglas: más vale quedarse corto que
  // colgar el editor.
  for (let i = 0; i < 100; i += 1) {
    const a = primerArreglo(tr.doc)
    if (!a) break
    if (a.tipo === 'parrafo') tr.insert(a.pos + 1, tr.doc.type.schema.nodes.paragraph.create())
    else tr.join(a.pos)
    hechos += 1
  }
  return hechos
}

const clave = new PluginKey('listasSanas')

export const ListasSanas = Extension.create({
  name: 'listasSanas',

  onCreate() {
    // Los documentos que ya se guardaron rotos se reparan al abrirlos, sin esperar a que alguien
    // escriba. `addToHistory: false`: no es un cambio del autor y deshacer no debe traerlo de vuelta.
    // Sin vista (el servidor de edición simultánea monta estas extensiones solo para tener el
    // esquema, en Node y sin DOM) no hay documento abierto y no hay nada que reparar.
    if (!this.editor.view) return
    const tr = this.editor.state.tr.setMeta('addToHistory', false)
    if (sanearListas(tr)) this.editor.view.dispatch(tr)
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: clave,
        appendTransaction: (trs, _viejo, nuevo) => {
          if (!trs.some((t) => t.docChanged)) return null
          const tr = nuevo.tr
          return sanearListas(tr) ? tr.setMeta('addToHistory', false) : null
        },
      }),
    ]
  },
})
