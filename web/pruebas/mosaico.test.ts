// Pruebas de lo puro del mosaico (2026-12-13). Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { caben, parteDe, partesVisibles, rotuloDe } from '../src/mosaicoPuro.ts'

test('parteDe: de 0 a 1, y 0 cuando no hay total', () => {
  assert.equal(parteDe(5, 10), 0.5)
  assert.equal(parteDe(12, 10), 1)
  assert.equal(parteDe(-3, 10), 0)
  assert.equal(parteDe(3, 0), 0)
  assert.equal(parteDe(Number.NaN, 10), 0)
  assert.equal(parteDe(3, Number.POSITIVE_INFINITY), 0)
})

test('caben: un desglose solo se pinta si cada parte cabe en su total', () => {
  assert.equal(caben([1, 2, 3], 3), true)
  assert.equal(caben([4], 3), false)
  assert.equal(caben([-1], 3), false)
  assert.equal(caben([0], 0), false)
  assert.equal(caben([], 5), true)
})

test('partesVisibles: las cifras en 0 se callan, salvo las que salen siempre', () => {
  const partes = [{ n: 0, texto: 'vencidos' }, { n: 3, texto: 'por atender' }, false as const, { n: 0, texto: 'documentos', siempre: true }]
  assert.deepEqual(partesVisibles(partes).map((p) => p.texto), ['por atender', 'documentos'])
})

test('rotuloDe: el singular solo con 1', () => {
  assert.equal(rotuloDe({ n: 1, texto: 'vencidos', uno: 'vencido' }), 'vencido')
  assert.equal(rotuloDe({ n: 2, texto: 'vencidos', uno: 'vencido' }), 'vencidos')
  assert.equal(rotuloDe({ n: 1, texto: 'por atender' }), 'por atender')
})
