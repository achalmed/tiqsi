// Pruebas de lo puro de las notas adhesivas (2026-12-13): el contraste de los seis papeles en claro y en oscuro, la
// línea tenue de cada nota y las fechas del recordatorio. Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AVISAR_DESDE, COLORES, MAX_TEXTO, NOMBRE_COLOR, TONOS, aCampoFecha, deCampoFecha, esColor, fechaConHora, fechaCorta, lineaDe,
  nombreCorto, ordenar, restante, tonoDe,
} from '../src/adhesivasPuras.ts'

const luminancia = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contraste = (a: string, b: string): number => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
const HOY = new Date(2026, 11, 13, 10, 0)

test('seis papeles con nombre, los mismos del servidor', () => {
  assert.deepEqual([...COLORES], ['amarillo', 'verde', 'azul', 'rosa', 'lila', 'gris'])
  for (const c of COLORES) assert.ok(NOMBRE_COLOR[c])
  assert.ok(esColor('lila') && !esColor('rojo') && !esColor(undefined))
})

test('la letra y la letra tenue se leen sobre cada papel (4,5:1), en claro y en oscuro', () => {
  for (const modo of ['claro', 'oscuro'] as const) {
    for (const c of COLORES) {
      const t = TONOS[modo][c]
      for (const hex of Object.values(t)) assert.match(hex, /^#[0-9A-F]{6}$/, `${modo} ${c}: ${hex}`)
      assert.ok(contraste(t.texto, t.fondo) >= 7, `${modo} ${c}: el texto da ${contraste(t.texto, t.fondo).toFixed(2)}`)
      assert.ok(contraste(t.tenue, t.fondo) >= 4.5, `${modo} ${c}: la letra tenue da ${contraste(t.tenue, t.fondo).toFixed(2)}`)
    }
  }
})

test('el papel sigue la apariencia de la zona y un color desconocido es el amarillo', () => {
  assert.equal(tonoDe('azul').fondo, TONOS.claro.azul.fondo)
  assert.equal(tonoDe('azul', 'dark').fondo, TONOS.oscuro.azul.fondo)
  assert.equal(tonoDe('azul', 'oscuro').fondo, TONOS.oscuro.azul.fondo)
  assert.equal(tonoDe('fucsia').fondo, TONOS.claro.amarillo.fondo)
})

test('las fechas se dicen cortas; el año solo si es otro', () => {
  assert.equal(fechaCorta(new Date(2026, 11, 13, 9).toISOString(), HOY), '13 dic')
  assert.equal(fechaCorta(new Date(2025, 10, 6, 9).toISOString(), HOY), '6 nov 2025')
  assert.equal(fechaCorta(null, HOY), '')
  assert.equal(fechaCorta('no es fecha', HOY), '')
  assert.equal(fechaConHora(new Date(2026, 11, 15, 9, 5).toISOString(), HOY), '15 dic 09:05')
  assert.equal(fechaConHora(new Date(2026, 11, 15, 0, 0).toISOString(), HOY), '15 dic')
})

test('la línea de la nota: quién, cuándo, para quién y su recordatorio, sin repetir lo obvio', () => {
  const base = { autor: 'Edison Achalma', propia: true, compartida: false, fijada: false, aviso_en: null, avisada: false,
                 creada_en: new Date(2026, 11, 13, 9).toISOString(), actualizada_en: new Date(2026, 11, 13, 9).toISOString() }
  assert.equal(lineaDe(base, HOY), 'Tú · 13 dic · solo para mí')
  assert.equal(lineaDe({ ...base, compartida: true, fijada: true }, HOY), 'Tú · 13 dic · compartida · fijada')
  // La de otra persona siempre es compartida: no hace falta decirlo.
  assert.equal(lineaDe({ ...base, propia: false, compartida: true, autor: 'María Quispe' }, HOY), 'María · 13 dic')
  const aviso = new Date(2026, 11, 15, 9, 0).toISOString()
  assert.equal(lineaDe({ ...base, aviso_en: aviso }, HOY), 'Tú · 13 dic · solo para mí · recordar el 15 dic 09:00')
  assert.equal(lineaDe({ ...base, aviso_en: aviso, avisada: true }, HOY), 'Tú · 13 dic · solo para mí · recordada el 15 dic 09:00')
  assert.equal(lineaDe({ ...base, propia: false, compartida: true, autor: '', actualizada_en: null }, HOY), 'Alguien · 13 dic')
  assert.equal(nombreCorto('  Edison   Achalma '), 'Edison')
})

test('el campo «Recordar el» va y vuelve sin perder la hora del equipo', () => {
  const instante = new Date(2026, 11, 15, 9, 0)
  assert.equal(aCampoFecha(instante.toISOString()), '2026-12-15T09:00')
  assert.equal(deCampoFecha('2026-12-15T09:00'), instante.toISOString())
  assert.equal(aCampoFecha(null), '')
  assert.equal(deCampoFecha(''), null)
  assert.equal(deCampoFecha('mañana'), null)
})

test('cuánto queda solo se dice cuando falta poco', () => {
  assert.equal(restante('x'.repeat(AVISAR_DESDE - 1)), '')
  assert.equal(restante('x'.repeat(MAX_TEXTO - 5)), 'Quedan 5 caracteres')
  assert.equal(restante('x'.repeat(MAX_TEXTO + 3)), 'Sobran 3 caracteres')
})

test('primero las fijadas y, en cada grupo, la más reciente', () => {
  const n = (id: number, fijada: boolean, dia: number) => ({ id, fijada, actualizada_en: new Date(2026, 11, dia).toISOString() })
  assert.deepEqual(ordenar([n(1, false, 3), n(2, true, 1), n(3, false, 9), n(4, true, 5)]).map((x) => x.id), [4, 2, 3, 1])
})
