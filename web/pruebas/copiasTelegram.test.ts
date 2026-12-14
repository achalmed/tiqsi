// Pruebas de los tres estados de la copia en el grupo de Telegram, lo puro (2026-12-07). Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ROTULOS, detalleDeCopias, estaEnElGrupo, estadoDeCopias, porEntidad, type CopiaTelegram,
} from '../src/copiasTelegram.ts'

const copia = (cambios: Partial<CopiaTelegram> = {}): CopiaTelegram => ({
  entidad: 'entrada:12', mensaje_id: 4001, canal_id: 3, tema: 'Mesa de Partes', copia_id: 880,
  enviado_en: '2026-12-05T10:00:00-05:00', quitado_en: null, ...cambios,
})

test('sin el dato no hay marca; con el dato vacío, nunca salió', () => {
  assert.equal(estadoDeCopias(undefined), null)
  assert.equal(estadoDeCopias(null), null)
  assert.equal(estadoDeCopias([])?.estado, 'sin_copia')
})

test('una copia viva deja el registro «en el grupo»', () => {
  const c = estadoDeCopias([copia()])
  assert.equal(c?.estado, 'con_copia')
  assert.equal(c?.vivas.length, 1)
  assert.equal(c?.quitadas.length, 0)
})

test('quitada: tuvo mensaje en el grupo y ya no está', () => {
  const c = estadoDeCopias([copia({ quitado_en: '2026-12-07T09:30:00-05:00' })])
  assert.equal(c?.estado, 'quitada')
  assert.equal(c?.quitadas.length, 1)
  assert.equal(c?.vivas.length, 0)
})

test('una copia que nunca llegó al grupo no es una pérdida', () => {
  // `copia_id` vacío: el aviso existe en el chat pero nunca salió a Telegram, así que el borrado en lote no la
  // tocó. «sin copia», no «quitado».
  const c = estadoDeCopias([copia({ copia_id: null, quitado_en: '2026-12-07T09:30:00-05:00' })])
  assert.equal(c?.estado, 'sin_copia')
  assert.equal(c?.quitadas.length, 0)
})

test('con varios temas, basta uno vivo para seguir «en el grupo»', () => {
  const c = estadoDeCopias([
    copia({ tema: 'Mesa de Partes', quitado_en: '2026-12-07T09:30:00-05:00' }),
    copia({ tema: 'Agenda', mensaje_id: 4002, copia_id: 881 }),
  ])
  assert.equal(c?.estado, 'con_copia')
  assert.deepEqual(c?.vivas.map((x) => x.tema), ['Agenda'])
  assert.deepEqual(c?.quitadas.map((x) => x.tema), ['Mesa de Partes'])
})

test('si se fueron todas, el registro queda «quitado del grupo»', () => {
  const c = estadoDeCopias([
    copia({ tema: 'Mesa de Partes', quitado_en: '2026-12-07T09:30:00-05:00' }),
    copia({ tema: 'Agenda', mensaje_id: 4002, copia_id: 881, quitado_en: '2026-12-07T09:30:01-05:00' }),
  ])
  assert.equal(c?.estado, 'quitada')
  assert.equal(c?.quitadas.length, 2)
})

test('estaEnElGrupo pide el mensaje DEL GRUPO y que nadie lo haya quitado', () => {
  assert.equal(estaEnElGrupo(copia()), true)
  assert.equal(estaEnElGrupo(copia({ quitado_en: '2026-12-07T09:30:00-05:00' })), false)
  assert.equal(estaEnElGrupo(copia({ copia_id: null })), false)
  // El aviso del chat (`mensaje_id`) no decide nada: lo que importa es si hay mensaje en el grupo.
  assert.equal(estaEnElGrupo(copia({ mensaje_id: null })), true)
})

test('porEntidad agrupa la página de una sola lectura', () => {
  const mapa = porEntidad([
    copia({ entidad: 'entrada:12' }),
    copia({ entidad: 'entrada:12', tema: 'Agenda', mensaje_id: 4002, copia_id: 881 }),
    copia({ entidad: 'entrada:13' }),
    copia({ entidad: '' }),
  ])
  assert.deepEqual([...mapa.keys()], ['entrada:12', 'entrada:13'])
  assert.equal(mapa.get('entrada:12')?.length, 2)
  // Lo que no está en el mapa lo lee la fila como «sin copia», no como «no sé».
  assert.equal(estadoDeCopias(mapa.get('entrada:99') ?? [])?.estado, 'sin_copia')
})

test('los rótulos son los tres, cortos y en minúscula', () => {
  assert.deepEqual(Object.values(ROTULOS), ['en el grupo', 'quitado del grupo', 'sin copia'])
})

test('el detalle nombra el tema y la fecha, y avisa de la copia perdida', () => {
  const vivo = detalleDeCopias(estadoDeCopias([copia()])!, (x) => x.slice(0, 10))
  assert.match(vivo, /Mesa de Partes/)
  assert.match(vivo, /2026-12-05/)
  const mixto = detalleDeCopias(estadoDeCopias([
    copia({ quitado_en: '2026-12-07T09:30:00-05:00' }),
    copia({ tema: 'Agenda', mensaje_id: 4002, copia_id: 881 }),
  ])!)
  assert.match(mixto, /Otra copia suya se quitó/)
  assert.match(detalleDeCopias(estadoDeCopias([])!), /Nunca salió/)
})
