// Pruebas de la hoja de cálculo de las tablas (src/hoja/hoja.ts y formulas.ts), lo puro. Desde la raíz de tiqsi:
//   node --test --experimental-strip-types web/pruebas/*.test.ts
// Los casos de casos-hoja.json los pasa también el espejo en Python que imprime el PDF (en Qillqasqa,
// tests/test_hoja.py): el editor y el PDF calculan lo mismo. Lo que necesita TipTap se prueba en quien lo monta.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cambiarCaja, compararCeldas, esEncabezadoDeCodigo, esNumeracionManual, leerNumero, normalizar, planDeHoja, revisar, type TablaPlano } from '../src/hoja/hoja.ts'

const casos = JSON.parse(readFileSync(new URL('./casos-hoja.json', import.meta.url), 'utf8'))

test('lee los números como se escriben en los cuadros (casos compartidos)', () => {
  for (const { texto, numero } of casos.numeros) assert.deepEqual(leerNumero(texto), numero, texto)
})

test('da el formato de la columna (casos compartidos)', () => {
  for (const { texto, formato, resultado } of casos.formatos) assert.equal(normalizar(texto, formato), resultado, `${texto} ${formato}`)
})

test('numera, suma y da formato a las tablas (casos compartidos)', () => {
  for (const { nombre, tabla, cambios } of casos.tablas) assert.deepEqual(planDeHoja(tabla), cambios, nombre)
})

test('una tabla ya al día no pide cambios', () => {
  for (const { tabla } of casos.tablas as { tabla: TablaPlano }[]) {
    const t: TablaPlano = structuredClone(tabla)
    for (const c of planDeHoja(t)) {
      const celda = t.filas[c.fila].celdas[c.celda]
      celda.texto = c.texto
      if (c.formula !== undefined) celda.formula = c.formula || undefined
      if (c.calculado !== undefined) celda.calculado = c.calculado
    }
    assert.deepEqual(planDeHoja(t), [])
  }
})

test('la celda donde se escribe no cambia de formato hasta salir de ella', () => {
  const { tabla } = casos.tablas[0]
  const cambios = planDeHoja(tabla, (f, c) => !(f === 1 && c === 4))
  assert.ok(!cambios.some((c) => c.fila === 1 && c.celda === 4))
})

test('los códigos y los números de orden no son columnas de cifras', () => {
  for (const e of ['CUI', 'Código SNIP', 'RUC', 'D.N.I.', 'DNI', 'N.°', 'Nº', 'Ítem', 'Año', 'Ubigeo', 'Código único de inversiones']) assert.ok(esEncabezadoDeCodigo(e), e)
  for (const e of ['Monto (S/)', 'Beneficiarios', 'Número de beneficiarios', 'Costo total', 'Distrito']) assert.ok(!esEncabezadoDeCodigo(e), e)
})

test('ordena cifras como cifras, fechas como fechas y el texto con tildes; lo vacío al final', () => {
  const orden = (v: string[], asc = true) => [...v].sort((a, b) => compararCeldas(a, b, asc))
  assert.deepEqual(orden(['10', '', '9', 'S/ 1,000.00', '2.5']), ['2.5', '9', '10', 'S/ 1,000.00', ''])
  assert.deepEqual(orden(['10', '', '9', 'S/ 1,000.00'], false), ['S/ 1,000.00', '10', '9', ''])
  assert.deepEqual(orden(['02/01/2026', '31/12/2025', '2026-01-01']), ['31/12/2025', '2026-01-01', '02/01/2026'])
  assert.deepEqual(orden(['Zapote', 'árbol', '', 'abeja', 'Obra 10', 'Obra 9']), ['abeja', 'árbol', 'Obra 9', 'Obra 10', 'Zapote', ''])
})

test('mayúsculas, minúsculas, tipo oración y tipo título', () => {
  assert.equal(cambiarCaja('municipalidad de ñuñoa', 'mayusculas'), 'MUNICIPALIDAD DE ÑUÑOA')
  assert.equal(cambiarCaja('GOBIERNO REGIONAL', 'minusculas'), 'gobierno regional')
  assert.equal(cambiarCaja('MEJORAMIENTO DEL SERVICIO. CREACIÓN DEL PUENTE', 'oracion'), 'Mejoramiento del servicio. Creación del puente')
  assert.equal(cambiarCaja('MUNICIPALIDAD DISTRITAL DE SAN JUAN DE LA BAUTISTA', 'titulo'), 'Municipalidad Distrital de San Juan de la Bautista')
  assert.equal(cambiarCaja('de la cruz', 'titulo', false), 'de la Cruz')
})

test('reconoce una numeración escrita a mano en la primera columna', () => {
  const c = (texto: string) => ({ texto, colspan: 1, rowspan: 1, simple: true })
  const t = (enc: string, ...nums: string[]): TablaPlano => ({ numerar: false, columnas: [], filas: [
    { tipo: '', encabezado: true, celdas: [c(enc), c('Proyecto')] },
    ...nums.map((n) => ({ tipo: '' as const, encabezado: false, celdas: [c(n), c('x')] })),
  ] })
  assert.ok(esNumeracionManual(t('N°', '1', '2.', '3)')))
  assert.ok(esNumeracionManual(t('Ítem', '1', '')))
  assert.ok(!esNumeracionManual(t('N°', '1', '3')))
  assert.ok(!esNumeracionManual(t('Distrito', '1', '2')))
})

// --- Fórmulas (formulas.ts): los casos compartidos con formulas.py ------------------------------------------------
import { desplazar, evaluar, trasladar } from '../src/hoja/formulas.ts'

test('las fórmulas dan lo mismo que en el PDF (casos compartidos)', () => {
  const vacio = { valor: () => undefined, filasDeDatos: [], filas: 1, columnas: 1 }
  for (const { formula, resultado } of casos.evaluaciones) assert.deepEqual(evaluar(formula, vacio), resultado, formula)
  for (const { formula, eje, desde, delta, resultado } of casos.desplazamientos) assert.equal(desplazar(formula, eje, desde, delta), resultado, formula)
  for (const { formula, df, dc, resultado } of casos.traslados) assert.equal(trasladar(formula, df, dc), resultado, formula)
})

test('revisar la tabla encuentra el CUI repetido, la celda vacía y el texto en una columna de cifras', () => {
  const c = (texto: string) => ({ texto, colspan: 1, rowspan: 1, simple: true })
  const t: TablaPlano = { numerar: true, columnas: [], filas: [
    { tipo: '', encabezado: true, celdas: ['N°', 'Proyecto', 'Código único de inversión', 'Monto'].map(c) },
    { tipo: '', encabezado: false, celdas: ['1', 'A', '2482848', '10'].map(c) },
    { tipo: '', encabezado: false, celdas: ['2', 'B', '2559071', 'n/d'].map(c) },
    { tipo: '', encabezado: false, celdas: ['3', '', '2482848', '30'].map(c) },
    { tipo: '', encabezado: false, celdas: ['4', 'D', '2600000', '40'].map(c) },
  ] }
  const h = revisar(t)
  assert.ok(h.some((x) => x.tipo === 'repetido' && x.fila === 3 && x.mensaje.includes('2482848') && x.mensaje.includes('fila 2')))
  assert.ok(h.some((x) => x.tipo === 'vacio' && x.fila === 3 && x.col === 1))
  assert.ok(h.some((x) => x.tipo === 'texto' && x.fila === 2 && x.col === 3))
})
