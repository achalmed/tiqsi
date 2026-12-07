/**
 * listas — reconocer las listas ESCRITAS a mano y volverlas listas de verdad (2026-11-28).
 *
 * Lo que pasaba (Edison, revisión de doce oficios ya firmados): el redactor pega el texto —de Word,
 * de un chat, de un PDF— y la numeración viaja como TEXTO al principio de cada párrafo. Nadie le da
 * después el formato en la barra, y el PDF sale con los números al ras del margen, sin sangría
 * francesa y sin niveles. `ordenarWord` solo reconocía la forma del portapapeles de Word («1.» y DOS
 * o más espacios), así que no entraba ninguno de los casos reales:
 *
 *   · «1.¿Cuál es el estado…» (sin espacio) y «1. Autorizar…» (un espacio).
 *   · «1.1. Informe detallado…», «2.3. Remita…»: varios niveles con numeración compuesta.
 *   · «I. BOLSAS DE HORAS», «II. CONTRATACIONES»: romanos, con su lista arábiga debajo.
 *   · «A. DISPOSICIÓN COMPLEMENTARIA…», «B. …»: letras.
 *   · «o Mantenimiento Integral:»: la viñeta hueca de Word, que llega como la letra «o».
 *   · «- la ampliación presupuestaria», «• Provías»: guiones y viñetas.
 *
 * El guardián contra el falso positivo NO son los espacios (un «1. Proyecto de Ley 10299» en prosa
 * los tiene igual) sino la SECUENCIA: una marca abre lista solo si otra la continúa (1 → 2 → 3,
 * a → b, I → II) o si cuelga de la lista que ya está abierta (1.1 bajo 1.). Una marca suelta se
 * queda como estaba. Así se comporta el autoformato de Word, que es lo que el redactor espera.
 *
 * Es puro (sin editor ni navegador): lo usan el pegado, el botón «Ordenar texto» de la barra y las
 * pruebas (`node --test`).
 */

export interface Nodo {
  type: string
  attrs?: Record<string, unknown>
  content?: Nodo[]
  text?: string
  marks?: { type: string; attrs?: Record<string, unknown> }[]
}

/** Lo que va DESPUÉS del número. Vive aquí, en el módulo puro, porque `MarcaLista` necesita TipTap
 *  y las pruebas de este reconocedor corren con Node a secas. */
export type DelimLista = '.' | ')' | '()' | ':' | '.-' | '°'

/** Los ordinales escritos, en su forma canónica (la que se vuelve a escribir). */
export const ORDINALES = [
  'PRIMERO', 'SEGUNDO', 'TERCERO', 'CUARTO', 'QUINTO', 'SEXTO', 'SÉPTIMO', 'OCTAVO', 'NOVENO', 'DÉCIMO',
  'UNDÉCIMO', 'DUODÉCIMO', 'DECIMOTERCERO', 'DECIMOCUARTO', 'DECIMOQUINTO', 'DECIMOSEXTO', 'DECIMOSÉPTIMO',
  'DECIMOCTAVO', 'DECIMONOVENO', 'VIGÉSIMO',
]
/** En femenino: las disposiciones complementarias («PRIMERA.-», «SEGUNDA.-»). */
export const ORDINALES_A = ORDINALES.map((o) => o.replace(/O$/, 'A'))

/** Las familias de marca que se reconocen. */
export type Familia =
  | 'vineta'
  | 'arabigo'
  | 'compuesto'
  | 'romanoMayus'
  | 'romanoMinus'
  | 'letraMayus'
  | 'letraMinus'
  | 'ordinal'
  | 'ordinala'

/** Lo que va DESPUÉS del número: «1.», «1)», «(1)», «1.-», «1°» o «PRIMERO:». */
export type Delim = DelimLista

export interface Marca {
  familia: Familia
  /** El ordinal que representa: «c)» → 3, «IV.» → 4, «2.3.» → 3. Las viñetas, 0. */
  valor: number
  /** Numeración compuesta: «2.3.» → [2, 3]. Las demás familias, [valor]. */
  ruta: number[]
  delim: Delim
  /** El carácter de la viñeta («•», «o», «-»); vacío en las demás familias. */
  vineta: string
  /** Cuántos caracteres ocupa la marca (con sus espacios) al inicio del párrafo. */
  largo: number
}

