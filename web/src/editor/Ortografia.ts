// Ortografia — EL CORRECTOR DENTRO DEL EDITOR (2026-11-28, pedido de Edison sobre el editor de Gestión documental).
//
// Antes esto lo hacía el navegador: subrayaba en rojo y ahí terminaba todo. No se le podía preguntar qué palabras
// marcó (y por eso Qinti no podía mostrarlas), no daba sugerencias propias y su «Agregar al diccionario» se quedaba
// en el perfil de Chrome de cada persona. Aquí el corrector es de la casa: Hunspell del servidor más el diccionario
// del despacho, y lo que se le enseña lo ve todo el equipo.
//
// Marca tres cosas, distintas a la vista y en lo que significan:
//   · la palabra que no está en ningún diccionario → `qillqa-falta`;
//   · lo que la guía de redacción señala con certeza (dos espacios, una raya de inciso, una sigla pluralizada con
//     ese minúscula) → `qillqa-aviso`;
//   · lo que solo es probable (concordancia de número, «mas» sin tilde) → `qillqa-duda`, que no alarma.
//
// Todo son DECORACIONES: no tocan el documento, no viajan a Yjs y no cambian el esquema. Por eso esta extensión NO
// va en `esquema.ts` (el que comparte el servidor de edición simultánea), sino en la lista del editor: montarla no
// obliga a reiniciar el servidor de colaboración ni a recargar las pestañas abiertas.
//
// Se enciende y se apaga en caliente (`ponerOrtografia`), que es lo que hace el interruptor de la barra: el editor
// no se vuelve a crear y nadie pierde el cursor.

import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Editor } from '@tiptap/core'
import type { EditorState } from '@tiptap/pm/state'

import * as dicc from './diccionario.ts'
import { revisarTexto, type Nivel } from './revision.ts'

export interface Falta {
  desde: number
  hasta: number
  /** `ortografia`: no está en el diccionario. `redaccion`: lo que señala la guía. */
  tipo: 'ortografia' | 'redaccion'
  nivel: Nivel
  texto: string
  /** Qué pasa, en una línea. */
  que: string
  /** Lo que Hunspell propone, cuando es ortografía. */
  sugerencias: string[]
  /** Con qué se reemplaza sin pensar, cuando se puede. */
  porQue?: string
  regla?: string
}

export interface OpcionesOrtografia {
  /** Si arranca marcando. La barra lo cambia después sin recrear el editor. */
  activa: boolean
  /** En qué lengua está el documento: decide el diccionario y qué palabras del despacho valen. */
  lengua: dicc.Lengua
  /** Si además de la ortografía se revisa la guía de redacción. */
  reglas: boolean
  /** Cuánto se espera tras la última tecla antes de preguntar al servidor. */
  espera: number
}

interface Estado {
  activa: boolean
  deco: DecorationSet
}

export const claveOrtografia = new PluginKey<Estado>('qillqa-ortografia')

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    ortografia: {
      /** Vuelve a revisar todo el documento ahora. */
      revisarOrtografia: () => ReturnType
      /** Enciende o apaga el corrector sin recrear el editor. */
      ponerOrtografia: (activa: boolean) => ReturnType
    }
  }
}

/** Recorre el documento y arma lo que hay que marcar. No pregunta nada: usa lo que el diccionario ya sabe. */
function buscarFaltas(estado: EditorState, reglas: boolean, lengua: dicc.Lengua): { faltas: Falta[]; porPreguntar: string[] } {
  const salida: Falta[] = []
  const porPreguntar = new Set<string>()
  estado.doc.descendants((nodo, posicion) => {
    if (!nodo.isTextblock) return true
    const texto = nodo.textContent
    if (!texto.trim()) return false
    const inicio = posicion + 1              // dentro del bloque, el primer carácter va una posición más allá

    if (dicc.disponible()) {
      for (const { palabra, desde } of dicc.palabrasDe(texto)) {
        const comoEsta = dicc.estadoDe(palabra, lengua)
        if (comoEsta === 'ignota') { porPreguntar.add(palabra); continue }
        if (comoEsta === 'mal') {
          salida.push({
            desde: inicio + desde, hasta: inicio + desde + palabra.length,
            tipo: 'ortografia', nivel: 'falta', texto: palabra,
            que: 'No está en el diccionario.', sugerencias: dicc.sugerenciasDe(palabra, lengua),
          })
        }
      }
    }
    if (reglas && lengua === 'es') {        // la guía de redacción es la del despacho: solo rige su lengua
      for (const aviso of revisarTexto(texto)) {
        salida.push({
          desde: inicio + aviso.desde, hasta: inicio + aviso.hasta,
          tipo: 'redaccion', nivel: aviso.nivel, texto: texto.slice(aviso.desde, aviso.hasta),
          que: aviso.que, sugerencias: [], porQue: aviso.porQue, regla: aviso.regla,
        })
      }
    }
    return false
  })
  return { faltas: salida, porPreguntar: [...porPreguntar] }
}

