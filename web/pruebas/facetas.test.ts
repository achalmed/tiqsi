// Pruebas del motor común de filtros (facetas), lo puro (2026-11-10). Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  activa, codigosDeTexto, codigosSinRegistro, cumple, distintos, filtrar, numeroDe, opciones, plano, rangoDe, resumen, sinFaceta,
  type Faceta, type Registro, type Seleccion,
} from '../src/facetas.ts'

const F: Faceta[] = [
  { clave: 'estado', etiqueta: 'Estado (MEF)', tipo: 'categoria', orden: ['Activo', 'Desactivado temporal', 'Cerrado'] },
  { clave: 'departamento', etiqueta: 'Departamento', tipo: 'categoria' },
  { clave: 'provincia', etiqueta: 'Provincia', tipo: 'categoria', padre: 'departamento' },
  { clave: 'pim', etiqueta: 'PIM del año fiscal', tipo: 'rango', formato: 'monto' },
  { clave: 'viable', etiqueta: 'Fecha de viabilidad', tipo: 'fecha' },
  { clave: 'cui', etiqueta: 'CUI', tipo: 'codigos' },
]
const R: Registro[] = [
  { id: 1, estado: 'Activo', departamento: 'Ayacucho', provincia: 'Huamanga', pim: 'S/ 3,659,753.00', viable: '2020-11-22', cui: '2502788' },
  { id: 2, estado: 'Activo', departamento: 'Ayacucho', provincia: 'Lucanas', pim: 0, viable: '2017-03-17', cui: '2325712' },
  { id: 3, estado: 'Desactivado temporal', departamento: 'Ayacucho', provincia: 'Parinacochas', pim: null, viable: '', cui: '2333003' },
  { id: 4, estado: 'Activo', departamento: 'Junín', provincia: 'Jauja', pim: '911,793', viable: '2023-01-05', cui: '2497895' },
  // El mismo CUI en dos filas (dos contratos): cuenta una vez.
  { id: 4, estado: 'Activo', departamento: 'Junín', provincia: 'Jauja', pim: '911,793', viable: '2023-01-05', cui: '2497895' },
  { id: 5, estado: '', departamento: 'Ayacucho', provincia: 'Huamanga', pim: undefined, viable: undefined, cui: '2160012' },
]

test('Y entre filtros, O dentro de un filtro; por id distinto', () => {
  const sel: Seleccion = { estado: { valores: ['Activo', 'Desactivado temporal'] }, departamento: { valores: ['Ayacucho'] } }
  assert.deepEqual(filtrar(R, F, sel).map((r) => r.id), [1, 2, 3])
  assert.equal(distintos(filtrar(R, F, { estado: { valores: ['Activo'] } })), 3)
  assert.ok(activa(sel.estado) && !activa({ valores: [] }) && !activa(undefined))
})

test('el conteo de una faceta aplica las demás y no la propia; con universo, todo', () => {
  const sel: Seleccion = { estado: { valores: ['Activo'] }, departamento: { valores: ['Ayacucho'] } }
  // Estado: con Ayacucho elegido (la otra faceta), sin aplicar su propio Activo.
  assert.deepEqual(opciones(R, F, sel, F[0]), [{ valor: 'Activo', cuenta: 2 }, { valor: 'Desactivado temporal', cuenta: 1 }, { valor: '', cuenta: 1 }])
  // Departamento: con Activo, sin aplicar Ayacucho; Junín sigue (1 CUI distinto aunque tenga dos filas).
  assert.deepEqual(opciones(R, F, sel, F[1]), [{ valor: 'Ayacucho', cuenta: 2 }, { valor: 'Junín', cuenta: 1 }])
  assert.deepEqual(opciones(R, F, sel, F[0], true).map((o) => o.cuenta), [3, 1, 1])
})

test('cascada: las provincias sin registros en el departamento elegido no se ofrecen', () => {
  const sel: Seleccion = { departamento: { valores: ['Junín'] } }
  assert.deepEqual(opciones(R, F, sel, F[2]), [{ valor: 'Jauja', cuenta: 1 }])
  // Una provincia elegida sigue a la vista aunque ya no tenga registros.
  assert.deepEqual(opciones(R, F, { ...sel, provincia: { valores: ['Lucanas'] } }, F[2]).map((o) => o.valor), ['Jauja', 'Lucanas'])
})

test('rangos: el 0 es un dato; lo sin dato entra solo si se pide', () => {
  assert.deepEqual(filtrar(R, F, { pim: { min: 0, max: 1_000_000 } }).map((r) => r.id), [2, 4, 4])
  assert.deepEqual(filtrar(R, F, { pim: { min: 1_000_000, sinDato: true } }).map((r) => r.id), [1, 3, 5])
  assert.deepEqual(rangoDe(R, 'pim'), { min: 0, max: 3_659_753, conDato: 4, sinDato: 2 })
  assert.equal(numeroDe('27.165.634,16'), 27165634.16)
  assert.equal(numeroDe('35,5 %'), 35.5)
  assert.equal(numeroDe('sin dato'), null)
})

test('fechas y códigos pegados', () => {
  assert.deepEqual(filtrar(R, F, { viable: { desde: '2020-01-01' } }).map((r) => r.id), [1, 4, 4])
  const codigos = codigosDeTexto('2502788, 2333003\n2333003 9999999')
  assert.deepEqual(codigos, ['2502788', '2333003', '9999999'])
  assert.deepEqual(filtrar(R, F, { cui: { codigos } }).map((r) => r.id), [1, 3])
  assert.deepEqual(codigosSinRegistro(R, 'cui', codigos), ['9999999'])
})

test('la línea de filtros puestos y la x que quita uno', () => {
  const sel: Seleccion = { estado: { valores: ['Activo', ''] }, pim: { min: 0, max: 1_000_000, sinDato: true }, cui: { codigos: ['1', '2'] } }
  assert.deepEqual(resumen(F, sel).map((x) => x.texto), ['Estado (MEF): Activo, (sin dato)', 'PIM del año fiscal: de S/ 0 a S/ 1,000,000 o sin dato', 'CUI: 2 códigos'])
  assert.deepEqual(Object.keys(sinFaceta(sel, 'pim')), ['estado', 'cui'])
  assert.ok(cumple(R[0], F, {}))
})

test('plano: minúsculas y sin tildes, para las búsquedas locales', () => {
  assert.equal(plano('Viáticos del AÑO'), 'viaticos del ano')
  assert.ok(plano('Resolución Ministerial').includes(plano('resolucion')))
})