/** `type` de `orderedList` por familia (null = arábiga, la de siempre). */
const TIPO_LISTA: Record<Familia, string | null> = {
  vineta: null,
  arabigo: null,
  compuesto: null,
  romanoMayus: 'I',
  romanoMinus: 'i',
  letraMayus: 'A',
  letraMinus: 'a',
  ordinal: 'ordinal',
  ordinala: 'ordinala',
}

// --- leer la marca de un párrafo ---------------------------------------------

const ESP = '[ \\t\\u00a0\\u2007\\u202f]'
// Viñetas que se reconocen sin exigir espacio después (ninguna es letra ni signo de puntuación común).
const VINETAS = '•·∙▪▫◦‣○●◆■□➢➣✦✧✓✔✗»'

/**
 * Word (y quien copia de un PDF) mezcla símbolos que son la MISMA viñeta: «·», «●» y «•» son la
 * redonda; «o», «○» y «▫», la hueca. Se comparan ya normalizados, así que una lista escrita con dos
 * símbolos equivalentes no se parte en dos ni abre una sublista que nadie pidió. Las cuatro formas
 * son las que el sistema sabe escribir (MarcaLista.VINETAS).
 */
const NORMAL_VINETA: Record<string, string> = {
  '•': '•', '·': '•', '∙': '•', '●': '•', '◆': '•', '➢': '•', '➣': '•', '✦': '•', '✧': '•',
  '◦': '◦', '○': '◦', o: '◦', '▫': '◦',
  '▪': '▪', '■': '▪', '□': '▪', '‣': '▪', '✓': '▪', '✔': '▪', '✗': '▪',
  '-': '–', '–': '–', '—': '–', '*': '–', '+': '–', '»': '–',
}
export const normalizarVineta = (c: string): string => NORMAL_VINETA[c] ?? '•'
const RE_VINETA = new RegExp(`^${ESP}*([${VINETAS}])${ESP}*(?=\\S)`)
// Guion, asterisco y cruz: exigen espacio («-5 %» o «*1» no son listas).
const RE_VINETA_FLOJA = new RegExp(`^${ESP}*([-–—*+])${ESP}+(?=\\S)`)
// La viñeta hueca de Word llega como la letra «o» en Courier. Solo cuenta si lo que sigue NO es
// minúscula: «o bien, …» es la conjunción; «o Mantenimiento Integral:» es una viñeta.
const RE_VINETA_O = new RegExp(`^${ESP}*(o)${ESP}+(?=[^\\s\\p{Ll}])`, 'u')
// Numeración compuesta: «2.3.», «1.1.1)», «3.2 Texto».
const RE_COMPUESTO = new RegExp(`^${ESP}*(\\d{1,3}(?:\\.\\d{1,3}){1,3})([.)])?${ESP}*(?=\\S)`)
// «1.-», «A.-», «PRIMERO.-»: la forma del documento administrativo peruano. Va ANTES que el punto
// solo, o «1.» se llevaría la marca y dejaría el guion pegado al texto (2026-11-28).
const RE_ARABIGO_GUION = new RegExp(`^${ESP}*(\\d{1,3})\\.-${ESP}*(?=\\S)`)
// «1°», «2°.»: el grado como delimitador («Artículo 1°» no entra: empieza con palabra).
const RE_GRADO = new RegExp(`^${ESP}*(\\d{1,3})[°º]\\.?${ESP}+(?=\\S)`)
// «1.», «12)» — con o sin espacio: «1.¿Cuál es…» es lo que más llega. Nunca si sigue un dígito
// («9.00 horas», «1.500 soles» los toma el compuesto, que valida sus tramos).
const RE_ARABIGO = new RegExp(`^${ESP}*(\\d{1,3})([.)])(?!\\d)${ESP}*(?=\\S)`)
const RE_PARENTESIS = new RegExp(`^${ESP}*\\((\\d{1,3})\\)${ESP}*(?=\\S)`)
// Una letra o un romano: siempre con espacio después (una letra pegada al texto es una abreviatura).
const RE_LETRA = new RegExp(`^${ESP}*([A-Za-z]{1,8})(\\.-|[.)])${ESP}+(?=\\S)`)
const RE_LETRA_PAR = new RegExp(`^${ESP}*\\(([A-Za-z]{1,8})\\)${ESP}+(?=\\S)`)
// Los ORDINALES escritos: «PRIMERO:», «SEGUNDA.-», «TERCERO.». Se guardan por su número y se vuelven
// a escribir con la palabra canónica, así que solo entra lo que está en el cuadro de MarcaLista: un
// «DÉCIMO PRIMERO» no se reconoce, porque el sistema lo reescribiría como «UNDÉCIMO».
const RE_ORDINAL = new RegExp(`^${ESP}*([A-Za-zÁÉÍÓÚáéíóú]{5,14})${ESP}*(\\.-|[.:)])${ESP}+(?=\\S)`)
const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
const NUM_ORDINAL = new Map<string, [number, Familia]>()
ORDINALES.forEach((p, i) => NUM_ORDINAL.set(sinTildes(p), [i + 1, 'ordinal']))
ORDINALES_A.forEach((p, i) => NUM_ORDINAL.set(sinTildes(p), [i + 1, 'ordinala']))

