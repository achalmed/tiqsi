// Pruebas de la ruta común, lo puro (T1 del Taller, 2026-11-28). Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  avanceDe, colorDeEstado, etapaActualDe, lineaDeEtapa, pasoAbiertoDe, programasPendientes,
  type EtapaDeRuta, type PasoDeRuta, type RutaCompuesta,
} from '../src/rutaPura.ts'

const PALETA = { exito: '#0a0', aviso: '#a80', error: '#a00', bordeFuerte: '#ccc' }

const paso = (id: string, etapa: string, estado: PasoDeRuta['estado'], obligatorio = true): PasoDeRuta =>
  ({ id, nombre: id, obligatorio, estado, cuenta: '', etapa })

const etapa = (clave: string, numero: number, nombre: string, hechos: number, obligatorios: number): EtapaDeRuta =>
  ({ clave, numero, nombre, pasos: obligatorios, obligatorios, hechos, estado: hechos === obligatorios ? 'hecho' : 'en_curso' })

const RUTA: RutaCompuesta = {
  pasos: [paso('idea', 'encargo', 'hecho'), paso('investigacion', 'estudio', 'en_curso'),
    paso('redaccion', 'redaccion', 'falta'), paso('presentacion', 'entrega', 'opcional', false)],
  actual: 1, hechos: 1, obligatorios: 3, linea: 'Paso 2 de 4: investigacion',
  etapas: [etapa('encargo', 1, 'Encargo', 1, 1), etapa('estudio', 3, 'Estudio', 0, 1),
    etapa('redaccion', 5, 'Redacción', 0, 1), etapa('entrega', 7, 'Entrega', 0, 0)],
  programas: [
    { clave: 'biblioteca-studio', nombre: 'Biblioteca Studio', sincroniza: true, pasos: ['Reunir las fuentes', 'Fichar'], pendientes: 2 },
    { clave: 'datafw', nombre: 'Data Studio', sincroniza: false, pasos: ['Traer los datos'], pendientes: 0 },
  ],
}

test('el avance cuenta solo los pasos obligatorios, con su plural', () => {
  assert.equal(avanceDe(RUTA), '1 de 3 pasos hechos')
  assert.equal(avanceDe({ ...RUTA, hechos: 1, obligatorios: 1 }), '1 de 1 paso hecho')
})

test('la etapa actual es la del paso actual, y la última cuando ya está todo hecho', () => {
  assert.equal(etapaActualDe(RUTA)?.clave, 'estudio')
  assert.equal(lineaDeEtapa(RUTA), 'Etapa 3 de 8 · Estudio')
  const hecha = { ...RUTA, actual: null }
  assert.equal(etapaActualDe(hecha)?.clave, 'entrega')
})

test('sin etapas no se inventa la línea: la franja cae a la barra de siempre', () => {
  const sin: RutaCompuesta = { ...RUTA, etapas: undefined }
  assert.equal(etapaActualDe(sin), null)
  assert.equal(lineaDeEtapa(sin), '')
})

test('solo se nombran los programas con pasos pendientes', () => {
  const p = programasPendientes(RUTA)
  assert.deepEqual(p.map((x) => x.nombre), ['Biblioteca Studio'])
  assert.equal(programasPendientes({ ...RUTA, programas: [] }).length, 0)
  assert.equal(programasPendientes({ ...RUTA, programas: undefined }).length, 0)
})

test('el paso abierto es el elegido, si no el actual, si no el último', () => {
  assert.equal(pasoAbiertoDe(RUTA, 'redaccion'), 2)
  assert.equal(pasoAbiertoDe(RUTA, null), 1)
  assert.equal(pasoAbiertoDe(RUTA, 'no-existe'), 1)
  assert.equal(pasoAbiertoDe({ ...RUTA, actual: null }, null), 3)
})

test('cada estado tiene su color de la paleta del anfitrión', () => {
  assert.equal(colorDeEstado('hecho', PALETA), PALETA.exito)
  assert.equal(colorDeEstado('en_curso', PALETA), PALETA.aviso)
  // Lo que falta es neutro: «todavía no» no es un error (si no, un proyecto nuevo se ve como una alarma).
  assert.equal(colorDeEstado('falta', PALETA), PALETA.bordeFuerte)
  assert.equal(colorDeEstado('opcional', PALETA), PALETA.bordeFuerte)
  assert.equal(colorDeEstado('fuera', PALETA), PALETA.bordeFuerte)
})
