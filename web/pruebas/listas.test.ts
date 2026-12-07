// Las listas escritas a mano que el editor reconoce (src/editor/listas.ts). Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/listas.test.ts
// Los casos vienen de doce oficios reales que salieron sin formato (Edison, 2026-11-28).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aRomano, armarListas, deRomano, leerMarca, type Cuenta, type Nodo } from '../src/editor/listas.ts'
import { ordenarListas, ordenarTextoWord, porOrdenar, resumenPendiente, tramoDeListas } from '../src/editor/ordenarWord.ts'

const p = (texto: string): Nodo => ({ type: 'paragraph', attrs: { textAlign: 'justify' }, content: texto ? [{ type: 'text', text: texto }] : [] })
const cuenta = (): Cuenta => ({ listas: 0, sublistas: 0, vacios: 0 })
const armar = (...bloques: Nodo[]) => { const c = cuenta(); return { salida: armarListas(bloques, c), c } }
const texto = (n: Nodo): string => (n.type === 'text' ? (n.text ?? '') : (n.content ?? []).map(texto).join(''))
const tipos = (ns: Nodo[]) => ns.map((n) => n.type)

// --- leer la marca ------------------------------------------------------------------------------

test('«1.» con un solo espacio, o sin ninguno, es una marca', () => {
  assert.deepEqual(leerMarca('1.¿Cuál es el estado situacional?').map((m) => [m.familia, m.valor, m.largo]), [['arabigo', 1, 2]])
  assert.deepEqual(leerMarca('2. Autorizar excepcionalmente').map((m) => [m.familia, m.valor]), [['arabigo', 2]])
  assert.deepEqual(leerMarca('12) Texto').map((m) => [m.familia, m.valor, m.delim]), [['arabigo', 12, ')']])
  assert.deepEqual(leerMarca('(3) Texto').map((m) => [m.familia, m.valor, m.delim]), [['arabigo', 3, '()']])
})

test('un número que no es marca: la hora, el monto y el decimal', () => {
  assert.deepEqual(leerMarca('9.00 horas del lunes'), [])
  assert.deepEqual(leerMarca('1.500 soles por persona'), [])
  assert.deepEqual(leerMarca('1.5 millones de soles'), [])
  assert.deepEqual(leerMarca('2026 fue el año'), [])
})

test('numeración compuesta de dos y tres tramos', () => {
  assert.deepEqual(leerMarca('1.1. Informe detallado').map((m) => [m.familia, m.ruta, m.valor]), [['compuesto', [1, 1], 1]])
  assert.deepEqual(leerMarca('2.3. Remita la relación').map((m) => [m.familia, m.ruta]), [['compuesto', [2, 3]]])
  assert.deepEqual(leerMarca('23.12.1 Texto').map((m) => [m.familia, m.ruta]), [['compuesto', [23, 12, 1]]])
})

test('romanos y letras, y la ambigüedad entre los dos', () => {
  assert.deepEqual(leerMarca('I. BOLSAS DE HORAS').map((m) => [m.familia, m.valor]), [['romanoMayus', 1], ['letraMayus', 9]])
  assert.deepEqual(leerMarca('A. DISPOSICIÓN COMPLEMENTARIA').map((m) => [m.familia, m.valor]), [['letraMayus', 1]])
  assert.deepEqual(leerMarca('iv) Texto').map((m) => [m.familia, m.valor]), [['romanoMinus', 4]])
  assert.deepEqual(leerMarca('IIII. Texto'), [], 'un romano mal escrito no es marca')
  assert.deepEqual(leerMarca('Sr. Director'), [], 'una abreviatura no es marca')
})