const ROMANOS: [string, number][] = [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]]

/** El valor de un romano bien escrito («IV» → 4); 0 si no lo es («IIII», «LCD»). */
export function deRomano(s: string): number {
  const t = s.toUpperCase()
  let resto = t
  let valor = 0
  for (const [signo, n] of ROMANOS) {
    while (resto.startsWith(signo)) { valor += n; resto = resto.slice(signo.length) }
  }
  // Solo vale si se escribe igual de vuelta (así «IIII» o «VX» quedan fuera).
  return resto === '' && aRomano(valor) === t ? valor : 0
}

/** El romano de un número («4» → «IV»); vacío fuera de 1..3999. */
export function aRomano(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return ''
  let resto = n
  let salida = ''
  for (const [signo, v] of ROMANOS) {
    while (resto >= v) { salida += signo; resto -= v }
  }
  return salida
}

const marca = (familia: Familia, valor: number, delim: Delim, largo: number, ruta?: number[], vineta = ''): Marca =>
  ({ familia, valor, delim, largo, ruta: ruta ?? [valor], vineta })

/**
 * Las LECTURAS posibles de la marca con que empieza un párrafo, de la más probable a la menos
 * («I.» es el romano 1 y también la letra 9: decide quien arma la lista, según lo que ya esté
 * abierto). Vacío si el párrafo no empieza con marca.
 */
export function leerMarca(texto: string): Marca[] {
  const v = RE_VINETA.exec(texto) ?? RE_VINETA_FLOJA.exec(texto) ?? RE_VINETA_O.exec(texto)
  if (v) return [marca('vineta', 0, '.', v[0].length, [0], normalizarVineta(v[1]))]
  const c = RE_COMPUESTO.exec(texto)
  if (c) {
    const ruta = c[1].split('.').map(Number)
    // Tramos de 1 a 99 («1.500 soles» no es una lista) y, sin punto final, lo que sigue no puede ser
    // minúscula («1.5 millones» tampoco lo es).
    const sano = ruta.every((n) => n >= 1 && n <= 99)
    const cierra = Boolean(c[2]) || !/^\p{Ll}/u.test(texto.slice(c[0].length))
    if (sano && cierra) return [marca('compuesto', ruta[ruta.length - 1], (c[2] as Delim) ?? '.', c[0].length, ruta)]
  }
  const ag = RE_ARABIGO_GUION.exec(texto)
  if (ag && Number(ag[1]) >= 1) return [marca('arabigo', Number(ag[1]), '.-', ag[0].length)]
  const g = RE_GRADO.exec(texto)
  if (g && Number(g[1]) >= 1) return [marca('arabigo', Number(g[1]), '°', g[0].length)]
  const a = RE_ARABIGO.exec(texto)
  if (a && Number(a[1]) >= 1) return [marca('arabigo', Number(a[1]), a[2] as Delim, a[0].length)]
  const ap = RE_PARENTESIS.exec(texto)
  if (ap && Number(ap[1]) >= 1) return [marca('arabigo', Number(ap[1]), '()', ap[0].length)]
  const o = RE_ORDINAL.exec(texto)
  if (o) {
    const dato = NUM_ORDINAL.get(sinTildes(o[1]))
    if (dato) return [marca(dato[1], dato[0], o[2] as Delim, o[0].length)]
  }
  const l = RE_LETRA.exec(texto) ?? RE_LETRA_PAR.exec(texto)
  if (!l) return []
  const delim: Delim = l[0].includes('(') ? '()' : (l[2] as Delim)
  const signo = l[1]
  const mayus = signo === signo.toUpperCase()
  const salida: Marca[] = []
  const romano = deRomano(signo)
  if (romano) salida.push(marca(mayus ? 'romanoMayus' : 'romanoMinus', romano, delim, l[0].length))
  if (signo.length === 1) {
    const letra = signo.toLowerCase().charCodeAt(0) - 96
    if (letra >= 1 && letra <= 26) salida.push(marca(mayus ? 'letraMayus' : 'letraMinus', letra, delim, l[0].length))
  }
  return salida
}