function pintar(faltas: Falta[], estado: EditorState): DecorationSet {
  const tope = estado.doc.content.size
  const decoraciones = faltas
    .filter((f) => f.hasta > f.desde && f.hasta <= tope)
    .map((f) => Decoration.inline(f.desde, f.hasta, {
      class: f.tipo === 'ortografia' ? 'qillqa-falta' : (f.nivel === 'falta' ? 'qillqa-aviso' : 'qillqa-duda'),
      title: f.que,
    }, { falta: f } as never))
  return DecorationSet.create(estado.doc, decoraciones)
}

/** Lo que está marcado ahora mismo, para el panel de Qinti y para la lista de la barra. */
export function faltasDe(estado: EditorState): Falta[] {
  const mio = claveOrtografia.getState(estado)
  if (!mio) return []
  return mio.deco.find().map((d) => (d.spec as { falta?: Falta }).falta).filter((f): f is Falta => !!f)
}

/** La marca que hay en esa posición, si la hay: lo que el menú del clic derecho necesita saber. */
export function faltaEn(estado: EditorState, posicion: number): Falta | null {
  const mio = claveOrtografia.getState(estado)
  if (!mio) return null
  const encima = mio.deco.find(posicion, posicion)
  return encima.length ? ((encima[0].spec as { falta?: Falta }).falta ?? null) : null
}

/** Lo que el editor avisa cuando cambia lo marcado: `detail` trae cuántas hay. Lo oye la pantalla para contárselo a
 *  Qinti sin tener que repintarse en cada tecla. */
export const EVENTO_ORTOGRAFIA = 'qillqa:ortografia'

/** Si el corrector está marcando en este editor. */
export function ortografiaActiva(estado: EditorState): boolean {
  return claveOrtografia.getState(estado)?.activa ?? false
}

/** Reemplaza lo marcado por otra cosa y vuelve a revisar: un solo cambio, un solo «deshacer». */
export function corregirFalta(editor: Editor, falta: Falta, porQue: string): void {
  editor.chain().focus()
    .command(({ tr }) => { tr.insertText(porQue, falta.desde, falta.hasta); return true })
    .revisarOrtografia()
    .run()
}