test('viñetas, guiones y la «o» hueca de Word', () => {
  // La viñeta se guarda ya NORMALIZADA a una de las cuatro que el sistema sabe escribir: Word mezcla
  // símbolos que son la misma viñeta y, sin normalizar, la lista se partía o abría una sublista.
  assert.equal(leerMarca('• Provías Nacional')[0]?.vineta, '•')
  assert.equal(leerMarca('● Provías Nacional')[0]?.vineta, '•')
  assert.equal(leerMarca('- la ampliación presupuestaria')[0]?.vineta, '–')
  assert.equal(leerMarca('o Mantenimiento Integral: reparación')[0]?.vineta, '◦')
  assert.equal(leerMarca('○ Mantenimiento Integral: reparación')[0]?.vineta, '◦')
  assert.equal(leerMarca('■ Equipos de cómputo')[0]?.vineta, '▪')
  assert.deepEqual(leerMarca('o bien se atiende después'), [], 'la conjunción «o» no es viñeta')
  assert.deepEqual(leerMarca('-5 % de ejecución'), [], 'un negativo no es viñeta')
})

test('romanos de ida y vuelta', () => {
  assert.equal(deRomano('XIV'), 14)
  assert.equal(deRomano('VX'), 0)
  assert.equal(aRomano(2026), 'MMXXVI')
})

// --- armar las listas ---------------------------------------------------------------------------

test('«1.» y «2.» seguidos son una lista, aunque traigan un solo espacio (Edison 2026-11-28)', () => {
  const { salida, c } = armar(
    p('Sobre el estado de liquidación de la obra anterior:'),
    p('1.¿Cuál es el estado situacional actual?'),
    p('2.¿Cuáles son las causas técnicas?'),
    p('3. ¿Cuántas paralizaciones ha sufrido?'),
  )
  assert.deepEqual(tipos(salida), ['paragraph', 'orderedList'])
  assert.equal(c.listas, 1)
  assert.equal(salida[1].content!.length, 3)
  assert.equal(texto(salida[1].content![0]), '¿Cuál es el estado situacional actual?')
})

test('una marca suelta en prosa se queda como estaba', () => {
  const { salida, c } = armar(p('1. Proyecto de Ley 10299/2024-CR.'), p('Según lo expuesto, se solicita.'))
  assert.equal(c.listas, 0)
  assert.deepEqual(tipos(salida), ['paragraph', 'paragraph'])
  assert.equal(texto(salida[0]), '1. Proyecto de Ley 10299/2024-CR.')
})

test('la numeración compuesta cuelga de su padre: 1. con 1.1 y 1.2, y luego 2.', () => {
  const { salida, c } = armar(
    p('1. SOBRE LA ENTREGA DE KITS E INSUMOS'),
    p('1.1. Informe detallado sobre la programación.'),
    p('1.2. Precise la cantidad de bienes y kits.'),
    p('2. SOBRE EL FINANCIAMIENTO DE LAS INVERSIONES'),
    p('2.1. Informe sobre las inversiones de optimización.'),
  )
  assert.equal(c.listas, 1, 'una sola lista de raíz')
  assert.equal(c.sublistas, 2, 'una sublista por cada padre')
  assert.deepEqual(tipos(salida), ['orderedList'])
  const raiz = salida[0]
  assert.equal(raiz.content!.length, 2)
  const primero = raiz.content![0].content!
  assert.deepEqual(tipos(primero), ['paragraph', 'orderedList'])
  assert.equal(texto(primero[0]), 'SOBRE LA ENTREGA DE KITS E INSUMOS')
  assert.equal(primero[1].attrs!.conPadre, true)
  assert.equal(primero[1].attrs!.prefijo, '1.', 'lo que se ve en el editor mientras no se reordene')
  assert.equal(primero[1].content!.length, 2)
  assert.equal(texto(primero[1].content![0]), 'Informe detallado sobre la programación.')
})