// --- armar las listas --------------------------------------------------------

const textoLlano = (n: Nodo): string => {
  if (n.type === 'text') return n.text ?? ''
  if (n.type === 'hardBreak') return '\n'
  return (n.content ?? []).map(textoLlano).join('')
}

const esParrafoVacio = (n: Nodo) =>
  n.type === 'paragraph' && !(n.content ?? []).some((c) => c.type !== 'text' && c.type !== 'hardBreak') && !textoLlano(n).replace(/[\s ]/g, '')

/** El párrafo sin los primeros `largo` caracteres (la marca puede venir partida en varios trozos). */
export function sinMarca(p: Nodo, largo: number): Nodo {
  const content = [...(p.content ?? [])]
  let quitar = largo
  while (quitar > 0 && content.length) {
    const c = content[0]
    if (c.type !== 'text' || !c.text) break
    if (c.text.length <= quitar) { quitar -= c.text.length; content.shift() } else { content[0] = { ...c, text: c.text.slice(quitar) }; quitar = 0 }
  }
  // Un espacio de sobra al inicio (la marca venía partida) no debe quedar.
  const primero = content[0]
  if (primero?.type === 'text' && primero.text) content[0] = { ...primero, text: primero.text.replace(/^[\s ]+/, '') }
  const attrs = { ...(p.attrs ?? {}) }
  // Dentro de la lista manda la sangría de la lista, no la del párrafo.
  delete attrs.sangria
  delete attrs.sangriaTipo
  return { ...p, attrs, content: content.filter((c) => c.type !== 'text' || c.text) }
}

interface Nivel {
  familia: Familia
  delim: Delim
  vineta: string
  /** Para la numeración compuesta: los tramos del padre («2.3.» dentro de la lista 2 → [2]). */
  prefijo: number[]
  inicio: number
  siguiente: number
  /** El contenido de cada elemento (su párrafo y, si las tiene, sus sublistas). */
  items: Nodo[][]
  /** Los párrafos tal como vinieron, por si al cerrar resulta que no era una lista. */
  crudos: Nodo[]
  /** ¿Cuelga de otro nivel? (decide la sangría y si la etiqueta hereda la del padre). */
  anidado: boolean
  /** Sublistas ESCRITAS a mano que se le armaron dentro. Una marca sola con su sublista escrita sí era
   *  el encabezado de una lista; una marca sola que solo se tragó una lista que YA estaba, no (2026-12-02). */
  hijas: number
  /** Párrafos vacíos que se saltaron dentro de este nivel. Se cuentan al cerrarlo y solo si resultó ser
   *  lista: si se deshace, vuelven con los crudos y no se quitó nada. */
  vacios: number
}

/** ¿La marca continúa este nivel? */
function continua(n: Nivel, m: Marca): boolean {
  if (n.familia !== m.familia) return false
  if (m.familia === 'vineta') return m.vineta === n.vineta
  if (n.delim !== m.delim) return false
  if (m.familia === 'compuesto') {
    return m.ruta.length === n.prefijo.length + 1
      && n.prefijo.every((v, i) => v === m.ruta[i])
      && m.ruta[m.ruta.length - 1] === n.siguiente
  }
  return m.valor === n.siguiente
}

/** La viñeta de PRIMER nivel de Word. Un «•» debajo de una lista numerada abre una lista hermana,
 *  no una sublista; las de segundo y tercer nivel («o», «◦», «▪», el guion) sí cuelgan. */
const VINETAS_RAIZ = '•'

/**
 * Las familias que NUNCA cuelgan de otra lista. Los ORDINALES escritos («PRIMERA.-», «SEGUNDO:») titulan en
 * el documento administrativo peruano las disposiciones complementarias de una ley y los acuerdos de una
 * moción o una resolución: van siempre al ras, nunca como punto de la lista de arriba. Sin esto,
 * «2. Acceder al debido procedimiento» seguido de «PRIMERA.- La presente ley entra en vigencia» metía la
 * disposición DENTRO del último derecho, y así salía en el PDF (2026-12-02, Edison).
 */
