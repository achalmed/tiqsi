// La fuente como referencia APA 7: los mismos casos que tests/test_apa.py (las dos reglas van juntas).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { partesApa, referenciaApa } from '../src/apa.ts'

const CASOS: [string, string, number | null, string][] = [
  ['Ministerio de Economía y Finanzas (2026). Consulta Amigable: consulta de ejecución del gasto (SIAF). Nota.',
    'https://apps5.mineco.gob.pe/transparencia/mensual/', null,
    'Ministerio de Economía y Finanzas. (2026). Consulta Amigable: consulta de ejecución del gasto (SIAF) [Conjunto de datos]. Nota. https://apps5.mineco.gob.pe/transparencia/mensual/'],
  ['Instituto Nacional de Estadística e Informática. Encuesta Nacional de Hogares (ENAHO), 2014-2025, microdatos',
    'https://proyectos.inei.gob.pe/microdatos/', 2026,
    'Instituto Nacional de Estadística e Informática. (2026). Encuesta Nacional de Hogares (ENAHO), 2014-2025, microdatos [Conjunto de datos]. https://proyectos.inei.gob.pe/microdatos/'],
  ['MEF — SIAF, volcados anuales de ejecución del gasto (datos abiertos), 2009-2024', '', 2025,
    'Ministerio de Economía y Finanzas. (2025). SIAF, volcados anuales de ejecución del gasto (datos abiertos), 2009-2024 [Conjunto de datos].'],
  ['BCRP, BCRPData, serie PN07845NM: Tasas de interés activas - MN - Consumo', 'https://u', 2026,
    'Banco Central de Reserva del Perú. (2026). Tasas de interés activas: MN - Consumo (Serie PN07845NM) [Conjunto de datos]. BCRPData. https://u'],
  ['Banco Mundial, WDI SL.UEM.TOTL.ZS: Unemployment, total', '', null,
    'Banco Mundial. (s. f.). WDI SL.UEM.TOTL.ZS: Unemployment, total [Conjunto de datos].'],
  ['Cálculo sobre INEI, pobreza monetaria', '', null, 'Cálculo sobre INEI, pobreza monetaria [Conjunto de datos]. (s. f.).'],
]

test('las formas de los paquetes llegan a APA 7 (como en Python)', () => {
  for (const [fuente, url, anio, esperada] of CASOS) assert.equal(referenciaApa(fuente, url, anio), esperada, fuente)
})

test('las partes separan el título para la cursiva', () => {
  const p = partesApa('INEI (2026). Perú: evolución de la pobreza monetaria 2016-2025. Informe técnico.')
  assert.equal(p.autor, 'Instituto Nacional de Estadística e Informática')
  assert.equal(p.titulo, 'Perú: evolución de la pobreza monetaria 2016-2025')
  assert.equal(p.cola, 'Informe técnico')
  assert.equal(referenciaApa(''), '')
})

test('normas, noticias y páginas, como en tiqsi/apa.py (2026-11-16)', async () => {
  const { referenciaNorma, referenciaNoticia, referenciaPagina } = await import('../src/apa.ts')
  assert.equal(referenciaNorma('Ley N.° 27506', 'Ley de Canon', 2001, '2001-07-10'), 'Ley N.° 27506, Ley de Canon. (2001). Diario Oficial El Peruano, 10 de julio de 2001.')
  assert.equal(referenciaNorma('Decreto Supremo N.° 007-2013-EF', '', null, '2013-01-01', '', ['_', '_']), 'Decreto Supremo N.° 007-2013-EF. (2013). _Diario Oficial El Peruano_.')
  assert.equal(referenciaNoticia('Congreso aprueba la ley', 'La República', '2026-11-16', '', 'https://larepublica.pe/x'), 'Congreso aprueba la ley. (2026, 16 de noviembre). La República. https://larepublica.pe/x')
  assert.equal(referenciaNoticia('Congreso aprueba la ley', 'Andina', '2026-11-16', 'Pérez, J.', '', ['_', '_']), 'Pérez, J. (2026, 16 de noviembre). Congreso aprueba la ley. _Andina_.')
  assert.equal(referenciaPagina('Consulta de inversiones (SSI)', 'MEF', '', '', 'https://ofi5.mef.gob.pe/ssi/', 2026), 'Ministerio de Economía y Finanzas. (2026). Consulta de inversiones (SSI). https://ofi5.mef.gob.pe/ssi/')
  assert.equal(referenciaPagina('Directorio Nacional de Municipalidades', '', '', 'INEI', '', null), 'Directorio Nacional de Municipalidades. (s. f.). INEI.')
})

test('pareceApa, como parece_apa (2026-11-16)', async () => {
  const { pareceApa, EJEMPLO_APA } = await import('../src/apa.ts')
  assert.ok(pareceApa(EJEMPLO_APA))
  assert.ok(pareceApa('Elaboración propia con datos de Ministerio de Economía y Finanzas. (2026). Consulta Amigable [Conjunto de datos].'))
  assert.ok(pareceApa('Pérez, J. (2026, 16 de noviembre). Titular. La República.'))
  assert.ok(!pareceApa('INEI, Censo Nacional Agropecuario 2012. Elaboración propia.'))
  assert.ok(!pareceApa('MEF'))
  assert.ok(!pareceApa(''))
})

test('sin autor, el título primero y la fecha después (2026-11-16)', async () => {
  const { partesApa, textoApa, autorInstitucional } = await import('../src/apa.ts')
  assert.equal(textoApa(partesApa('Encuesta de ejemplo', '', 2025)), 'Encuesta de ejemplo [Conjunto de datos]. (2025).')
  assert.equal(autorInstitucional('INEI'), 'Instituto Nacional de Estadística e Informática')
})

test('lo propio no se cita (2026-11-16)', async () => {
  const { pareceApa } = await import('../src/apa.ts')
  assert.ok(pareceApa('Elaboración propia.') && pareceApa('Fotografía propia'))
  assert.ok(!pareceApa('Elaboración propia con datos del INEI'))
})
