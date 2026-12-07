// LAS FUENTES QUE PUEDEN LLENAR UNA NOTA AL PIE (2026-12-03).
//
// El diálogo de la nota al pie era un recuadro vacío: la referencia se tecleaba entera, a mano, cada vez. Por eso un
// proyecto de ley acaba con «Degregori, op. cit., p. 39» repetido quince veces, que no es APA 7 ni se puede verificar,
// mientras la referencia completa ya estaba escrita en el expediente (en Qillqa, `proyecto_fuentes`).
//
// Aquí vive solo lo que no depende de ningún módulo: la forma de una fuente ofrecible, la búsqueda y cómo se mete la
// referencia elegida en el texto de la nota. QUIÉN las ofrece y EN QUÉ ORDEN es cosa del anfitrión, que es el único
// que sabe qué sustenta qué: Qillqa pone primero las que sustentan el artículo donde está el cursor; Yachay, las de
// su estudio. La barra solo las muestra. Puro; pruebas en `web/pruebas/fuenteDeNota.test.ts`.

/** Una fuente del expediente que se puede poner en una nota al pie, ya en APA 7 (`@qillqa/tiqsi/apa`). */
export interface FuenteDeNota {
  id: string | number
  /** La referencia COMPLETA, tal como debe quedar escrita en la nota. */
  referencia: string
  /** Una línea tenue que dice por qué se ofrece («Sustenta el artículo 7», «Fuente del proyecto»). */
  porque?: string
}

const llano = (t: unknown) =>
  String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Las fuentes que coinciden con lo tecleado: todas sus palabras, sin tildes ni mayúsculas, en la referencia o en el
 * porqué. CONSERVA el orden que trae el anfitrión, que es el que importa.
 */
export function fuentesQueCoinciden(fuentes: readonly FuenteDeNota[], busca: string): FuenteDeNota[] {
  const palabras = llano(busca).split(/\s+/).filter(Boolean)
  if (!palabras.length) return [...fuentes]
  return fuentes.filter((f) => {
    const donde = `${llano(f.referencia)} ${llano(f.porque)}`
    return palabras.every((p) => donde.includes(p))
  })
}

/**
 * El texto de la nota después de poner una referencia. Si la nota estaba vacía, es la referencia; si ya decía algo,
 * la referencia va al final, separada por «; », para que una misma nota pueda citar dos obras y para que después se
 * le pueda añadir a mano «, p. 39». Una referencia que ya está no se repite.
 */
export function conLaReferencia(texto: string, referencia: string): string {
  const t = String(texto ?? '').trim()
  const r = String(referencia ?? '').replace(/\s+/g, ' ').trim()
  if (!r || t.includes(r)) return t
  if (!t) return r
  return `${t.replace(/[;,.\s]+$/, '')}; ${r}`
}