test('romanos con su lista arábiga debajo: dos niveles de verdad', () => {
  const { salida } = armar(
    p('I. BOLSAS DE HORAS Y PLAZAS VACANTES 2026'),
    p('1. Cuadros de distribución de horas pedagógicas.'),
    p('2. Bolsas de horas asignadas a la UGEL.'),
    p('II. CONTRATACIONES POR SITUACIONES DIFERENCIADAS'),
    p('1. Relación de todos los contratos docentes 2026.'),
    p('2. Relación específica de las bolsas de 18 horas.'),
  )
  assert.deepEqual(tipos(salida), ['orderedList'])
  assert.equal(salida[0].attrs!.type, 'I')
  assert.equal(salida[0].content!.length, 2)
  const segundo = salida[0].content![1].content!
  assert.deepEqual(tipos(segundo), ['paragraph', 'orderedList'])
  assert.equal(texto(segundo[0]), 'CONTRATACIONES POR SITUACIONES DIFERENCIADAS')
  assert.equal(segundo[1].content!.length, 2)
})

test('la viñeta hueca de Word cuelga del número que la encabeza', () => {
  const { salida } = armar(
    p('1. Infraestructura Física y Instalaciones:'),
    p('o Mantenimiento Integral: reparación de cercos.'),
    p('o Equipos de cómputo para la parte administrativa.'),
    p('2. Equipamiento Tecnológico:'),
    p('o Arquitectura de Plataformas: línea de internet.'),
  )
  assert.deepEqual(tipos(salida), ['orderedList'])
  const uno = salida[0].content![0].content!
  assert.deepEqual(tipos(uno), ['paragraph', 'bulletList'])
  assert.equal(uno[1].content!.length, 2)
  assert.equal(texto(uno[1].content![0]), 'Mantenimiento Integral: reparación de cercos.')
})

test('letras: A. y B. con su delimitador', () => {
  const { salida } = armar(
    p('A. DISPOSICIÓN COMPLEMENTARIA FINAL — INCORPORACIÓN DE SERVIDORES CAS'),
    p('B. DISPOSICIÓN COMPLEMENTARIA FINAL — APROBACIÓN DE NUEVAS ESCALAS'),
  )
  assert.deepEqual(tipos(salida), ['orderedList'])
  assert.equal(salida[0].attrs!.type, 'A')
  assert.equal(salida[0].attrs!.delim, '.', 'se guarda el delimitador que se escribió, no el supuesto')
})

test('una lista cortada que empieza en 3 conserva su arranque', () => {
  const { salida } = armar(p('3. Para efectos de lo dispuesto.'), p('4. Para la aplicación de lo establecido.'))
  assert.equal(salida[0].attrs!.start, 3)
})

test('una lista que ya era lista, debajo de un número, pasa a colgar de él', () => {
  const lista: Nodo = { type: 'orderedList', content: [{ type: 'listItem', content: [p('Informar el estado situacional.')] }] }
  const { salida } = armar(p('1. Sobre la convocatoria del concurso:'), lista, p('2. Sobre la cancelación de la ENLA 2026:'))
  assert.deepEqual(tipos(salida), ['orderedList'])
  assert.deepEqual(tipos(salida[0].content![0].content!), ['paragraph', 'orderedList'])
})

test('un párrafo vacío entre elementos no corta la lista', () => {
  const { salida, c } = armar(p('1. Dotar de un marco legal.'), p(''), p('2. Prevenir el uso desproporcionado.'))
  assert.deepEqual(tipos(salida), ['orderedList'])
  assert.equal(salida[0].content!.length, 2)
  assert.equal(c.vacios, 1)
})

test('la numeración compuesta suelta («1.1», «1.2» sin su «1.») lleva su prefijo escrito', () => {
  const { salida } = armar(
    p('ARTÍCULO III.- FINANCIAMIENTO PARA EL FORTALECIMIENTO INSTITUCIONAL'),
    p('1.1. Autorízase al Ministerio de Economía y Finanzas.'),
    p('1.2. Las modificaciones presupuestarias se aprueban por decreto.'),
    p('1.3. Los recursos autorizados se destinan al financiamiento.'),
  )
  assert.deepEqual(tipos(salida), ['paragraph', 'orderedList'])
  assert.equal(salida[1].attrs!.prefijo, '1.')
  assert.equal(salida[1].content!.length, 3)
})

