// revision.ts — LO QUE SE REVISA ADEMÁS DE LA ORTOGRAFÍA (2026-11-28, pedido de Edison: «con la corrección y otro
// tratamiento»). No es un corrector de estilo ni escribe por nadie: son las reglas que el despacho ya tiene escritas
// en `docs/redaccion-administrativa.md`, convertidas en algo que se puede señalar con el dedo.
//
// Dos niveles, a propósito:
//   «falta» — mecánico y seguro: dos espacios, un espacio antes de la coma, una raya de inciso (§4, pedido de Edison
//             del 2026-10-22), una sigla pluralizada con ese minúscula (§3), comillas rectas (§4), tres puntos.
//   «duda»  — probable, nunca seguro: concordancia de número, «mas» sin tilde. Se muestra distinto y no alarma:
//             la decisión es de quien escribe, que es la regla 0 de la guía («ante la duda, se respeta al autor»).
//
// Cada aviso trae de dónde a dónde va, qué pasa y, cuando se puede arreglar sin pensar, con qué se reemplaza. Lo que
// no se puede arreglar sin entender el texto no trae reemplazo: solo se señala.

export type Nivel = 'falta' | 'duda'

export interface Aviso {
  /** Posición dentro del texto que se revisó. */
  desde: number
  hasta: number
  nivel: Nivel
  /** Qué pasa, en una línea y en palabras de la casa. */
  que: string
  /** Con qué se reemplaza, cuando el arreglo no necesita leer el sentido. */
  porQue?: string
  /** La regla de la guía, para poder ir a ella. */
  regla: string
}

/** Artículos y determinantes en plural: si lo que sigue no lleva plural, algo no concuerda. */
// Sin «los» ni «las» a propósito (2026-11-28, visto en un documento real): ahí son también pronombre átono, y «la
// resolución que las aprueba» salía marcada. El error que atrapaban («los documento») es un dedazo raro; el falso
// aviso era frecuente, y la guía manda respetar al autor ante la duda (§0).
const PLURALES = /^(unos|unas|estos|estas|esos|esas|aquellos|aquellas|mis|tus|sus|nuestros|nuestras|varios|varias|ambos|ambas|muchos|muchas|pocos|pocas|dichos|dichas|sendos|cuyos|cuyas)$/i
/** Palabras que van en plural sin -s, o que no son el sustantivo todavía: no se juzgan. */
const INVARIABLES = new Set([
  'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'más', 'menos', 'demás',
  'mismos', 'mismas', 'otros', 'otras', 'cuales', 'que', 'quienes', 'cuyos', 'cuyas', 'tales', 'mejores', 'peores',
  'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'análisis', 'crisis', 'tesis', 'virus', 'campus', 'estatus',
])

/** Una regla que se aplica al texto corrido de un párrafo. */
interface Regla {
  nombre: string
  patron: RegExp
  nivel: Nivel
  que: string
  regla: string
  /** Qué parte del hallazgo se marca y con qué se reemplaza; `null` descarta el hallazgo. `texto` es la línea
   *  entera, para las reglas que no se pueden juzgar mirando solo el hallazgo. */
  ver: (m: RegExpExecArray, texto: string) => { desde: number; hasta: number; porQue?: string; que?: string } | null
}

