// La lista de cambios del panel (src/editor/cambios.ts), lo puro. Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/*.test.ts
// Lo que necesita TipTap (aceptar y rechazar) se prueba en quien lo monta (Yachay, web/pruebas/editorComun.test.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cambiosDe } from '../src/editor/cambios.ts'

const ins = { type: 'insercion', attrs: { autor: 'Ana (IA)', en: 'T' } }
const sup = { type: 'supresion', attrs: { autor: 'Ana (IA)', en: 'T' } }

test('una cita dentro de una inserción es parte de esa inserción, no un corte (2026-11-16)', () => {
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [
    { type: 'text', text: 'Viejo', marks: [sup] },
    { type: 'text', text: 'como aconseja ', marks: [ins] },
    { type: 'latex', attrs: { tex: '\\textcite[p.~31]{eco1977}', tipo: 'cita' }, marks: [ins] },
    { type: 'text', text: '.', marks: [ins] },
    { type: 'text', text: ' fin' },
  ] }] }
  const c = cambiosDe(doc)
  assert.deepEqual(c.map((x) => [x.tipo, x.de, x.a, x.texto]), [
    ['supresion', 1, 6, 'Viejo'],
    ['insercion', 6, 22, 'como aconseja \\textcite[p.~31]{eco1977}.'],
  ])
})

test('una hoja sin marca no cuenta como cambio', () => {
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [
    { type: 'text', text: 'Según ' }, { type: 'latex', attrs: { tex: '\\parencite{x}' } }, { type: 'text', text: '.' }] }] }
  assert.deepEqual(cambiosDe(doc), [])
})
