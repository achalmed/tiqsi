// ordenarWord — pone en orden un texto que llegó de Word (2026-10-06).
//
// Lo aprendido del trabajo del asesor en los proyectos de ley (5 proyectos
// pegados desde Word el 2026-10-05): el texto llega, pero sin su estructura.
//   · Las notas al pie quedan como «[1]» en el texto y su contenido como
//     párrafos «[1] Google. (s.f.)…» al final (cuando el portapapeles no trae
//     las anclas que reconoce PegadoNotas).
//   · Las listas de Word llegan como párrafos con el número o la viñeta
//     escritos y una tira de espacios («1.            Dotar de…», «•       MTC»).
//   · Los párrafos vacíos que en Word separaban (83 en una sola parte).
//   · Los subtítulos numerados («II.1. Estado técnico de la vía») quedan como
//     párrafos comunes, y los títulos con espacios de relleno («I.      Planteamiento»).
//   · La fuente de un cuadro («Fuente: …») queda como párrafo suelto. Pasa a la fuente del cuadro tal como vino; si no
//     tiene la forma APA 7, el informe lo dice y el pie del cuadro lo avisa (TablaRotulada, 2026-11-16).
//   · Las fotografías no viajan: queda el rótulo «FOTOGRAFÍA — N° 1» sin imagen.
// Esta función recibe el JSON del editor y devuelve el mismo texto con esa
// estructura reconocida, y un informe de lo que hizo. Es pura (sin editor ni
// navegador): la usan el pegado (PegadoNotas) y el botón «Ordenar texto de
// Word» de la barra, y se prueba con `node --test`.
import { pareceApa } from '../apa.ts'
// Las listas escritas a mano (su marca, sus niveles) viven en listas.ts desde el 2026-11-28: se
// reconocen muchas más formas («1.1.», «I.», «A.», la «o» hueca) y en varios niveles.
import { armarListas, type Cuenta } from './listas.ts'

export type { Nodo } from './listas.ts'
import type { Nodo } from './listas.ts'

export interface Informe {
  notas: number
  vacios: number
  listas: number
  subtitulos: number
  espacios: number
  fuentes: number
  /** Fuentes de cuadro que pasaron sin la forma APA 7 (2026-11-16): se dejan como vinieron y se avisa. */
  fuentesSinApa: number
  /** Rótulos «FOTOGRAFÍA N° n» que quedaron sin su imagen. */
  fotosSinImagen: number
}

const vacio = (): Informe => ({ notas: 0, vacios: 0, listas: 0, subtitulos: 0, espacios: 0, fuentes: 0, fuentesSinApa: 0, fotosSinImagen: 0 })

/** ¿Cambió algo? */
export const huboCambios = (i: Informe) => i.notas + i.vacios + i.listas + i.subtitulos + i.espacios + i.fuentes > 0

/** Texto plano de un nodo (las notas al pie no cuentan). */
export function textoDe(n: Nodo): string {
  if (n.type === 'text') return n.text ?? ''
  if (n.type === 'hardBreak') return '\n'
  return (n.content ?? []).map(textoDe).join('')
}

// Nota al final: «[3] Texto» o «[3]Texto».
const RE_NOTA = /^\s*\[(\d{1,3})\]\s*([\s\S]+)$/
// Llamada en el texto: «…Saurama[1] (ruta…».
const RE_LLAMADA = /\[(\d{1,3})\]/g
// Word sin anclas también trae la nota con su número VOLADO: «¹ Texto» (dígitos superíndice de
// Unicode) o un «1» con la marca de superíndice; y la llamada igual («Saurama¹», «Saurama<sup>1</sup>»).
const VOLADOS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const RE_NOTA_VOLADA = /^\s*([⁰¹²³⁴⁵⁶⁷⁸⁹]{1,3})\s*([\s\S]+)$/
// Tras una palabra de tres letras o más, o un signo de cierre: «m²», «km²» y «cm³» son unidades.
const RE_LLAMADA_VOLADA = /(?<=\p{L}{3}|[)\].,;:»"”’])([⁰¹²³⁴⁵⁶⁷⁸⁹]{1,3})(?![⁰¹²³⁴⁵⁶⁷⁸⁹])/gu
const numeroVolado = (t: string) => Number([...t].map((c) => VOLADOS.indexOf(c)).join(''))
const esSup = (c: Nodo) => (c.marks ?? []).some((m) => m.type === 'superscript')

/** Cómo marca Word las notas de este pegado: «[1]», «¹» o un «1» en superíndice. */
type Forma = 'corchete' | 'volado' | 'sup'