// --- las formas que faltaban (2026-11-28, segunda vuelta) ----------------------------------------

test('«1.-», «A.-» y «1°»: las formas del documento administrativo peruano', () => {
  assert.deepEqual(leerMarca('1.- Autorízase al Ministerio').map((m) => [m.familia, m.valor, m.delim]), [['arabigo', 1, '.-']])
  assert.deepEqual(leerMarca('2° Precise la cantidad').map((m) => [m.familia, m.valor, m.delim]), [['arabigo', 2, '°']])
  assert.equal(leerMarca('A.- DISPOSICIÓN COMPLEMENTARIA')[0]?.delim, '.-')
})

test('el guion de «1.-» no se queda pegado al texto', () => {
  const { salida } = armar(p('1.- Autorízase al Ministerio de Economía.'), p('2.- Las modificaciones se aprueban.'))
  assert.deepEqual(tipos(salida), ['orderedList'])
  assert.equal(salida[0].attrs!.delim, '.-')
  assert.equal(texto(salida[0].content![0]), 'Autorízase al Ministerio de Economía.')
})

test('los ordinales escritos son una lista que se numera con palabras', () => {
  const { salida } = armar(
    p('PRIMERO: Fortalecimiento presupuestal de las universidades públicas.'),
    p('SEGUNDO: Incremento remunerativo de la carrera docente.'),
    p('TERCERO: Articulación y compromisos interinstitucionales.'),
  )
  assert.deepEqual(tipos(salida), ['orderedList'])
  assert.equal(salida[0].attrs!.type, 'ordinal')
  assert.equal(salida[0].attrs!.delim, ':')
  assert.equal(salida[0].attrs!.start, 1)
  assert.equal(texto(salida[0].content![0]), 'Fortalecimiento presupuestal de las universidades públicas.')
})

test('los ordinales en femenino («PRIMERA.-») van por su cuenta', () => {
  const { salida } = armar(p('PRIMERA.- Disposición complementaria final.'), p('SEGUNDA.- Vigencia de la ley.'))
  assert.equal(salida[0].attrs!.type, 'ordinala')
  assert.equal(salida[0].attrs!.delim, '.-')
})

test('un ordinal que el sistema no sabe volver a escribir se queda como prosa', () => {
  // «DÉCIMO PRIMERO» se reescribiría como «UNDÉCIMO»: no se toca el texto del autor.
  const { salida, c } = armar(p('DÉCIMO PRIMERO: Algo.'), p('DÉCIMO SEGUNDO: Otra cosa.'))
  assert.equal(c.listas, 0)
  assert.deepEqual(tipos(salida), ['paragraph', 'paragraph'])
})

test('una palabra cualquiera con dos puntos no es un ordinal', () => {
  assert.deepEqual(leerMarca('ASUNTO: Solicito información'), [])
  assert.deepEqual(leerMarca('Nota: lo anterior rige desde 2026'), [])
})

test('un párrafo sin marca entre dos elementos es la continuación del anterior', () => {
  const { salida } = armar(
    p('1. Informe detallado sobre la programación de kits.'),
    p('Este segundo párrafo pertenece al mismo punto 1.'),
    p('2. Precise la cantidad de bienes entregados.'),
  )
  assert.deepEqual(tipos(salida), ['orderedList'])
  assert.equal(salida[0].content!.length, 2)
  assert.deepEqual(tipos(salida[0].content![0].content!), ['paragraph', 'paragraph'])
})

test('un párrafo de cierre, en cambio, cierra la lista', () => {
  const { salida } = armar(
    p('1. Informe detallado sobre la programación de kits.'),
    p('2. Precise la cantidad de bienes entregados.'),
    p('Agradeceré que la información sea remitida a mi despacho.'),
  )
  assert.deepEqual(tipos(salida), ['orderedList', 'paragraph'])
  assert.equal(salida[0].content!.length, 2)
})

