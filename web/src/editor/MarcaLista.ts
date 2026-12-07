/**
 * MarcaLista — cómo se escribe la MARCA de una lista numerada (2026-11-28).
 *
 * `orderedList` ya traía `start` y `type` (1, a, A, i, I). Faltaba lo que el documento del despacho
 * usa todo el tiempo y el editor no sabía representar:
 *
 *   · el DELIMITADOR: «1.» no es lo mismo que «1)», «(1)», «1.-», «1°» ni «PRIMERO:»; el redactor
 *     escribió uno y el PDF debe salir con ese, no con el que supuso el motor;
 *   · la numeración COMPUESTA: «1.1.», «2.3.», donde la etiqueta del elemento lleva la del padre;
 *   · los ORDINALES ESCRITOS: «PRIMERO:», «SEGUNDA.-», que se numeran con palabras.
 *
 * No reemplaza la extensión de listas: le añade atributos (`addGlobalAttributes`), así que el
 * esquema no cambia de nodos ni de marcas y un documento guardado antes se abre igual.
 *
 * **La cadena de marcas por nivel.** Una lista que no dice su marca —la que nace del botón de la
 * barra o de un Tab— toma la que le toca por su profundidad: 1. · a) · i) · (1) · (a). Así dos
 * niveles nunca se ven iguales, que era justo el defecto («debió ponerse automáticamente en nivel
 * 3, 4, 5…», Edison 2026-11-28). La misma cadena la usan la pantalla y el motor LaTeX.
 */
import { Extension } from '@tiptap/core'
import type { Node as NodoPM, ResolvedPos } from '@tiptap/pm/model'
import { canJoin } from '@tiptap/pm/transform'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    marcaLista: {
      /** Dentro de una lista, baja (+1) o sube (-1) un NIVEL, poniéndole al nuevo su marca. */
      ajustarNivelLista: (delta: 1 | -1) => ReturnType
      /** Pone a la lista del cursor la marca que le toca por su nivel (si no trae una propia). */
      marcarNivelDeLista: () => ReturnType
      /** Toda la lista del cursor (la de más afuera y sus sublistas) numerada compuesta, o cada
       *  nivel con su marca. Es la «lista multinivel» de Word. */
      marcarListaDeNiveles: (compuesta: boolean) => ReturnType
    }
  }
}

export type { DelimLista } from './listas.ts'
import { ORDINALES, ORDINALES_A, type DelimLista } from './listas.ts'
export { ORDINALES, ORDINALES_A } from './listas.ts'
/** Los tipos de `orderedList`: los de HTML más los ordinales escritos de Qillqa. */
export type TipoLista = null | 'a' | 'A' | 'i' | 'I' | 'ordinal' | 'ordinala'

/** Lo que va antes y después del número, por delimitador. */
export const SIGNOS: Record<DelimLista, [string, string]> = {
  '.': ['', '.'],
  ')': ['', ')'],
  '()': ['(', ')'],
  ':': ['', ':'],
  '.-': ['', '.-'],
  '°': ['', '°'],
}

export const DELIMS = Object.keys(SIGNOS) as DelimLista[]
export const esDelim = (v: unknown): v is DelimLista => typeof v === 'string' && (DELIMS as string[]).includes(v)

/**
 * La cadena de marcas por nivel (1 = la de más afuera). La toma la lista que no trae `type` ni
 * `delim` propios; la que sí los trae manda sobre esto.
 */
export const CADENA_NIVELES: { tipo: TipoLista; delim: DelimLista }[] = [
  { tipo: null, delim: '.' },   // 1.
  { tipo: 'a', delim: ')' },    // a)
  { tipo: 'i', delim: ')' },    // i)
  { tipo: null, delim: '()' },  // (1)
  { tipo: 'a', delim: '()' },   // (a)
]

/**
 * Las VIÑETAS que el sistema sabe escribir, en pantalla y en el PDF. Word usa las tres primeras por
 * nivel y el guion en los documentos administrativos; todo lo demás que llega pegado se normaliza a
 * una de ellas (listas.ts). Sin viñeta propia manda la del nivel, como hasta ahora.
 */