/** El número y el texto de una nota del final, y su forma; null si el párrafo no es una nota. */
function leerNota(b: Nodo): { num: number; texto: string; forma: Forma } | null {
  const t = textoDe(b).replace(/\s+/g, ' ').trim()
  let m = RE_NOTA.exec(t)
  if (m) return { num: Number(m[1]), texto: m[2].trim(), forma: 'corchete' }
  m = RE_NOTA_VOLADA.exec(t)
  if (m) return { num: numeroVolado(m[1]), texto: m[2].trim(), forma: 'volado' }
  const primero = (b.content ?? []).find((c) => c.type === 'text' && (c.text ?? '').trim())
  const s = primero && esSup(primero) ? /^\s*(\d{1,3})\s*$/.exec(primero.text ?? '') : null
  if (s) {
    const resto = t.replace(/^\s*\d{1,3}\s*/, '').trim()
    if (resto) return { num: Number(s[1]), texto: resto, forma: 'sup' }
  }
  return null
}
// Subtítulo numerado: «II.1. Estado…», «2.3 Costos», «V.1. Origen…».
const RE_SUBTITULO = /^\s*(?:[IVXLC]+\.\d+(?:\.\d+)*|\d+\.\d+(?:\.\d+)*)\.?\s+\S/
const RE_FOTO = /^\s*FOTOGRAF[ÍI]A\b/i
const RE_FUENTE = /^\s*Fuentes?\s*:\s*/i

const esVacio = (n: Nodo) =>
  n.type === 'paragraph' && !(n.content ?? []).some((c) => c.type !== 'text' && c.type !== 'hardBreak') && !textoDe(n).replace(/[\s ]/g, '')

// --- notas al pie ------------------------------------------------------------

/** Separa las notas «[n] texto» (o «¹ texto», o con el número en superíndice) del final. */
function notasDelFinal(bloques: Nodo[]): { notas: Map<number, string>; desde: number; forma: Forma } {
  const notas = new Map<number, string>()
  let forma: Forma = 'corchete'
  // Hacia atrás: solo párrafos (notas, su continuación o vacíos) y un filete.
  let i = bloques.length
  while (i > 0 && (bloques[i - 1].type === 'paragraph' || bloques[i - 1].type === 'horizontalRule')) i -= 1
  // El bloque de notas empieza en la primera nota de ese tramo.
  let desde = -1
  for (let k = i; k < bloques.length; k += 1) {
    const nota = bloques[k].type === 'paragraph' ? leerNota(bloques[k]) : null
    // La primera nota del bloque es la 1 (o la que sigue a otra): un «1. Texto» suelto no basta.
    if (nota && (nota.num === 1 || nota.forma === 'corchete')) { desde = k; forma = nota.forma; break }
  }
  if (desde < 0) return { notas, desde: bloques.length, forma }
  let actual = 0
  for (let k = desde; k < bloques.length; k += 1) {
    const b = bloques[k]
    if (b.type !== 'paragraph' || esVacio(b)) continue
    const t = textoDe(b).replace(/\s+/g, ' ').trim()
    const m = leerNota(b)
    if (m && m.forma === forma) {
      actual = m.num
      notas.set(actual, m.texto)
    } else if (actual) {
      // Nota de varios párrafos: el resto va con la anterior.
      notas.set(actual, `${notas.get(actual)} ${t}`)
    }
  }
  // El filete que Word pone antes de las notas también sobra.
  while (desde > 0 && (bloques[desde - 1].type === 'horizontalRule' || esVacio(bloques[desde - 1]))) desde -= 1
  return { notas, desde, forma }
}

/** Cambia cada llamada del texto («[n]», «ⁿ» o un «n» en superíndice, según la forma) por la nota n. */
function ponerNotas(n: Nodo, notas: Map<number, string>, usadas: Set<number>, forma: Forma = 'corchete'): Nodo {
  if (n.type === 'text') return n
  if (!n.content) return n
  const content: Nodo[] = []
  const re = forma === 'volado' ? RE_LLAMADA_VOLADA : RE_LLAMADA
  for (const c of n.content) {
    // Superíndice: el nodo de texto entero es la llamada.
    if (forma === 'sup' && c.type === 'text' && esSup(c) && /^\s*\d{1,3}\s*$/.test(c.text ?? '')) {
      const num = Number((c.text ?? '').trim())
      const texto = notas.get(num)
      if (texto) {
        content.push({ type: 'footnote', attrs: { texto } })
        usadas.add(num)
        continue
      }
    }
    re.lastIndex = 0
    if (forma === 'sup' || c.type !== 'text' || !c.text || !re.test(c.text)) {
      content.push(ponerNotas(c, notas, usadas, forma))
      continue
    }
    re.lastIndex = 0
    let ultimo = 0
    for (const m of c.text.matchAll(re)) {
      const num = forma === 'volado' ? numeroVolado(m[1]) : Number(m[1])
      const texto = notas.get(num)
      if (!texto) continue
      const antes = c.text.slice(ultimo, m.index)
      if (antes) content.push({ ...c, text: antes })
      content.push({ type: 'footnote', attrs: { texto } })
      usadas.add(num)
      ultimo = (m.index ?? 0) + m[0].length
    }
    const resto = c.text.slice(ultimo)
    if (resto) content.push({ ...c, text: resto })
  }
  return { ...n, content }
}

