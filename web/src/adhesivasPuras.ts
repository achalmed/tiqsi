/**
 * LO PURO DE LAS NOTAS ADHESIVAS (2026-12-13): los seis papeles y sus tonos en claro y en oscuro, la línea tenue de cada
 * nota (quién, cuándo, para quién, recordatorio) y las fechas del campo «Recordar el». Sin React: lo prueba
 * `pruebas/adhesivas.test.ts` (contraste incluido). La pieza es `adhesivas.tsx`.
 */

export const COLORES = ['amarillo', 'verde', 'azul', 'rosa', 'lila', 'gris'] as const
export type ColorNota = typeof COLORES[number]
export const NOMBRE_COLOR: Record<ColorNota, string> = {
  amarillo: 'Amarillo', verde: 'Verde', azul: 'Azul', rosa: 'Rosa', lila: 'Lila', gris: 'Gris',
}

/** El papel de una nota: su fondo, su borde fino (todo alrededor, nunca una franja), la letra y la letra tenue. */
export interface Tono { fondo: string; borde: string; texto: string; tenue: string }

// Pasteles apagados, como los de la Agenda: papel de color sin gritar. Cada letra da 4,5:1 o más sobre su papel
// (pruebas/adhesivas.test.ts); el borde no informa nada, solo cierra la tarjeta.
const CLARO: Record<ColorNota, Tono> = {
  amarillo: { fondo: '#F7EFD8', borde: '#DCCB98', texto: '#3D2E0A', tenue: '#6B5416' },
  verde: { fondo: '#E6F0E0', borde: '#B9D0AB', texto: '#1F3317', tenue: '#3F5E33' },
  azul: { fondo: '#E3EDF7', borde: '#AFC7E2', texto: '#10263F', tenue: '#2F5078' },
  rosa: { fondo: '#F7E6EC', borde: '#E0B9C7', texto: '#40131F', tenue: '#7A3550' },
  lila: { fondo: '#ECEAF8', borde: '#C2BDE6', texto: '#241F4D', tenue: '#4B4488' },
  gris: { fondo: '#EFEEEA', borde: '#CFCEC7', texto: '#2A2A28', tenue: '#5A5955' },
}
const OSCURO: Record<ColorNota, Tono> = {
  amarillo: { fondo: '#3A3018', borde: '#6B5A2A', texto: '#F3E9CC', tenue: '#D6C389' },
  verde: { fondo: '#23331C', borde: '#47633A', texto: '#E0EDD8', tenue: '#B2CCA3' },
  azul: { fondo: '#18293D', borde: '#35557A', texto: '#DCE8F5', tenue: '#A8C2DF' },
  rosa: { fondo: '#3B1E28', borde: '#6E3C4E', texto: '#F4E0E7', tenue: '#DDB0C0' },
  lila: { fondo: '#29254A', borde: '#4A4488', texto: '#E8E6F7', tenue: '#BBB5E3' },
  gris: { fondo: '#2E2E2C', borde: '#5C5B57', texto: '#EDECE8', tenue: '#C9C8C1' },
}
export const TONOS = { claro: CLARO, oscuro: OSCURO } as const

export const esColor = (c: unknown): c is ColorNota => (COLORES as readonly string[]).includes(String(c))
/** El papel de un color en la apariencia de la zona; un color desconocido es el amarillo. */
export const tonoDe = (color: string, modo: 'claro' | 'oscuro' | 'light' | 'dark' = 'claro'): Tono =>
  TONOS[modo === 'oscuro' || modo === 'dark' ? 'oscuro' : 'claro'][esColor(color) ? color : 'amarillo']

export const MAX_TEXTO = 2000
/** Desde cuántos caracteres se enseña cuánto queda. */
export const AVISAR_DESDE = 1800