const SIEMPRE_DE_RAIZ: readonly Familia[] = ['ordinal', 'ordinala']

/** ¿La marca puede ABRIR una lista colgada de `padre` (o de la raíz, si no hay)? */
function abre(m: Marca, padre: Nivel | null): boolean {
  if (padre && SIEMPRE_DE_RAIZ.includes(m.familia)) return false
  if (m.familia === 'vineta') return !(padre && padre.familia !== 'vineta' && VINETAS_RAIZ.includes(m.vineta))
  if (m.familia === 'compuesto') {
    // Bajo su padre («1.1» dentro de la lista cuyo item en curso es el 1) o suelta, si empieza en 1.
    if (padre && padre.familia !== 'vineta') {
      const actual = [...padre.prefijo, padre.siguiente - 1]
      return m.ruta.length === actual.length + 1 && actual.every((v, i) => v === m.ruta[i])
    }
    return m.ruta[m.ruta.length - 1] === 1
  }
  return m.valor === 1
}

/** La lectura preferida entre las posibles al abrir: la que empieza en 1 y, si no, la primera. */
const preferida = (ms: Marca[], padre: Nivel | null): Marca | null =>
  ms.find((m) => abre(m, padre)) ?? null

const nuevoNivel = (m: Marca, anidado: boolean): Nivel => ({
  familia: m.familia,
  delim: m.delim,
  vineta: m.vineta,
  prefijo: m.familia === 'compuesto' ? m.ruta.slice(0, -1) : [],
  inicio: m.valor,
  siguiente: m.valor,
  items: [],
  crudos: [],
  anidado,
  hijas: 0,
  vacios: 0,
})

/** El nivel ya armado → el nodo `bulletList` / `orderedList` del editor. */
function aNodo(n: Nivel): Nodo {
  const items = n.items.map((contenido) => ({ type: 'listItem', content: contenido.length ? contenido : [{ type: 'paragraph' }] }))
  if (n.familia === 'vineta') return { type: 'bulletList', content: items }
  const attrs: Record<string, unknown> = {}
  const tipo = TIPO_LISTA[n.familia]
  if (tipo) attrs.type = tipo
  // `start` siempre, como lo escribe el propio editor (el JSON del esquema lleva el valor por omisión).
  attrs.start = n.inicio
  // El delimitador, SIEMPRE: «1.» y «1)» son dos listas distintas y el PDF debe salir con el que se
  // escribió. Sin el atributo (documentos de antes) manda el de siempre (MarcaLista.delimPorOmision).
  attrs.delim = n.delim
  if (n.familia === 'compuesto') {
    // El prefijo escrito es lo que se ve en el editor; anidada, además, la etiqueta se arma con la
    // del padre (en LaTeX `label*`), así sigue bien si se reordena.
    attrs.prefijo = `${n.prefijo.join('.')}.`
    if (n.anidado) attrs.conPadre = true
  }
  return { type: 'orderedList', attrs, content: items }
}

export interface Cuenta {
  /** Listas armadas en este nivel (las de raíz del documento). */
  listas: number
  /** Las que cuelgan de un elemento de otra (segundo y tercer nivel). */
  sublistas: number
  /** Párrafos vacíos que separaban elementos y se quitaron. */
  vacios: number
}

/**
 * Los bloques de un nivel con sus listas escritas ya armadas. `minimo` es cuántos elementos exige
 * una lista de raíz para valer (dos: una marca suelta es prosa).
 */