// --- espacios ----------------------------------------------------------------

/** Tabuladores y tiras de espacios → un espacio; sin espacios al inicio del párrafo. */
function limpiarEspacios(n: Nodo, informe: Informe): Nodo {
  if (!n.content) return n
  if (n.type === 'paragraph' || n.type === 'heading') {
    const content = n.content.map((c, i) => {
      if (c.type !== 'text' || !c.text) return c
      let t = c.text.replace(/[\t  ]{2,}|\t/g, ' ')
      if (i === 0) t = t.replace(/^[\s ]+/, '')
      if (t !== c.text) informe.espacios += 1
      return { ...c, text: t }
    }).filter((c) => c.type !== 'text' || c.text)
    return { ...n, content }
  }
  return { ...n, content: n.content.map((c) => limpiarEspacios(c, informe)) }
}

// --- documento ---------------------------------------------------------------

/** Ordena los bloques de un nivel (el documento, una celda, un elemento de lista). */
function ordenarBloques(bloquesCrudos: Nodo[], informe: Informe, raiz: boolean): Nodo[] {
  // 1. Las listas ESCRITAS a mano, en todos sus niveles (listas.ts, 2026-11-28). Va primero: lo que
  //    queda después son párrafos de verdad, y así el subtítulo numerado no se lleva un elemento.
  const cuenta: Cuenta = { listas: 0, sublistas: 0, vacios: 0 }
  const bloques = armarListas(bloquesCrudos, cuenta)
  informe.listas += cuenta.listas
  informe.vacios += cuenta.vacios
  const salida: Nodo[] = []
  for (let i = 0; i < bloques.length; i += 1) {
    const b = bloques[i]
    // Párrafo vacío: era el espaciado de Word. Debajo, el rótulo de una foto
    // que no llegó (la imagen deja justamente un párrafo vacío).
    if (esVacio(b)) {
      informe.vacios += 1
      continue
    }
    if (b.type !== 'paragraph') {
      // Tablas y listas: ordenar por dentro (celdas, elementos).
      if (b.content && b.type !== 'heading') {
        salida.push({ ...b, content: b.content.map((c) => (c.content && c.type !== 'paragraph' && c.type !== 'heading' ? { ...c, content: ordenarBloques(c.content, informe, false) } : c)) })
      } else {
        salida.push(b)
      }
      continue
    }
    const t = textoDe(b)
    // Subtítulo numerado corto, sin punto final: título de nivel 3.
    const plano = t.replace(/\s+/g, ' ').trim()
    if (raiz && RE_SUBTITULO.test(plano) && plano.length <= 140 && !/[.;,]$/.test(plano)) {
      informe.subtitulos += 1
      salida.push({ type: 'heading', attrs: { level: 3, textAlign: (b.attrs?.textAlign as string) ?? 'justify' }, content: b.content })
      continue
    }
    // «Fuente: …» justo debajo de un cuadro: pasa a ser la fuente del cuadro.
    const previo = salida[salida.length - 1]
    if (RE_FUENTE.test(plano) && previo?.type === 'table' && !previo.attrs?.fuente) {
      informe.fuentes += 1
      const fuente = plano.replace(RE_FUENTE, '')
      if (!pareceApa(fuente)) informe.fuentesSinApa += 1
      salida[salida.length - 1] = { ...previo, attrs: { ...(previo.attrs ?? {}), fuente } }
      continue
    }
    if (RE_FOTO.test(plano) && plano.length <= 60 && previo?.type !== 'fotografia') informe.fotosSinImagen += 1
    salida.push(b)
  }
  return salida
}