const REGLAS: Regla[] = [
  {
    nombre: 'espacios',
    patron: / {2,}/g,
    nivel: 'falta',
    que: 'Dos espacios seguidos.',
    regla: '§9 Errores de digitación',
    ver: (m) => ({ desde: m.index, hasta: m.index + m[0].length, porQue: ' ' }),
  },
  {
    nombre: 'espacio-antes-de-signo',
    patron: / +([,;:.!?)])/g,
    nivel: 'falta',
    que: 'Un espacio antes del signo.',
    regla: '§4 Puntuación',
    ver: (m) => ({ desde: m.index, hasta: m.index + m[0].length, porQue: m[1] }),
  },
  {
    nombre: 'falta-espacio',
    patron: /(?<!\d)([,;])(?=\p{L})/gu,
    nivel: 'falta',
    que: 'Falta el espacio después del signo.',
    regla: '§4 Puntuación',
    ver: (m) => ({ desde: m.index, hasta: m.index + m[0].length, porQue: `${m[1]} ` }),
  },
  {
    nombre: 'raya',
    patron: /\s[—–]\s/g,
    nivel: 'falta',
    que: 'El despacho no usa rayas: un inciso va entre comas.',
    regla: '§4 Puntuación (2026-10-22)',
    ver: (m, texto) => {
      // En un TÍTULO la raya no es un inciso, es un separador, y marcarla sería molestar (2026-11-28, visto en un
      // proyecto de ley real: «DISPOSICIÓN COMPLEMENTARIA FINAL — INCORPORACIÓN DE…»).
      if (texto === texto.toUpperCase()) return null
      // Entre números es un rango, y el rango va con «a» (Edison, 2026-11-14).
      const rango = /\d\s*$/.test(texto.slice(0, m.index)) && /^\s*\d/.test(texto.slice(m.index + m[0].length))
      return rango
        ? { desde: m.index, hasta: m.index + m[0].length, porQue: ' a ', que: 'Un rango va con «a», no con raya.' }
        : { desde: m.index, hasta: m.index + m[0].length, porQue: ', ' }
    },
  },
  {
    nombre: 'comilla-recta',
    patron: /"/g,
    nivel: 'falta',
    que: 'Comilla recta: las del despacho son “ ”.',
    regla: '§4 Puntuación',
    ver: (m) => ({ desde: m.index, hasta: m.index + 1 }),
  },
  {
    nombre: 'tres-puntos',
    patron: /\.{3}/g,
    nivel: 'falta',
    que: 'Tres puntos sueltos: va el signo de puntos suspensivos.',
    regla: '§4 Puntuación',
    ver: (m) => ({ desde: m.index, hasta: m.index + 3, porQue: '…' }),
  },
  {
    nombre: 'sigla-pluralizada',
    patron: /(?<![\p{L}\p{M}])(\p{Lu}{2,})s(?![\p{L}\p{M}])/gu,
    nivel: 'falta',
    que: 'Una sigla no se pluraliza con ese: «las UGEL», no «las UGELs».',
    regla: '§3 Siglas y acrónimos',
    ver: (m) => ({ desde: m.index, hasta: m.index + m[0].length, porQue: m[1] }),
  },
  {
    nombre: 'de-el',
    patron: /(?<![\p{L}\p{M}])([Dd]e|[Aa]) el(?![\p{L}\p{M}])(?!\s+\p{Lu})/gu,
    nivel: 'falta',
    que: 'Se contrae: «del», «al».',
    regla: '§5 Concordancia',
    ver: (m) => ({
      desde: m.index, hasta: m.index + m[0].length,
      porQue: m[1].toLowerCase() === 'a' ? (m[1] === 'A' ? 'Al' : 'al') : (m[1] === 'De' ? 'Del' : 'del'),
    }),
  },
  {
    nombre: 'y-ante-i',
    patron: /(?<![\p{L}\p{M}])y (?=[iI](?!e|a)|[hH]i(?!e|a))/gu,
    nivel: 'falta',
    que: 'Antes de palabra que empieza con i-, la conjunción es «e».',
    regla: '§5 Concordancia',
    ver: (m) => ({ desde: m.index, hasta: m.index + 1, porQue: 'e' }),
  },
  {
    nombre: 'o-ante-o',
    patron: /(?<![\p{L}\p{M}])o (?=[oO]|[hH]o)/gu,
    nivel: 'falta',
    que: 'Antes de palabra que empieza con o-, la conjunción es «u».',
    regla: '§5 Concordancia',
    ver: (m) => ({ desde: m.index, hasta: m.index + 1, porQue: 'u' }),
  },
  {
    nombre: 'mas',
    patron: /(?<![\p{L}\p{M}])mas(?![\p{L}\p{M}])(?!\s+que[\s,.])/gu,
    nivel: 'duda',
    que: '¿Quería decir «más»? «Mas» sin tilde solo significa «pero».',
    regla: '§1 Ortografía y tildación',
    ver: (m) => ({ desde: m.index, hasta: m.index + 3, porQue: 'más' }),
  },
  {
    nombre: 'concordancia-numero',
    patron: /(?<![\p{L}\p{M}])(\p{L}+)\s+(\p{L}+)(?![\p{L}\p{M}])/gu,
    nivel: 'duda',
    que: 'Parece que no concuerdan en número.',
    regla: '§5 Concordancia',
    ver: (m) => {
      const [, determinante, palabra] = m
      if (!PLURALES.test(determinante)) return null
      const baja = palabra.toLowerCase()
      if (baja.endsWith('s') || INVARIABLES.has(baja) || palabra.length < 4) return null
      if (/^\p{Lu}/u.test(palabra)) return null              // un nombre propio no se juzga
      const desde = m.index + determinante.length + 1
      return { desde, hasta: desde + palabra.length, porQue: `${palabra}s` }
    },
  },
]

