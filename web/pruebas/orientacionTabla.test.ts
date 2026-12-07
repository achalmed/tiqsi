// Pruebas de la orientación de la página de un cuadro (src/hoja/orientacionTabla.ts). Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/*.test.ts
// Los casos de casos-hoja.json («orientaciones») los pasa también el serializador del PDF (en Qillqasqa,
// tests/test_serializador_herramientas.py): el editor dice lo mismo que va a salir impreso.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { anchoQuePide, orientacionDe, orientacionEfectiva, pideApaisado } from '../src/hoja/orientacionTabla.ts'

const casos = JSON.parse(readFileSync(new URL('./casos-hoja.json', import.meta.url), 'utf8'))

/** Una tabla con la cara que orientacionTabla.ts necesita de un nodo de ProseMirror (textContent, forEach, attrs). */
function tabla(filas: string[][], attrs: Record<string, unknown> = {}): any {
  const celda = (texto: string) => ({ textContent: texto, attrs: { colspan: 1, rowspan: 1 } })
  const fila = (textos: string[]) => {
    const celdas = textos.map(celda)
    return { childCount: celdas.length, child: (k: number) => celdas[k], forEach: (f: (c: unknown) => void) => celdas.forEach(f) }
  }
  const nodos = filas.map(fila)
  return { attrs, firstChild: nodos[0], forEach: (f: (n: unknown) => void) => nodos.forEach(f) }
}

test('mide el ancho que pide el contenido y decide la orientación (casos compartidos)', () => {
  for (const c of casos.orientaciones) {
    const t = tabla(c.filas)
    assert.ok(Math.abs(anchoQuePide(t) - c.ancho_que_pide) < 0.01, `${c.nombre}: ${anchoQuePide(t)} ≠ ${c.ancho_que_pide}`)
    assert.equal(pideApaisado(t), c.apaisado, c.nombre)
  }
})

test('lo pedido a mano manda sobre lo automático', () => {
  const ancho = tabla(casos.orientaciones[0].filas)
  assert.equal(orientacionDe(ancho), '')
  assert.equal(orientacionEfectiva(ancho), 'horizontal')
  assert.equal(orientacionEfectiva(tabla(casos.orientaciones[0].filas, { orientacion: 'vertical' })), 'vertical')
  const corto = tabla(casos.orientaciones[2].filas)
  assert.equal(orientacionEfectiva(corto), 'vertical')
  assert.equal(orientacionEfectiva(tabla(casos.orientaciones[2].filas, { orientacion: 'horizontal' })), 'horizontal')
})

test('el interruptor de antes sigue valiendo en los documentos ya guardados', () => {
  const t = tabla(casos.orientaciones[2].filas, { horizontal: true })
  assert.equal(orientacionDe(t), 'horizontal')
  assert.equal(orientacionEfectiva(t), 'horizontal')
  // Y la orientación nueva gana al interruptor viejo.
  assert.equal(orientacionEfectiva(tabla(casos.orientaciones[2].filas, { horizontal: true, orientacion: 'vertical' })), 'vertical')
})
