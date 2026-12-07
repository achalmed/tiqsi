// Pruebas de lo puro de Desplazable (2026-11-13). Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { modoColumna } from '../src/columna.ts'

const medida = (alto: number, contenido: number, ancho = 300, contenidoAncho = 300) =>
  ({ clientHeight: alto, scrollHeight: contenido, clientWidth: ancho, scrollWidth: contenidoAncho })

test('en el celular, una columna cuyo contenido cabe entero se suelta y no retiene el dedo', () => {
  assert.deepEqual(modoColumna(medida(12763, 12763), true), { contener: false, suelta: true })
})
test('en el celular, una columna con alto propio que desborda se desplaza sola, sin retener el gesto', () => {
  assert.deepEqual(modoColumna(medida(600, 2000), true), { contener: false, suelta: false })
})
test('en el celular, lo que desborda a lo ancho no se suelta (no ensancha la página)', () => {
  assert.equal(modoColumna(medida(800, 800, 375, 900), true).suelta, false)
})
test('en la PC, solo retiene el gesto la columna que se desplaza', () => {
  assert.deepEqual(modoColumna(medida(600, 2000), false), { contener: true, suelta: false })
  assert.deepEqual(modoColumna(medida(600, 600), false), { contener: false, suelta: false })
})

test('los píxeles del área de toque que asoman por el borde no cuentan como contenido ancho', () => {
  assert.equal(modoColumna(medida(800, 800, 317, 321), true).suelta, true)
})
