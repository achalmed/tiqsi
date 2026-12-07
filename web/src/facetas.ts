/**
 * EL MOTOR COMÚN DE FILTROS (facetas), lo puro (2026-11-10; fase 2 del plan que aprobó Edison: «conteos facetados,
 * dependientes y acumulativos… el cero y la falta de dato son distintos… se cuentan CUI distintos… el tipo de control según
 * el dato»). Lo usan el oficio con varios CUI, el Generador de consolidados y la Mesa de Partes; la misma semántica en
 * Python está en `tiqsi/facetas.py` (para lo que filtra el servidor).
 *
 * Reglas:
 *  - entre filtros distintos se cruza con Y; dentro de un mismo filtro, con O (Activo O Cerrado);
 *  - el conteo de cada opción aplica los DEMÁS filtros y no el propio (sus opciones no desaparecen al elegir una);
 *    con `universo`, se cuenta sobre todo;
 *  - se cuentan registros DISTINTOS por su `id` (un CUI con varias filas cuenta una vez);
 *  - lo vacío es «(sin dato)», una opción más, y no es 0: un monto 0 es un dato; en un rango, lo sin dato entra solo si
 *    se pide (`sinDato`).
 * Sin dependencias: lo prueba web/pruebas/facetas.test.ts.
 */

export type TipoFaceta = 'categoria' | 'rango' | 'fecha' | 'codigos'

export interface Faceta {
  clave: string
  etiqueta: string
  tipo: TipoFaceta
  /** El grupo en que se muestra («Datos Generales», «Lugar»): con los nombres de la fuente oficial, tal cual. */
  grupo?: string
  /** La sección dentro del grupo («I. INSTITUCIONALIDAD»), tal como la escribe la fuente oficial (2026-11-12). */
  seccion?: string
  /** En cascada: la faceta de la que depende (departamento → provincia → distrito); sus opciones sin registros no se ven. */
  padre?: string
  /** El orden de las opciones (el del MEF: Activo, Desactivado temporal…); lo demás, alfabético y lo vacío al final. */
  orden?: string[]
  /** Cómo se escribe un rango: monto (S/), porcentaje o número. */
  formato?: 'monto' | 'porcentaje' | 'numero'
  /** De dónde sale el dato («consulta del MEF, 2026-11-10»), para decirlo junto al filtro. */
  fuente?: string
}

export interface Eleccion {
  valores?: string[]
  min?: number | null
  max?: number | null
  desde?: string
  hasta?: string
  codigos?: string[]
  /** En un rango o una fecha: incluir también lo que no tiene dato. */
  sinDato?: boolean
}
export type Seleccion = Record<string, Eleccion>
export type Registro = { id: string | number } & Record<string, unknown>

/** El texto para comparar en una búsqueda local: en minúsculas y sin tildes («Viáticos» → «viaticos»). Una sola forma en
 *  toda la plataforma (2026-11-13): una búsqueda que distingue tildes no encuentra lo que el celular escribe sin ellas. */
export const plano = (t: string): string => (t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export const SIN_DATO = '(sin dato)'

const vacio = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && !v.length)

/** Los valores de un campo como texto (una lista da varios; lo vacío, «»). */
export function valoresDe(r: Registro, clave: string): string[] {
  const v = r[clave]
  if (vacio(v)) return ['']
  if (Array.isArray(v)) return v.map((x) => String(x ?? '').trim()).filter(Boolean)
  if (typeof v === 'boolean') return [v ? 'Sí' : 'No']
  return [String(v).trim()]
}

/** El número de un valor, como lo escriba la gente: 27165634.16 ← «S/ 27,165,634.16», «35,5 %», 12. null = sin dato. */
export function numeroDe(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (vacio(v) || typeof v === 'boolean') return null
  let t = String(v).replace(/S\/|\s|%/g, '')
  if (!/\d/.test(t)) return null
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.')   // 27.165.634,16
  else if (/^-?\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.')                            // 35,5
  else t = t.replace(/,/g, '')                                                          // 27,165,634.16
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** Los códigos de lo que se pega (uno por línea, con comas o espacios), sin repetidos, en su orden. */
export function codigosDeTexto(texto: string): string[] {
  return [...new Set(texto.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean))]
}

const normalCodigo = (t: string) => t.toUpperCase().replace(/\s/g, '')

/** ¿La elección filtra algo? */
export function activa(e: Eleccion | undefined): boolean {
  if (!e) return false
  return Boolean(e.valores?.length || e.codigos?.length || (e.min ?? null) !== null || (e.max ?? null) !== null || e.desde || e.hasta)
}

/** ¿El registro cumple la elección de UNA faceta? */
export function cumpleUna(r: Registro, f: Faceta, e: Eleccion | undefined): boolean {
  if (!activa(e)) return true
  const el = e as Eleccion
  if (f.tipo === 'categoria') return valoresDe(r, f.clave).some((v) => el.valores?.includes(v))
  if (f.tipo === 'codigos') {
    const quiero = new Set((el.codigos ?? []).map(normalCodigo))
    return valoresDe(r, f.clave).some((v) => quiero.has(normalCodigo(v)))
  }
  if (f.tipo === 'rango') {
    const n = numeroDe(r[f.clave])
    if (n === null) return Boolean(el.sinDato)
    return (el.min == null || n >= el.min) && (el.max == null || n <= el.max)
  }
  const d = String(r[f.clave] ?? '').slice(0, 10)
  if (!d) return Boolean(el.sinDato)
  return (!el.desde || d >= el.desde) && (!el.hasta || d <= el.hasta)
}

/** ¿Cumple todas las facetas (menos `excepto`)? */
export function cumple(r: Registro, facetas: Faceta[], sel: Seleccion, excepto?: string): boolean {
  return facetas.every((f) => f.clave === excepto || cumpleUna(r, f, sel[f.clave]))
}

export function filtrar<T extends Registro>(registros: T[], facetas: Faceta[], sel: Seleccion): T[] {
  return registros.filter((r) => cumple(r, facetas, sel))
}

/** Cuántos registros DISTINTOS (por id). */
export function distintos(registros: Registro[]): number {
  return new Set(registros.map((r) => String(r.id))).size
}

export interface Opcion { valor: string; cuenta: number }

function ordenar(f: Faceta, opciones: Opcion[]): Opcion[] {
  return opciones.sort((a, b) => {
    if (!a.valor || !b.valor) return a.valor ? -1 : b.valor ? 1 : 0
    const orden = f.orden ?? []
    const [ia, ib] = [orden.indexOf(a.valor), orden.indexOf(b.valor)]
    if (ia !== ib) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib)
    return a.valor.localeCompare(b.valor, 'es')
  })
}

