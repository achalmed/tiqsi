// Las fuentes que llenan una nota al pie (2026-12-03). Desde la raíz de tiqsi:
// node --test --experimental-strip-types web/pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { conLaReferencia, fuentesQueCoinciden, type FuenteDeNota } from '../src/editor/fuenteDeNota.ts'

const APA = 'Congreso de la República del Perú. (2021). Manual de técnica legislativa (3.a ed.). Oficialía Mayor.'
const fuentes: FuenteDeNota[] = [
  { id: 1, referencia: APA, porque: 'Sustenta el artículo 7' },
  { id: 2, referencia: 'Degregori, C. I. (2007). ¿Por qué apareció Sendero Luminoso en Ayacucho? IEP.', porque: 'Fuente del proyecto' },
  { id: 3, referencia: 'Ministerio de Educación. (2025). Censo Escolar [Conjunto de datos].' },
]

test('la búsqueda no distingue tildes ni mayúsculas y pide todas las palabras', () => {
  assert.deepEqual(fuentesQueCoinciden(fuentes, 'tecnica legislativa').map((f) => f.id), [1])
  assert.deepEqual(fuentesQueCoinciden(fuentes, 'DEGREGORI ayacucho').map((f) => f.id), [2])
  assert.deepEqual(fuentesQueCoinciden(fuentes, 'degregori censo').map((f) => f.id), [])
})

test('busca también en el porqué y conserva el orden del anfitrión', () => {
  assert.deepEqual(fuentesQueCoinciden(fuentes, 'sustenta').map((f) => f.id), [1])
  assert.deepEqual(fuentesQueCoinciden(fuentes, '').map((f) => f.id), [1, 2, 3])
})

test('la referencia entra en la nota sin pisar lo que ya decía', () => {
  assert.equal(conLaReferencia('', APA), APA)
  assert.equal(conLaReferencia(`${APA}, p. 39`, 'Otra obra.'), `${APA}, p. 39; Otra obra.`)
  // Un punto o un punto y coma al final no se duplican con el separador.
  assert.equal(conLaReferencia('Ver supra.', 'Otra obra.'), 'Ver supra; Otra obra.')
})

test('una referencia que ya está no se repite', () => {
  assert.equal(conLaReferencia(APA, APA), APA)
  assert.equal(conLaReferencia(APA, '   '), APA)
})