/** Una nota tal como la da el anfitrión (`/api/adhesivas`). */
export interface NotaAdhesiva {
  id: number
  entidad: string
  texto: string
  color: string
  compartida: boolean
  fijada: boolean
  aviso_en: string | null
  avisada: boolean
  version: number
  autor: string
  propia: boolean
  puede_cambiar: boolean
  puede_quitar: boolean
  creada_en: string | null
  actualizada_en: string | null
  archivada: boolean
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const dos = (n: number) => String(n).padStart(2, '0')

/** «13 dic»; de otro año, «13 dic 2025»; "" si no hay fecha. */
export function fechaCorta(iso: string | null | undefined, hoy: Date = new Date()): string {
  if (!iso) return ''
  const f = new Date(iso)
  if (Number.isNaN(f.getTime())) return ''
  return `${f.getDate()} ${MESES[f.getMonth()]}` + (f.getFullYear() === hoy.getFullYear() ? '' : ` ${f.getFullYear()}`)
}

/** «15 dic 09:00» (la hora no se dice si es medianoche: un recordatorio «para ese día»). */
export function fechaConHora(iso: string | null | undefined, hoy: Date = new Date()): string {
  if (!iso) return ''
  const f = new Date(iso)
  if (Number.isNaN(f.getTime())) return ''
  const hora = f.getHours() || f.getMinutes() ? ` ${dos(f.getHours())}:${dos(f.getMinutes())}` : ''
  return fechaCorta(iso, hoy) + hora
}

/** El nombre de pila con que se firma la nota («Edison Achalma Mendoza» → «Edison»). */
export const nombreCorto = (nombre: string): string => (nombre || '').trim().split(/\s+/)[0] ?? ''

/** La línea tenue de una nota: quién la escribió y cuándo, si es solo suya, si está fijada y su recordatorio. Texto, sin
 *  iconos ni pastillas. */
export function lineaDe(n: Pick<NotaAdhesiva, 'autor' | 'propia' | 'compartida' | 'fijada' | 'aviso_en' | 'avisada' | 'actualizada_en' | 'creada_en'>,
  hoy: Date = new Date()): string {
  const partes = [
    n.propia ? 'Tú' : nombreCorto(n.autor) || 'Alguien',
    fechaCorta(n.actualizada_en ?? n.creada_en, hoy),
    n.compartida ? (n.propia ? 'compartida' : '') : 'solo para mí',
    n.fijada ? 'fijada' : '',
    n.aviso_en ? `${n.avisada ? 'recordada el' : 'recordar el'} ${fechaConHora(n.aviso_en, hoy)}` : '',
  ]
  return partes.filter(Boolean).join(' · ')
}

/** Un instante → el valor de un `<input type="datetime-local">` en la hora del equipo («2026-12-15T09:00»). */
export function aCampoFecha(iso: string | null | undefined): string {
  if (!iso) return ''
  const f = new Date(iso)
  if (Number.isNaN(f.getTime())) return ''
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}T${dos(f.getHours())}:${dos(f.getMinutes())}`
}

/** El valor del campo → el instante con su zona, para el servidor; vacío o ilegible → null (sin recordatorio). */
export function deCampoFecha(valor: string): string | null {
  if (!valor) return null
  const f = new Date(valor)
  return Number.isNaN(f.getTime()) ? null : f.toISOString()
}

/** Cuánto queda por escribir, solo cuando ya falta poco; "" mientras sobra. */
export function restante(texto: string): string {
  const n = texto.length
  if (n < AVISAR_DESDE) return ''
  return n > MAX_TEXTO ? `Sobran ${n - MAX_TEXTO} caracteres` : `Quedan ${MAX_TEXTO - n} caracteres`
}

/** Primero las fijadas; dentro de cada grupo, la más reciente arriba (el orden del servidor, para lo que cambia en pantalla). */
export function ordenar<N extends Pick<NotaAdhesiva, 'fijada' | 'actualizada_en'>>(notas: readonly N[]): N[] {
  const t = (n: N) => (n.actualizada_en ? new Date(n.actualizada_en).getTime() || 0 : 0)
  return [...notas].sort((a, b) => Number(b.fijada) - Number(a.fijada) || t(b) - t(a))
}

/** El aviso entre piezas de la misma pantalla: quien cambia las notas de un registro lo dice y las demás recargan. */
export const EVENTO = 'qillqa:adhesivas'
