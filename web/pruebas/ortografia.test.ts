// El corrector del editor: qué es una palabra (src/editor/palabras.ts) y qué señala la guía de redacción
// (src/editor/revision.ts). Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/ortografia.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizar, PALABRA, palabrasDe } from '../src/editor/palabras.ts'
import { revisarDocumento, revisarTexto } from '../src/editor/revision.ts'

const marcado = (texto: string, nombre: string) => revisarTexto(texto).filter((a) => a.que.includes(nombre))

test('una palabra con tilde no se parte en dos', () => {
  // El fallo del 2026-11-28: con `\w` (que en JavaScript es solo A-Za-z0-9_ aunque lleve la bandera `u`) el editor
  // preguntaba por «numeraci», «rrafo» y «pedag»+«gicas», y las marcaba todas como faltas.
  const palabras = palabrasDe('La numeración del párrafo: horas pedagógicas del año en Ayacucho.').map((p) => p.palabra)
  assert.deepEqual(palabras, ['La', 'numeración', 'del', 'párrafo', 'horas', 'pedagógicas', 'del', 'año', 'en', 'Ayacucho'])
})

test('dónde empieza cada palabra, para marcarla donde está', () => {
  const texto = 'El déficit hídrico'
  for (const { palabra, desde } of palabrasDe(texto)) {
    assert.equal(texto.slice(desde, desde + palabra.length), palabra)
  }
})

test('la caja y la tilde no hacen dos palabras distintas; la eñe sí', () => {
  assert.equal(normalizar('DÉFICIT'), normalizar('deficit'))
  assert.notEqual(normalizar('año'), normalizar('ano'))
  assert.equal(normalizar('Pingüino'), 'pingüino')
})

test('un número no es una falta de ortografía', () => {
  assert.ok(PALABRA.test('déficit') && PALABRA.test('UGEL') && PALABRA.test('O’Higgins'))
  assert.ok(!PALABRA.test('2026') && !PALABRA.test('D.S.') && !PALABRA.test('3ro'))
})

test('lo que la guía señala con certeza', () => {
  assert.equal(marcado('Dos  espacios seguidos.', 'Dos espacios').length, 1)
  assert.equal(marcado('Un espacio antes , de la coma.', 'espacio antes').length, 1)
  assert.equal(marcado('El pedido — un inciso — sigue.', 'rayas').length, 2)
  assert.equal(marcado('Las UGELs de la región.', 'sigla').length, 1)
  assert.equal(marcado('Vino de el ministerio.', 'contrae').length, 1)
  assert.equal(marcado('Educación y infraestructura.', 'empieza con i-').length, 1)
  assert.equal(marcado('Siete o ocho días.', 'empieza con o-').length, 1)
})

test('lo correcto no se marca', () => {
  for (const bueno of ['Las UGEL de la región.', 'Educación e infraestructura.', 'Siete u ocho días.',
                       'Vino del ministerio.', 'Un texto normal, con su coma.', 'Padres y madres de familia.',
                       'Agua y hielo para todos.']) {
    assert.deepEqual(revisarTexto(bueno), [], bueno)
  }
})

test('«las» como pronombre no es una falta de concordancia', () => {
  // El falso aviso del 2026-11-28, en un oficio real: «la resolución que las aprueba» salía marcada.
  assert.deepEqual(revisarTexto('con la resolución que las aprueba'), [])
  assert.deepEqual(revisarTexto('los documentos que los sustentan'), [])
  // Lo que sí: un determinante que nunca es pronombre.
  assert.equal(marcado('Sus informe no llegaron.', 'concuerdan').length, 1)
})

test('una sigla con tilde cerca no se confunde con una pluralizada', () => {
  assert.deepEqual(marcado('La ATENCIÓN de la DRE y la UGEL.', 'sigla'), [])
})

test('lo que el documento escribe de dos maneras', () => {
  const dos = revisarDocumento('Según la Ley N° 32537 y la Ley Nro. 31224, del 24/02/2026 y del 3 de marzo de 2026.')
  assert.equal(dos.length, 2)
  assert.ok(dos[0].formas.length > 1)
})

test('la raya de un título no es un inciso; entre números es un rango', () => {
  // 2026-11-28, en un proyecto de ley real: el título salía marcado como si fuera un inciso.
  assert.deepEqual(marcado('DISPOSICIÓN COMPLEMENTARIA FINAL — INCORPORACIÓN DE SERVIDORES', 'rayas'), [])
  assert.equal(marcado('El pedido — un inciso — sigue.', 'rayas').length, 2)
  const rango = marcado('Del año 2026 — 2027 en adelante.', 'rango')
  assert.equal(rango.length, 1)
  assert.equal(rango[0].porQue, ' a ')
})