// --- dar formato dos veces no cambia nada -------------------------------------------------------

test('«Dar formato» es idempotente: aplicarlo otra vez deja el documento igual', () => {
  // Edison lo pulsó dos veces y vio la lista desordenada (2026-11-28). No era este botón —el
  // desorden venía de la edición, que ya había roto el árbol—, pero la garantía debe quedar escrita:
  // sobre un texto que ya es lista, volver a ordenar no toca nada.
  const doc: Nodo = { type: 'doc', content: [
    p('Sobre la entrega de kits:'),
    p('1. SOBRE LA ENTREGA DE KITS E INSUMOS'),
    p('1.1. Informe detallado sobre la programación.'),
    p('1.2. Precise la cantidad de bienes.'),
    p('2. SOBRE EL FINANCIAMIENTO'),
    p('2.1. Informe sobre las inversiones.'),
    p('Agradeceré su atención.'),
  ] }
  const una = ordenarListas(doc).doc
  const dos = ordenarListas(una).doc
  assert.deepEqual(dos, una)
  assert.equal(ordenarListas(una).informe.listas, 0, 'la segunda vez no encuentra nada que ordenar')
})

test('una viñeta escrita con dos símbolos equivalentes sigue siendo una sola lista', () => {
  const { salida, c } = armar(
    p('Lo pedido:'),
    p('• Provías Nacional'),
    p('· Gobierno Regional'),
    p('● Municipalidad Provincial'),
  )
  assert.deepEqual(tipos(salida), ['paragraph', 'bulletList'])
  assert.equal(salida[1].content!.length, 3, 'tres elementos en UNA lista, no tres listas')
  assert.equal(c.listas, 1)
})

// --- que el aviso no vuelva: el ordenado converge --------------------------------------------------

test('una marca suelta encima de una lista ya formateada no se la traga', () => {
  // El defecto de fondo (Edison, 2026-12-02: «doy formato y me vuelve a aparecer»). «a) Los institutos…»
  // sin hermano que lo continúe es prosa; que debajo haya una lista ya formateada no lo convierte en el
  // encabezado de una lista, o cada pulsación se tragaría un párrafo más y la cuenta volvería a subir.
  const lista: Nodo = { type: 'orderedList', attrs: { start: 1, delim: '.' }, content: [
    { type: 'listItem', content: [p('Ya era lista.')] },
    { type: 'listItem', content: [p('Y su segundo punto.')] },
  ] }
  const { salida, c } = armar(p('a) Esta ley se aplica a los institutos.'), lista)
  assert.deepEqual(tipos(salida), ['paragraph', 'orderedList'], 'el párrafo se queda donde estaba')
  assert.equal(texto(salida[0]), 'a) Esta ley se aplica a los institutos.', 'con su «a)» y todo')
  assert.equal(c.listas, 0, 'no se armó ninguna lista')
})

test('tras dar formato no queda nada por ordenar (el aviso no vuelve)', () => {
  // El caso mínimo que lo reproducía: tres marcas de familias distintas. La primera pasada dejaba «•»
  // como prosa y armaba la lista de abajo; la segunda ya se tragaba el «•» y contaba una lista nueva.
  const doc: Nodo = { type: 'doc', content: [p('• Cumplir el reglamento interno.'), p('II. DERECHOS'), p('(1) El primer supuesto.')] }
  const una = ordenarTextoWord(doc)
  assert.equal(porOrdenar(una.doc), null, 'nada que ordenar después de ordenar')
  assert.deepEqual(ordenarTextoWord(una.doc).doc, una.doc, 'y el texto ya no cambia')
})