export const VINETAS = ['•', '◦', '▪', '–'] as const
export type Vineta = (typeof VINETAS)[number]
export const esVineta = (v: unknown): v is Vineta => typeof v === 'string' && (VINETAS as readonly string[]).includes(v)

/** Una variedad de lista ofrecida en la barra: cómo se llama y cómo se ve su primera marca. */
export interface Variedad {
  clase: 'numerada' | 'vineta' | 'niveles'
  /** Solo en «niveles»: true = toda la lista se numera compuesta (1., 1.1., 1.1.1.); false = cada
   *  nivel con su propia marca (1. · a) · i)), que es como nace una lista. */
  compuesta?: boolean
  tipo?: TipoLista
  delim?: DelimLista
  vineta?: Vineta
  /** Lo que se ve en el menú: «1.», «a)», «PRIMERO:», «•». */
  muestra: string
  nombre: string
}

/**
 * El catálogo de variedades de la barra, en el orden en que se ofrecen (Edison, 2026-11-28: «aquí
 * debe mostrarse toda variedad de lista, tipo Word»). No es decoración: cada una es una marca que
 * los documentos del despacho usan de verdad, y la que se elija es la que sale en el PDF.
 */
export const VARIEDADES: Variedad[] = [
  { clase: 'numerada', tipo: null, delim: '.', muestra: '1.', nombre: 'Números con punto' },
  { clase: 'numerada', tipo: null, delim: ')', muestra: '1)', nombre: 'Números con paréntesis' },
  { clase: 'numerada', tipo: null, delim: '()', muestra: '(1)', nombre: 'Números entre paréntesis' },
  { clase: 'numerada', tipo: null, delim: '.-', muestra: '1.-', nombre: 'Números con punto y guion' },
  { clase: 'numerada', tipo: null, delim: '°', muestra: '1°', nombre: 'Números con grado' },
  { clase: 'numerada', tipo: 'a', delim: ')', muestra: 'a)', nombre: 'Letras minúsculas' },
  { clase: 'numerada', tipo: 'A', delim: '.', muestra: 'A.', nombre: 'Letras mayúsculas' },
  { clase: 'numerada', tipo: 'i', delim: ')', muestra: 'i)', nombre: 'Romanos en minúscula' },
  { clase: 'numerada', tipo: 'I', delim: '.', muestra: 'I.', nombre: 'Romanos en mayúscula' },
  { clase: 'numerada', tipo: 'ordinal', delim: ':', muestra: 'PRIMERO:', nombre: 'Ordinales escritos' },
  { clase: 'numerada', tipo: 'ordinala', delim: '.-', muestra: 'PRIMERA.-', nombre: 'Ordinales en femenino' },
  { clase: 'vineta', vineta: '▪', muestra: '▪', nombre: 'Viñeta cuadrada' },
  { clase: 'vineta', vineta: '•', muestra: '•', nombre: 'Viñeta redonda' },
  { clase: 'vineta', vineta: '◦', muestra: '◦', nombre: 'Viñeta hueca' },
  { clase: 'vineta', vineta: '–', muestra: '–', nombre: 'Guion' },
  // VARIOS NIVELES (Edison, 2026-11-28: «no hay opciones de nivel 2 y nivel 3, como 1.1. o 1.1.1.,
  // ¿o cómo se activa eso?»). Hasta ahora la numeración compuesta solo nacía al reconocer un texto
  // pegado: no había manera de pedirla. Se aplica a la lista ENTERA, desde la de más afuera, como
  // la «lista multinivel» de Word, porque una sublista compuesta bajo una raíz que no lo es no
  // querría decir nada.
  { clase: 'niveles', compuesta: true, muestra: '1.1.', nombre: 'Varios niveles (1., 1.1., 1.1.1.)' },
  { clase: 'niveles', compuesta: false, muestra: '1. a)', nombre: 'Cada nivel con su marca' },
]