/** Los avisos de un texto corrido (el de un párrafo o el de una celda). */
export function revisarTexto(texto: string): Aviso[] {
  const avisos: Aviso[] = []
  for (const regla of REGLAS) {
    regla.patron.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = regla.patron.exec(texto)) !== null) {
      if (m[0].length === 0) { regla.patron.lastIndex++; continue }
      const donde = regla.ver(m, texto)
      if (donde) avisos.push({ ...donde, nivel: regla.nivel, que: donde.que ?? regla.que, regla: regla.regla })
    }
  }
  return avisos.sort((a, b) => a.desde - b.desde)
}

// — Lo que solo se ve mirando el documento entero —

export interface Desigualdad {
  que: string
  formas: { forma: string; veces: number }[]
  regla: string
}

const UNIFORMES: { que: string; regla: string; patron: RegExp; forma: (m: RegExpExecArray) => string }[] = [
  {
    que: 'El número de ley se escribe de dos maneras.',
    regla: '§8 Consistencia de referencias',
    patron: /(?<![\p{L}\p{M}])Ley\s+(N\s*[°ºo]\.?|No\.?|Nro\.?|núm\.?|N\.º)\s*\d/giu,
    forma: (m) => `Ley ${m[1].replace(/\s+/g, '')}`,
  },
  {
    que: 'Las fechas van de dos maneras.',
    regla: '§8 Consistencia de fechas',
    patron: /(?<![\p{L}\p{M}\d])(\d{1,2}\/\d{1,2}\/\d{2,4}|\d{1,2}-\d{1,2}-\d{2,4}|\d{1,2}\s+de\s+\p{L}+\s+de\s+\d{4})(?![\p{L}\p{M}\d])/gu,
    forma: (m) => (/de/.test(m[1]) ? 'día de mes de año' : (m[1].includes('/') ? 'dd/mm/aaaa' : 'dd-mm-aaaa')),
  },
]

/** Lo que el documento escribe de dos maneras distintas: no está mal, está disparejo (§8). */
export function revisarDocumento(texto: string): Desigualdad[] {
  const salida: Desigualdad[] = []
  for (const regla of UNIFORMES) {
    const cuenta = new Map<string, number>()
    regla.patron.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = regla.patron.exec(texto)) !== null) {
      const forma = regla.forma(m)
      cuenta.set(forma, (cuenta.get(forma) ?? 0) + 1)
    }
    if (cuenta.size > 1) {
      salida.push({
        que: regla.que, regla: regla.regla,
        formas: [...cuenta.entries()].map(([forma, veces]) => ({ forma, veces })).sort((a, b) => b.veces - a.veces),
      })
    }
  }
  return salida
}