test('el articulado de un proyecto queda ordenado de una sola vez', () => {
  const doc: Nodo = { type: 'doc', content: [
    p('Esta ley se aplica al estudiante matriculado en las siguientes instituciones, sean públicas o privadas:'),
    p('a) Los Institutos de Educación Superior Tecnológica.'),
    p('b) Las Escuelas de Educación Superior Pedagógica.'),
    p('El estudiante tiene los siguientes derechos:'),
    p('1. Recibir una formación de calidad.'),
    p('1.1. La formación comprende la teoría y la práctica.'),
    p('1.2. El plan de estudios se publica al inicio del periodo.'),
    p('2. Acceder al debido procedimiento administrativo.'),
    p('PRIMERA.- La presente ley entra en vigencia al día siguiente de su publicación.'),
    p('SEGUNDA.- El Ministerio de Educación adecúa su reglamento en noventa días.'),
  ] }
  const una = ordenarTextoWord(doc)
  assert.deepEqual(tipos(una.doc.content!), ['paragraph', 'orderedList', 'paragraph', 'orderedList', 'orderedList'])
  assert.equal(una.informe.listas, 3, 'los literales, los derechos y las disposiciones: tres listas al ras')
  assert.equal(porOrdenar(una.doc), null)
})

test('un nivel que no llegó a lista devuelve también sus párrafos vacíos', () => {
  // Los vacíos se saltan mientras el nivel está abierto; si resulta que no era lista, el texto vuelve
  // ENTERO como vino y la cuenta no dice que se quitó nada.
  const { salida, c } = armar(p('1. Una marca sola, sin hermano.'), p(''), p('Un párrafo cualquiera que cierra.'))
  assert.deepEqual(tipos(salida), ['paragraph', 'paragraph', 'paragraph'])
  assert.equal(texto(salida[0]), '1. Una marca sola, sin hermano.')
  assert.equal(c.vacios, 0, 'no se quitó ningún vacío: no había lista')
})

test('el ordenado converge en cualquier mezcla de marcas (prueba de propiedad)', () => {
  // 600 documentos armados con una serie reproducible: dar formato dos veces debe dejar el mismo texto
  // y la segunda vez no debe quedar nada por ordenar. Es la garantía que sostiene el formato automático:
  // si no convergiera, se reescribiría el texto en cada pausa de la escritura.
  const LINEAS = [
    '1. Recibir una formación de calidad', '2. Acceder al debido procedimiento', '3. No ser discriminado',
    '1.1. La formación comprende la teoría', '1.2. El plan se publica', '2.1. El plazo es de treinta días',
    'a) Los institutos de educación superior', 'b) Las escuelas de educación superior',
    'I. DISPOSICIONES GENERALES', 'II. DERECHOS DEL ESTUDIANTE', 'A. Primera disposición', 'B. Segunda disposición',
    '• Cumplir el reglamento interno', '• Respetar a la comunidad', 'o Mantenimiento Integral:', '- la ampliación presupuestaria',
    'PRIMERA.- La ley entra en vigencia', 'SEGUNDA.- El Ministerio adecúa su reglamento',
    '(1) El primer supuesto', '2) Otro texto con paréntesis', '1.- Autorizar excepcionalmente',
    'Esta ley se aplica al estudiante matriculado en las siguientes instituciones:', '',
  ]
  const listaPrevia: Nodo = { type: 'orderedList', attrs: { start: 1, delim: '.' }, content: [{ type: 'listItem', content: [p('Ya era lista')] }, { type: 'listItem', content: [p('Segundo')] }] }
  // Serie reproducible (congruencial): la prueba no cambia de un día para otro.
  let semilla = 20261202
  const rnd = (n: number) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla % n }
  for (let caso = 0; caso < 600; caso += 1) {
    const content: Nodo[] = []
    for (let i = 3 + rnd(10); i > 0; i -= 1) content.push(rnd(12) === 0 ? listaPrevia : p(LINEAS[rnd(LINEAS.length)]))
    const una = ordenarTextoWord({ type: 'doc', content })
    assert.equal(porOrdenar(una.doc), null, `queda algo por ordenar: ${JSON.stringify(content)}`)
    assert.deepEqual(ordenarTextoWord(una.doc).doc, una.doc, `el texto sigue cambiando: ${JSON.stringify(content)}`)
  }
})