/** La marca que le toca a una lista de este nivel (1 es la de más afuera). */
export const marcaDelNivel = (nivel: number) => CADENA_NIVELES[Math.min(Math.max(nivel, 1), CADENA_NIVELES.length) - 1]

/** El tipo que manda: el propio o, si no lo hay, el de su nivel. */
export const tipoEfectivo = (tipo: unknown, nivel = 1): TipoLista => (tipo ? (tipo as TipoLista) : marcaDelNivel(nivel).tipo)

/** El delimitador que manda: el propio o, si no lo hay, el de su nivel. */
export function delimEfectivo(attrs: { delim?: unknown; type?: unknown }, nivel = 1): DelimLista {
  if (esDelim(attrs.delim)) return attrs.delim
  // Un documento de antes del atributo: la lista arábiga llevaba punto y las demás paréntesis, que
  // es lo que el motor escribía. Con el tipo vacío manda la cadena de niveles.
  if (attrs.type) return ')'
  return marcaDelNivel(nivel).delim
}

/** La palabra del ordinal n (1-based) en el tipo pedido; vacío fuera de 1..20. */
export const palabraOrdinal = (n: number, tipo: TipoLista): string =>
  (tipo === 'ordinala' ? ORDINALES_A : ORDINALES)[n - 1] ?? ''

const limpio = (v: unknown): string => String(v ?? '').replace(/[^0-9.)(]/g, '').slice(0, 16)

/** Cuántas listas envuelven esta posición (1 = la de más afuera), y dónde está la más cercana. */
export function listaEnElCursor($pos: ResolvedPos): { nivel: number; pos: number; nodo: { type: { name: string }; attrs: Record<string, unknown> } } | null {
  let nivel = 0
  let hallada: { nivel: number; pos: number; nodo: never } | null = null
  for (let d = 1; d <= $pos.depth; d += 1) {
    const n = $pos.node(d)
    if (n.type.name !== 'bulletList' && n.type.name !== 'orderedList') continue
    nivel += 1
    hallada = { nivel, pos: $pos.before(d), nodo: n as never }
  }
  return hallada
}

const esLista = (n: NodoPM) => n.type.name === 'orderedList' || n.type.name === 'bulletList'

/**
 * Los atributos que hay que poner a cada lista numerada para que TODA la del cursor (la de más
 * afuera y sus sublistas) se numere de varios niveles, o vuelva a tener cada nivel su marca. Null
 * si el cursor no está en ninguna lista. Pura: se prueba sin editor.
 */
export function listaDeNiveles(doc: NodoPM, desde: number, compuesta: boolean): { pos: number; attrs: Record<string, unknown> }[] | null {
  const $pos = doc.resolve(desde)
  // La lista de MÁS AFUERA: la numeración de varios niveles es de la lista entera, como la «lista
  // multinivel» de Word; una sublista compuesta bajo una raíz que no lo es no querría decir nada.
  let raiz: { pos: number; nodo: NodoPM } | null = null
  for (let d = 1; d <= $pos.depth; d += 1) {
    const n = $pos.node(d)
    if (esLista(n)) { raiz = { pos: $pos.before(d), nodo: n }; break }
  }
  if (!raiz) return null
  const cambios: { pos: number; attrs: Record<string, unknown> }[] = []
  const anotar = (nodo: NodoPM, pos: number, nivel: number) => {
    if (nodo.type.name !== 'orderedList') return
    const marca = marcaDelNivel(nivel)
    cambios.push({ pos, attrs: compuesta
      // Compuesta: la etiqueta se arma con la del padre, y el navegador y LaTeX la recalculan solos
      // al reordenar. La de más afuera no tiene padre: es «1.» a secas.
      ? { ...nodo.attrs, type: null, delim: '.', prefijo: null, conPadre: nivel > 1 }
      : { ...nodo.attrs, type: marca.tipo, delim: marca.delim, prefijo: null, conPadre: false } })
  }
  const recorrer = (nodo: NodoPM, pos: number, nivel: number) => {
    nodo.forEach((hijo, offset) => {
      const p = pos + 1 + offset
      const hondo = esLista(hijo) ? nivel + 1 : nivel
      if (esLista(hijo)) anotar(hijo, p, hondo)
      recorrer(hijo, p, hondo)
    })
  }
  anotar(raiz.nodo, raiz.pos, 1)
  recorrer(raiz.nodo, raiz.pos, 1)
  return cambios
}