/** Las opciones de una faceta de categoría con su cuenta: sobre lo que dejan los DEMÁS filtros (o sobre todo, con
 *  `universo`). Las elegidas siempre están, aunque cuenten 0; en cascada, las demás sin registros no se ofrecen. */
export function opciones(registros: Registro[], facetas: Faceta[], sel: Seleccion, f: Faceta, universo = false): Opcion[] {
  const base = universo ? registros : registros.filter((r) => cumple(r, facetas, sel, f.clave))
  const ids = new Map<string, Set<string>>()
  for (const r of base) for (const v of new Set(valoresDe(r, f.clave))) {
    if (!ids.has(v)) ids.set(v, new Set())
    ids.get(v)!.add(String(r.id))
  }
  // Las que hay en todo el universo (con 0 aquí), para que no se muevan al elegir; en cascada, solo las que tienen.
  const todas = new Set<string>(f.padre && !universo ? [] : registros.flatMap((r) => valoresDe(r, f.clave)))
  for (const v of sel[f.clave]?.valores ?? []) todas.add(v)
  for (const v of ids.keys()) todas.add(v)
  return ordenar(f, [...todas].map((valor) => ({ valor, cuenta: ids.get(valor)?.size ?? 0 })))
}

/** El mínimo y el máximo de un campo numérico (para sugerir el rango) y cuántos tienen o no dato. */
export function rangoDe(registros: Registro[], clave: string): { min: number | null; max: number | null; conDato: number; sinDato: number } {
  const ns = registros.map((r) => numeroDe(r[clave]))
  const con = ns.filter((n): n is number => n !== null)
  return { min: con.length ? Math.min(...con) : null, max: con.length ? Math.max(...con) : null, conDato: con.length, sinDato: ns.length - con.length }
}

const MONTO = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 })

export function textoNumero(n: number, formato: Faceta['formato']): string {
  if (formato === 'monto') return `S/ ${MONTO.format(n)}`
  if (formato === 'porcentaje') return `${n} %`
  return String(n)
}

/** Lo elegido en cada faceta en una línea corta, para la línea de filtros puestos: [{clave, texto}]. */
export function resumen(facetas: Faceta[], sel: Seleccion): { clave: string; texto: string }[] {
  const salida: { clave: string; texto: string }[] = []
  for (const f of facetas) {
    const e = sel[f.clave]
    if (!activa(e)) continue
    const el = e as Eleccion
    let texto = ''
    if (f.tipo === 'categoria') texto = (el.valores ?? []).map((v) => v || SIN_DATO).join(', ')
    else if (f.tipo === 'codigos') texto = `${el.codigos?.length ?? 0} ${(el.codigos?.length ?? 0) === 1 ? 'código' : 'códigos'}`
    else if (f.tipo === 'rango') {
      const [a, b] = [el.min ?? null, el.max ?? null]
      texto = a !== null && b !== null ? `de ${textoNumero(a, f.formato)} a ${textoNumero(b, f.formato)}`
        : a !== null ? `desde ${textoNumero(a, f.formato)}` : `hasta ${textoNumero(b as number, f.formato)}`
      if (el.sinDato) texto += ' o sin dato'
    } else {
      texto = el.desde && el.hasta ? `del ${el.desde} al ${el.hasta}` : el.desde ? `desde el ${el.desde}` : `hasta el ${el.hasta}`
      if (el.sinDato) texto += ' o sin dato'
    }
    salida.push({ clave: f.clave, texto: `${f.etiqueta}: ${texto}` })
  }
  return salida
}

/** La selección sin una faceta (la «x» de la línea de filtros puestos). */
export function sinFaceta(sel: Seleccion, clave: string): Seleccion {
  const { [clave]: _, ...resto } = sel
  return resto
}

/** Los códigos pegados que no están en los registros (para decir «3 de 4 encontrados»). */
export function codigosSinRegistro(registros: Registro[], clave: string, codigos: string[]): string[] {
  const hay = new Set(registros.flatMap((r) => valoresDe(r, clave)).map(normalCodigo))
  return codigos.filter((c) => !hay.has(normalCodigo(c)))
}