/**
 * Cuántas vueltas como mucho da el ordenado. Armar una lista CAMBIA el vecindario de los párrafos de al
 * lado: una marca que quedó como prosa porque nada la continuaba («• Respetar…») puede resultar el
 * encabezado de la lista que acaba de formarse debajo, y los párrafos de un nivel que no llegó a lista
 * vuelven dentro del elemento de la lista que sí se armó, donde se leen otra vez. Sin repetir hasta que
 * una vuelta no arma nada, el aviso volvía a aparecer tras dar formato y el texto cambiaba en CADA
 * pulsación (Edison, 2026-12-02: «doy formato y me vuelve a aparecer»). Con tres vueltas no quedó
 * ningún caso pendiente en la prueba de convergencia (4000 documentos al azar).
 */
const VUELTAS = 3

/** Los bloques ordenados hasta que una vuelta no arma ninguna lista nueva (ver `VUELTAS`). Lo de cada
 *  vuelta se suma al informe; lo que solo se avisa (fotos sin imagen, fuentes sin APA) se toma de la
 *  primera, que es la que mira el texto tal como llegó. */
function ordenarEstable(bloques: Nodo[], informe: Informe): Nodo[] {
  let act = ordenarBloques(bloques, informe, true)
  for (let vuelta = 1; vuelta < VUELTAS; vuelta += 1) {
    const otra = vacio()
    const sig = ordenarBloques(act, otra, true)
    if (!otra.listas && !otra.vacios && !otra.subtitulos && !otra.fuentes) break
    informe.listas += otra.listas
    informe.vacios += otra.vacios
    informe.subtitulos += otra.subtitulos
    informe.fuentes += otra.fuentes
    act = sig
  }
  return act
}

/** Solo las LISTAS escritas a mano, sin tocar nada más (vacíos, subtítulos, notas).
 *  La usa el pegado venga de donde venga: de un chat, de un PDF, del celular. Un texto pegado de un
 *  sitio cualquiera no espera que le quiten los párrafos en blanco, pero sí que «1.», «2.», «3.»
 *  sea una lista (Edison 2026-11-28). */
export function ordenarListas(doc: Nodo): { doc: Nodo; informe: Informe } {
  const informe = vacio()
  let bloques = doc.content ?? []
  for (let vuelta = 0; vuelta < VUELTAS; vuelta += 1) {
    const cuenta: Cuenta = { listas: 0, sublistas: 0, vacios: 0 }
    const sig = armarListas(bloques, cuenta)
    if (!cuenta.listas && !cuenta.sublistas && !cuenta.vacios) break
    informe.listas += cuenta.listas
    informe.vacios += cuenta.vacios
    bloques = sig
  }
  return { doc: { ...doc, content: bloques.length ? bloques : [{ type: 'paragraph' }] }, informe }
}

/**
 * Las listas escritas de `bloques`, armadas, y el TRAMO que de veras cambió, en índices de bloque: los de
 * `[desde, hasta)` se reemplazan por `bloques`. Sin nada que cambiar, el tramo es vacío.
 *
 * Lo usa el formato automático de la barra. Importa que el tramo sea el MÍNIMO: en edición simultánea,
 * reemplazar el texto entero movería el cursor de los demás y llenaría el historial. Los bloques que el
 * reconocedor no tocó son los mismos objetos que entraron (`armarListas` los devuelve tal cual), así que el
 * tramo se halla comparando por identidad, sin recorrer el texto.
 */
export function tramoDeListas(bloques: Nodo[]): { desde: number; hasta: number; bloques: Nodo[]; informe: Informe } {
  const { doc, informe } = ordenarListas({ type: 'doc', content: bloques })
  const salida = doc.content ?? []
  if (!informe.listas && !informe.vacios) return { desde: 0, hasta: 0, bloques: [], informe }
  let pre = 0
  while (pre < bloques.length && pre < salida.length && bloques[pre] === salida[pre]) pre += 1
  let suf = 0
  while (suf < bloques.length - pre && suf < salida.length - pre && bloques[bloques.length - 1 - suf] === salida[salida.length - 1 - suf]) suf += 1
  return { desde: pre, hasta: bloques.length - suf, bloques: salida.slice(pre, salida.length - suf), informe }
}