// --- el tramo que se reemplaza (formato automático de la barra) -----------------------------------

test('el tramo que cambia es el mínimo: lo de alrededor no se toca', () => {
  // La barra formatea al cerrar la línea, y en edición simultánea reemplazar el texto entero movería el
  // cursor de los demás: solo se reemplazan los bloques que de veras cambian.
  const bloques = [
    p('Artículo 3. Ámbito de aplicación'),
    p('Esta ley se aplica a las siguientes instituciones:'),
    p('a) Los institutos de educación superior.'),
    p('b) Las escuelas de educación superior.'),
    p('Artículo 4. Derechos del estudiante'),
  ]
  const t = tramoDeListas(bloques)
  assert.equal(t.desde, 2, 'empieza en el primer literal')
  assert.equal(t.hasta, 4, 'termina en el último literal')
  assert.deepEqual(tipos(t.bloques), ['orderedList'])
  assert.equal(t.bloques[0].content!.length, 2)
  assert.equal(t.informe.listas, 1)
})

test('sin listas escritas, el tramo es vacío (no se toca el texto)', () => {
  const t = tramoDeListas([p('Un párrafo cualquiera.'), p('Y otro, sin marca alguna.')])
  assert.equal(t.hasta, t.desde)
  assert.deepEqual(t.bloques, [])
})

test('lo que queda se dice en dos palabras', () => {
  const doc: Nodo = { type: 'doc', content: [p('1. Primero.'), p('2. Segundo.'), p('[1] Fuente de la nota.')] }
  const i = porOrdenar(doc)
  assert.ok(i)
  assert.equal(resumenPendiente(i), '1 lista sin formato')
  assert.equal(resumenPendiente({ ...i, listas: 2, notas: 1 }), '2 listas sin formato · 1 nota al pie suelta')
  assert.equal(resumenPendiente({ ...i, listas: 0, notas: 0, vacios: 9 }), '9 párrafos en blanco')
})

test('las disposiciones complementarias no cuelgan del último punto', () => {
  // Edison, 2026-12-02: «PRIMERA.-» titula una disposición de la ley, no es un punto más del derecho de
  // arriba. Los ordinales escritos cierran lo que haya abierto y empiezan su propia lista, al ras.
  const { salida, c } = armar(
    p('1. Recibir una formación de calidad.'),
    p('2. Acceder al debido procedimiento administrativo.'),
    p('PRIMERA.- La presente ley entra en vigencia al día siguiente de su publicación.'),
    p('SEGUNDA.- El Ministerio de Educación adecúa su reglamento en noventa días.'),
  )
  assert.deepEqual(tipos(salida), ['orderedList', 'orderedList'], 'dos listas hermanas, no una dentro de otra')
  assert.equal(salida[0].content!.length, 2, 'los dos derechos')
  assert.equal(salida[1].content!.length, 2, 'las dos disposiciones')
  assert.deepEqual(tipos(salida[0].content![1].content!), ['paragraph'], 'el último derecho no se lleva nada dentro')
  assert.equal(salida[1].attrs!.type, 'ordinala')
  assert.equal(c.listas, 2)
  assert.equal(c.sublistas, 0)
})

test('un literal sí cuelga de su numeral («1.» con sus «a)», «b)»)', () => {
  // La regla de arriba es solo para los ordinales: el literal dentro de un numeral es la estructura normal
  // de un artículo y debe seguir colgando.
  const { salida, c } = armar(
    p('1. El estudiante tiene derecho a:'),
    p('a) Recibir una formación de calidad.'),
    p('b) Ser tratado con dignidad.'),
    p('2. El instituto publica su reglamento.'),
  )
  assert.deepEqual(tipos(salida), ['orderedList'])
  assert.deepEqual(tipos(salida[0].content![0].content!), ['paragraph', 'orderedList'], 'los literales, dentro del numeral 1')
  assert.equal(c.listas, 1)
  assert.equal(c.sublistas, 1)
})
