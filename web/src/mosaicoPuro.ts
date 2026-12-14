/**
 * Lo puro del mosaico (2026-12-13): las cuentas que deciden qué se pinta, sin React, para probarlas solas
 * (`web/pruebas/mosaico.test.ts`). La regla de la casa: una cifra que no cuadra con su total no se muestra.
 */

/** Qué parte de `total` es `n`, de 0 a 1. Sin total (o con datos que no son números) no hay parte: 0. */
export function parteDe(n: number, total: number): number {
  if (!Number.isFinite(n) || !Number.isFinite(total) || total <= 0 || n <= 0) return 0
  return Math.min(1, n / total)
}

/** ¿Cada parte cabe en el total? Solo entonces se pinta un desglose con barras o un anillo. */
export function caben(partes: number[], total: number): boolean {
  return Number.isFinite(total) && total > 0 && partes.every((p) => Number.isFinite(p) && p >= 0 && p <= total)
}

export interface ParteContexto {
  n: number
  /** El rótulo que sigue a la cifra («por atender»). Con `uno`, el singular cuando `n` es 1. */
  texto: string
  uno?: string
  alPulsar?: () => void
  /** La cifra dice algo que urge (vencido, observado): se pinta en el color de error del tema, sin relleno. */
  alerta?: boolean
  /** Sale aunque valga 0 (el total del módulo: «0 documentos» también informa). */
  siempre?: boolean
}

/** Lo que entra en la línea de contexto de una franja: las cifras con algo que decir (las que valen 0 se callan). */
export function partesVisibles<T extends { n: number; siempre?: boolean }>(partes: (T | false | null | undefined)[]): T[] {
  return (partes.filter(Boolean) as T[]).filter((p) => Number.isFinite(p.n) && (p.n > 0 || Boolean(p.siempre)))
}

/** El rótulo de una parte según su número. */
export const rotuloDe = (p: { n: number; texto: string; uno?: string }): string => (p.n === 1 && p.uno ? p.uno : p.texto)