export const Ortografia = Extension.create<OpcionesOrtografia>({
  name: 'ortografia',

  addOptions() {
    return { activa: true, lengua: 'es' as dicc.Lengua, reglas: true, espera: 600 }
  },

  addCommands() {
    return {
      revisarOrtografia: () => ({ dispatch, tr }) => {
        if (dispatch) dispatch(tr.setMeta(claveOrtografia, { que: 'repintar' }))
        return true
      },
      ponerOrtografia: (activa: boolean) => ({ dispatch, tr }) => {
        if (dispatch) dispatch(tr.setMeta(claveOrtografia, { que: 'encender', activa }))
        return true
      },
    }
  },

  addProseMirrorPlugins() {
    const opciones = this.options
    return [
      new Plugin<Estado>({
        key: claveOrtografia,
        state: {
          init: (_, estado) => ({
            activa: opciones.activa,
            deco: opciones.activa ? pintar(buscarFaltas(estado, opciones.reglas, opciones.lengua).faltas, estado) : DecorationSet.empty,
          }),
          apply(tr, viejo, _antes, ahora) {
            const orden = tr.getMeta(claveOrtografia) as { que: string; activa?: boolean } | undefined
            if (orden?.que === 'encender') {
              const activa = !!orden.activa
              return { activa, deco: activa ? pintar(buscarFaltas(ahora, opciones.reglas, opciones.lengua).faltas, ahora) : DecorationSet.empty }
            }
            if (!viejo.activa) return viejo
            if (orden?.que === 'repintar') return { activa: true, deco: pintar(buscarFaltas(ahora, opciones.reglas, opciones.lengua).faltas, ahora) }
            // Mientras no se vuelve a revisar, las marcas se mueven con el texto: nada salta de sitio al escribir.
            return tr.docChanged ? { activa: true, deco: viejo.deco.map(tr.mapping, tr.doc) } : viejo
          },
        },
        props: {
          decorations(estado) { return claveOrtografia.getState(estado)?.deco },
        },
        view(vista) {
          let reloj: ReturnType<typeof setTimeout> | null = null
          let vivo = true

          const revisar = async () => {
            if (!vivo || !ortografiaActiva(vista.state)) return
            const { porPreguntar } = buscarFaltas(vista.state, opciones.reglas, opciones.lengua)
            const cambio = porPreguntar.length ? await dicc.revisar(porPreguntar, opciones.lengua) : false
            if (!vivo || !vista.dom.isConnected || !ortografiaActiva(vista.state)) return
            if (cambio || !porPreguntar.length) vista.dispatch(vista.state.tr.setMeta(claveOrtografia, { que: 'repintar' }))
          }

          const programar = () => {
            if (reloj) clearTimeout(reloj)
            reloj = setTimeout(() => { void revisar() }, opciones.espera)
          }

          void dicc.cargar(opciones.lengua).then(programar)

          let cuantas = -1
          const avisar = (propia: typeof vista) => {
            const ahora = ortografiaActiva(propia.state) ? faltasDe(propia.state).length : 0
            if (ahora === cuantas) return
            cuantas = ahora
            propia.dom.dispatchEvent(new CustomEvent(EVENTO_ORTOGRAFIA, { bubbles: true, detail: { cuantas: ahora } }))
          }

          return {
            update(propia, anterior) {
              if (!anterior.doc.eq(propia.state.doc) || (!ortografiaActiva(anterior) && ortografiaActiva(propia.state))) programar()
              avisar(propia)
            },
            destroy() {
              vivo = false
              if (reloj) clearTimeout(reloj)
            },
          }
        },
      }),
    ]
  },
})

export default Ortografia

// Cómo se ven las marcas. Medido, no decorativo (Edison, «por confirmar, sobrio»): la ortografía lleva el ondulado
// rojo de siempre, porque es el que todo el mundo ya sabe leer; lo de la guía de redacción va en tinta, más discreto,
// porque no es una falta sino un parecer; y la duda, punteada y aún más tenue, porque puede equivocarse. Nada de
// esto se imprime ni sale en el PDF: son marcas de la pantalla.
const ESTILOS_ORTOGRAFIA = `
.ProseMirror .qillqa-falta {
  text-decoration: underline wavy rgba(197, 57, 48, .85);
  text-decoration-skip-ink: none;
  text-underline-offset: 3px;
  cursor: help;
}
.ProseMirror .qillqa-aviso {
  text-decoration: underline wavy currentColor;
  text-decoration-thickness: 1px;
  text-decoration-color: color-mix(in srgb, currentColor 45%, transparent);
  text-decoration-skip-ink: none;
  text-underline-offset: 3px;
  cursor: help;
}
.ProseMirror .qillqa-duda {
  text-decoration: underline dotted currentColor;
  text-decoration-color: color-mix(in srgb, currentColor 30%, transparent);
  text-underline-offset: 3px;
  cursor: help;
}
@media print { .ProseMirror .qillqa-falta, .ProseMirror .qillqa-aviso, .ProseMirror .qillqa-duda { text-decoration: none; } }
`
if (typeof document !== 'undefined' && !document.getElementById('tiqsi-ortografia')) {
  const hoja = document.createElement('style')
  hoja.id = 'tiqsi-ortografia'
  hoja.textContent = ESTILOS_ORTOGRAFIA
  document.head.appendChild(hoja)
}