/** El documento de Word, ordenado, y lo que se hizo. */
export function ordenarTextoWord(doc: Nodo): { doc: Nodo; informe: Informe } {
  const informe = vacio()
  let bloques = doc.content ?? []
  // 1. Notas al pie: primero, porque el bloque de notas es el final del texto.
  const { notas, desde, forma } = notasDelFinal(bloques)
  if (notas.size) {
    const usadas = new Set<number>()
    const cuerpo = bloques.slice(0, desde).map((b) => ponerNotas(b, notas, usadas, forma))
    if (usadas.size) {
      informe.notas = usadas.size
      // Las notas que no tenían llamada en el texto se quedan como estaban.
      const sobrantes = bloques.slice(desde).filter((b) => {
        const m = b.type === 'paragraph' ? leerNota(b) : null
        return m && !usadas.has(m.num)
      })
      bloques = [...cuerpo, ...sobrantes]
    }
  }
  // 2. Estructura (listas, subtítulos, vacíos, fuentes) y 3. espacios.
  bloques = ordenarEstable(bloques, informe).map((b) => limpiarEspacios(b, informe))
  return { doc: { ...doc, content: bloques.length ? bloques : [{ type: 'paragraph' }] }, informe }
}

/** El informe en una frase, para el aviso del editor. */
export function describirInforme(i: Informe): string {
  const partes: string[] = []
  const n = (k: number, uno: string, varios: string) => { if (k) partes.push(`${k} ${k === 1 ? uno : varios}`) }
  n(i.notas, 'nota al pie', 'notas al pie')
  n(i.listas, 'lista', 'listas')
  n(i.subtitulos, 'subtítulo', 'subtítulos')
  n(i.fuentes, 'fuente de cuadro', 'fuentes de cuadro')
  n(i.vacios, 'párrafo vacío quitado', 'párrafos vacíos quitados')
  if (i.espacios && !partes.length) partes.push('espacios de relleno')
  const hecho = partes.length ? `Ordenado: ${partes.join(', ')}.` : 'El texto ya estaba en orden.'
  const sinApa = i.fuentesSinApa
    ? ` ${i.fuentesSinApa === 1 ? 'Una fuente de cuadro no parece' : `${i.fuentesSinApa} fuentes de cuadro no parecen`} APA 7: corríja${i.fuentesSinApa === 1 ? 'la' : 'las'} en «Título y fuente del cuadro».`
    : ''
  const fotos = i.fotosSinImagen
    ? ` ${fotos1(i.fotosSinImagen)} sin imagen: insértela${i.fotosSinImagen === 1 ? '' : 's'} con el botón «Fotografía» (o cargue el Word completo, que trae las fotos).`
    : ''
  return hecho + sinApa + fotos
}
const fotos1 = (k: number) => (k === 1 ? 'Una fotografía quedó' : `${k} fotografías quedaron`)

/** Lo que queda por ordenar en el documento, o null si está en orden (para ofrecer el botón).
 *  Una sola lista escrita a mano ya basta (2026-11-28): es justo lo que se estaba yendo sin formato. */
export function porOrdenar(doc: Nodo): Informe | null {
  const { informe } = ordenarTextoWord(doc)
  return informe.notas > 0 || informe.listas > 0 || informe.vacios > 5 ? informe : null
}

/** ¿Parece un texto pegado de Word sin ordenar? (se mantiene para quien la importe). */
export const pareceWordSinOrdenar = (doc: Nodo): boolean => porOrdenar(doc) !== null

/** Lo que falta, dicho en el aviso: con nombre y número, no «parece pegado de Word». */
export function describirPendiente(i: Informe): string {
  const partes: string[] = []
  if (i.listas) partes.push(i.listas === 1 ? 'una lista escrita a mano («1.», «1.1.», «I.», viñetas) sin su formato' : `${i.listas} listas escritas a mano («1.», «1.1.», «I.», viñetas) sin su formato`)
  if (i.notas) partes.push(i.notas === 1 ? 'una nota al pie suelta al final' : `${i.notas} notas al pie sueltas al final`)
  if (i.vacios > 5) partes.push(`${i.vacios} párrafos en blanco de relleno`)
  if (!partes.length) return 'Hay texto pegado sin ordenar.'
  return `En este texto hay ${partes.join(', ')}.`
}

/** Lo que falta, en dos o tres palabras, para la línea tenue de la barra (junto al recuento de palabras).
 *  La frase larga (`describirPendiente`) va en su ayuda: la pantalla donde se escribe no es sitio para un
 *  cartel (Edison, 2026-12-02: «ocupa espacio y distrae»). */
export function resumenPendiente(i: Informe): string {
  const partes: string[] = []
  if (i.listas) partes.push(`${i.listas} lista${i.listas === 1 ? '' : 's'} sin formato`)
  if (i.notas) partes.push(`${i.notas} nota${i.notas === 1 ? '' : 's'} al pie suelta${i.notas === 1 ? '' : 's'}`)
  if (i.vacios > 5) partes.push(`${i.vacios} párrafos en blanco`)
  return partes.join(' · ')
}
