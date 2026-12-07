// La fuente de un cuadro que trae un Word (2026-11-16, toda fuente en APA 7): pasa entera, como vino, y el informe avisa
// si no tiene la forma APA. Desde la raíz de tiqsi: node --test --experimental-strip-types web/pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describirInforme, ordenarTextoWord, type Nodo } from '../src/editor/ordenarWord.ts'
import { EJEMPLO_APA } from '../src/apa.ts'

const p = (texto: string): Nodo => ({ type: 'paragraph', attrs: { textAlign: 'justify' }, content: [{ type: 'text', text: texto }] })
const tabla = (): Nodo => ({ type: 'table', attrs: { titulo: '', fuente: '' }, content: [] })

test('la fuente de Word pasa entera al cuadro y se cuenta si no es APA', () => {
  const larga = `Elaboración propia con datos de ${EJEMPLO_APA}`
  const { doc, informe } = ordenarTextoWord({ type: 'doc', content: [tabla(), p(`Fuente: ${larga}`), tabla(), p('Fuente: INEI, Censo 2017.')] })
  assert.equal(informe.fuentes, 2)
  assert.equal(informe.fuentesSinApa, 1)
  assert.equal(doc.content![0].attrs!.fuente, larga)
  assert.equal(doc.content![1].attrs!.fuente, 'INEI, Censo 2017.')
  assert.match(describirInforme(informe), /Una fuente de cuadro no parece APA 7: corríjala en «Título y fuente del cuadro»\./)
})

test('sin fuentes fuera de APA, el informe no dice nada de APA', () => {
  const { informe } = ordenarTextoWord({ type: 'doc', content: [tabla(), p(`Fuente: ${EJEMPLO_APA}`)] })
  assert.equal(informe.fuentesSinApa, 0)
  assert.doesNotMatch(describirInforme(informe), /APA/)
})