export function armarListas(bloques: Nodo[], cuenta: Cuenta, minimo = 2): Nodo[] {
  const salida: Nodo[] = []
  const pila: Nivel[] = []

  /** Cierra los niveles desde el final hasta `hasta` (inclusive) y los vuelca donde corresponda. */
  const cerrarHasta = (hasta: number) => {
    while (pila.length > hasta) {
      const n = pila.pop()!
      const padre = pila[pila.length - 1] ?? null
      const destino = padre ? padre.items[padre.items.length - 1] : salida
      // Un nivel de raíz con un solo elemento no era lista: vuelven sus bloques tal como vinieron.
      // Salvo que le cuelgue una sublista ESCRITA: entonces sí era el encabezado de una lista.
      if (!n.anidado && n.items.length < minimo && !n.hijas) { destino.push(...n.crudos); continue }
      // Se cuentan las listas de RAÍZ: decir «12 listas» cuando son seis con su sublista confunde.
      if (padre) { cuenta.sublistas += 1; padre.hijas += 1 } else cuenta.listas += 1
      cuenta.vacios += n.vacios
      destino.push(aNodo(n))
    }
  }

  for (let i = 0; i < bloques.length; i += 1) {
    const b = bloques[i]
    if (esParrafoVacio(b)) {
      // Un vacío entre elementos no corta la lista; uno al final del documento, tampoco.
      // El vacío se salta, pero queda en los crudos del nivel: si al cerrarlo resulta que no era lista,
      // el texto vuelve ENTERO como vino (antes se perdían los vacíos y la cuenta decía que se quitó algo).
      const tope = pila[pila.length - 1]
      if (tope) { tope.vacios += 1; tope.crudos.push(b); continue }
      salida.push(b)
      continue
    }
    // Una lista que YA era lista, justo debajo de un elemento: pasa a colgar de él (así los dos
    // niveles se ven como tales; antes el segundo quedaba al ras del primero). No cuenta como sublista
    // escrita: un párrafo con una marca suelta encima de una lista ya formateada NO es el encabezado de
    // una lista (2026-12-02, Edison: «doy formato y el aviso vuelve a aparecer»). Si lo fuera, cada
    // pasada se tragaría un párrafo más y el aviso volvería con una cuenta nueva.
    if ((b.type === 'bulletList' || b.type === 'orderedList') && pila.length) {
      const nivel = pila[pila.length - 1]
      nivel.items[nivel.items.length - 1].push(b)
      nivel.crudos.push(b)
      continue
    }
    const marcas = b.type === 'paragraph' ? leerMarca(textoLlano(b)) : []
    if (!marcas.length) {
      // Párrafo SIN marca con una lista abierta: es la continuación del elemento en curso si justo
      // después sigue el elemento que toca («1. Texto… / sigue el mismo punto / 2. Texto»); un
      // párrafo de cierre, en cambio, cierra la lista, porque lo que viene después no la continúa.
      const tope = pila[pila.length - 1]
      const sig = tope && b.type === 'paragraph' ? bloques.slice(i + 1).find((x) => !esParrafoVacio(x)) : undefined
      const marcasSig = sig?.type === 'paragraph' ? leerMarca(textoLlano(sig)) : []
      if (tope && marcasSig.some((m) => continua(tope, m))) {
        tope.items[tope.items.length - 1].push(sinMarca(b, 0))
        tope.crudos.push(b)
        continue
      }
      cerrarHasta(0)
      salida.push(b)
      continue
    }
    // ¿Continúa algún nivel abierto? (del más hondo al más alto).
    let seguido = -1
    let elegida: Marca | null = null
    for (let k = pila.length - 1; k >= 0; k -= 1) {
      const m = marcas.find((x) => continua(pila[k], x))
      if (m) { seguido = k; elegida = m; break }
    }
    if (elegida && seguido >= 0) {
      cerrarHasta(seguido + 1)
      const n = pila[seguido]
      n.items.push([sinMarca(b, elegida.largo)])
      n.crudos.push(b)
      n.siguiente = elegida.familia === 'vineta' ? 0 : elegida.valor + 1
      continue
    }
    // ¿Abre un nivel más hondo bajo el elemento en curso?
    const padre = pila[pila.length - 1] ?? null
    const honda = padre ? preferida(marcas, padre) : null
    if (honda) {
      const n = nuevoNivel(honda, true)
      n.items.push([sinMarca(b, honda.largo)])
      n.crudos.push(b)
      n.siguiente = honda.familia === 'vineta' ? 0 : honda.valor + 1
      pila.push(n)
      continue
    }
    // Si no, empieza una lista nueva en este nivel. Se abre con CUALQUIER valor (una lista puede
    // venir cortada y empezar en 3); que valga o no lo decide el mínimo de elementos al cerrarla.
    cerrarHasta(0)
    const m = preferida(marcas, null) ?? marcas[0]
    const n = nuevoNivel(m, false)
    n.items.push([sinMarca(b, m.largo)])
    n.crudos.push(b)
    n.siguiente = m.familia === 'vineta' ? 0 : m.valor + 1
    pila.push(n)
  }
  cerrarHasta(0)
  return salida
}
