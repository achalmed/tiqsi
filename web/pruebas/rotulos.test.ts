// Los rótulos de los gráficos (2026-11-16): partir en líneas en vez de cortar con «…», y la marca de una imagen.
//   node --test --experimental-strip-types web/pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { marcaDeImagen, partirEtiqueta } from '../src/rotulos.ts'

test('un nombre largo se parte por palabras, sin perder letras', () => {
  assert.deepEqual(partirEtiqueta('Municipalidad Distrital de San Juan Bautista', 30), ['Municipalidad Distrital de San', 'Juan Bautista'])
  assert.deepEqual(partirEtiqueta('Salud', 30), ['Salud'])
  assert.deepEqual(partirEtiqueta('', 30), [''])
  const largo = partirEtiqueta('Inclusión Social, Familia, Mujer y Pueblos Andinos, Amazónicos y Afroperuanos y algo más todavía', 20, 3)
  assert.equal(largo.length, 3)
  assert.ok(largo[2].endsWith('…'))
  assert.deepEqual(partirEtiqueta('Superintendencianacionaldeaduanas y más', 10), ['Superintendencianacionaldeaduanas', 'y más'])
})

test('la marca de una imagen dice Qillqa y la fecha', () => {
  assert.equal(marcaDeImagen(new Date(2026, 10, 16)), 'Qillqa · 16/11/2026')
})