/**
 * La posición donde unir la lista del cursor con la que tiene justo encima, o null si no hay
 * ninguna que unir. `canJoin` ya exige que las dos sean del mismo tipo de nodo.
 */
function dondeUnirConLaDeArriba(state: { doc: NodoPM; selection: { $from: ResolvedPos } }): number | null {
  const l = listaEnElCursor(state.selection.$from)
  if (!l) return null
  const $antes = state.doc.resolve(l.pos)
  if (!$antes.nodeBefore) return null
  return canJoin(state.doc, l.pos) ? l.pos : null
}

export const MarcaLista = Extension.create({
  name: 'marcaLista',

  addCommands() {
    return {
      // Los botones «Adentrar / Sacar sangría» y el Tab, dentro de una lista, cambian de NIVEL
      // (Edison 2026-11-28: «hacer avanzar o hacer regresar niveles con el botón de arriba o con el
      // tab»). Antes no hacían nada ahí: la sangría de párrafo se desentiende de las listas.
      ajustarNivelLista: (delta) => ({ editor, chain, state }) => {
        if (!editor.isActive('listItem')) return false
        if (delta < 0) {
          if (!editor.can().liftListItem('listItem')) return false
          return chain().command(({ commands }) => commands.liftListItem('listItem')).marcarNivelDeLista().run()
        }
        if (editor.can().sinkListItem('listItem')) {
          return chain().command(({ commands }) => commands.sinkListItem('listItem')).marcarNivelDeLista().run()
        }
        // No se puede hundir: el elemento es el PRIMERO de su lista y no hay hermano anterior bajo
        // el que colgarlo. Si justo encima hay otra lista del mismo tipo, es la MISMA lista partida
        // por una edición (así nace, por ejemplo, la que se abre desde el menú «+» debajo de otra):
        // se unen —como haría Word, donde dos listas pegadas no existen— y entonces sí se puede.
        // Esto también devuelve la numeración a su sitio: la mitad de abajo dejaba de volver a 1.
        const union = dondeUnirConLaDeArriba(state)
        if (union === null) return false
        return chain()
          .command(({ tr }) => { tr.join(union); return true })
          .command(({ commands }) => commands.sinkListItem('listItem'))
          .marcarNivelDeLista()
          .run()
      },
      marcarListaDeNiveles: (compuesta) => ({ tr, dispatch }) => {
        const cambios = listaDeNiveles(tr.doc, tr.selection.from, compuesta)
        if (!cambios) return false
        if (dispatch) for (const c of cambios) tr.setNodeMarkup(c.pos, undefined, c.attrs)
        return true
      },
      marcarNivelDeLista: () => ({ tr, dispatch }) => {
        // Sobre `tr.doc` y `tr.selection`: dentro de una cadena son el documento y la selección ya
        // movidos por los comandos anteriores, que es justo lo que hace falta tras un `sinkListItem`.
        const encontrada = listaEnElCursor(tr.doc.resolve(tr.selection.from))
        if (!encontrada || encontrada.nodo.type.name !== 'orderedList') return true
        // Una lista que ya dice su marca manda sobre la cadena de niveles.
        if (esDelim(encontrada.nodo.attrs.delim)) return true
        const { tipo, delim } = marcaDelNivel(encontrada.nivel)
        if (dispatch) tr.setNodeMarkup(encontrada.pos, undefined, { ...encontrada.nodo.attrs, type: tipo, delim })
        return true
      },
    }
  },
  addGlobalAttributes() {
    return [{
      types: ['bulletList'],
      attributes: {
        /** La viñeta escrita («•», «◦», «▪», «–»); sin ella manda la del nivel, como siempre. */
        vineta: {
          default: null,
          parseHTML: (el: HTMLElement) => (esVineta(el.getAttribute('data-vineta')) ? el.getAttribute('data-vineta') : null),
          renderHTML: (attrs: Record<string, unknown>) =>
            (esVineta(attrs.vineta) ? { 'data-vineta': attrs.vineta, style: `--ql-vineta: "${attrs.vineta}"` } : {}),
        },
      },
    }, {
      types: ['orderedList'],
      attributes: {
        /** «.», «)», «()», «:», «.-» o «°» tal como lo escribió el redactor. Los signos viajan además
         *  como propiedades CSS, que el `::before` de cada elemento lee (heredan del `ol`). */
        delim: {
          default: null,
          parseHTML: (el: HTMLElement) => (esDelim(el.getAttribute('data-delim')) ? el.getAttribute('data-delim') : null),
          renderHTML: (attrs: Record<string, unknown>) => {
            const [abre, cierra] = SIGNOS[delimEfectivo(attrs)] ?? SIGNOS['.']
            // `data-tipo` repite el `type` porque los selectores de CSS comparan `type` SIN
            // distinguir mayúsculas (es un atributo de HTML): `[type="i"]` casaba también con «I»
            // y una lista romana en minúscula salía en mayúsculas. Un `data-*` sí las distingue.
            return {
              ...(esDelim(attrs.delim) ? { 'data-delim': attrs.delim } : {}),
              ...(attrs.type ? { 'data-tipo': String(attrs.type) } : {}),
              style: `--ql-abre: "${abre}"; --ql-cierra: "${cierra}\\00a0"`,
            }
          },
        },
        /** Numeración compuesta: lo que va ANTES del número («1.» en «1.1.»). */
        prefijo: {
          default: null,
          parseHTML: (el: HTMLElement) => el.getAttribute('data-prefijo') || null,
          renderHTML: (attrs: Record<string, unknown>) => {
            const p = limpio(attrs.prefijo)
            return p ? { 'data-prefijo': p, style: `--ql-prefijo: "${p}"` } : {}
          },
        },
        /** La etiqueta se arma con la del padre (en LaTeX, `label*`): se recalcula sola al reordenar. */
        conPadre: {
          default: false,
          parseHTML: (el: HTMLElement) => el.getAttribute('data-con-padre') === '',
          renderHTML: (attrs: Record<string, unknown>) => (attrs.conPadre ? { 'data-con-padre': '' } : {}),
        },
      },
    }]
  },
})

/** Cómo se ve la marca de esta lista, para decirlo en palabras: «1.», «a)», «(1)», «1.1.», «PRIMERO:». */
export function ejemploMarca(attrs: Record<string, unknown>, nivel = 1): string {
  const tipo = tipoEfectivo(attrs.type, nivel)
  const inicio = Number(attrs.start) || 1
  const [abre, cierra] = SIGNOS[delimEfectivo(attrs, nivel)] ?? SIGNOS['.']
  if (tipo === 'ordinal' || tipo === 'ordinala') return `${palabraOrdinal(inicio, tipo) || 'PRIMERO'}${cierra}`
  const primero: Record<string, string> = { a: 'a', A: 'A', i: 'i', I: 'I' }
  const numero = tipo ? (primero[tipo] ?? '1') : String(inicio)
  // Compuesta: la etiqueta lleva la del padre. Con prefijo escrito se enseña ese («1.1.»); sin él
  // —la que se acaba de pedir desde la barra— se enseña la forma, que es lo que se va a ver.
  const prefijo = attrs.conPadre ? String(attrs.prefijo ?? '1.') : limpio(attrs.prefijo)
  return `${abre}${prefijo}${numero}${cierra}`
}
