/**
 * La ruta de un producto: los tipos y lo puro (T1 del Taller, 2026-11-28;
 * `../qillqa/docs/plataforma/propuesta-taller-de-produccion.md`). Sin React y sin MUI, para que las pruebas de un
 * módulo lo carguen en Node. Los componentes, en `ruta.tsx`.
 *
 * La misma franja para todo lo que el despacho produce: un escrito, un post y un proyecto de ley. Vive aquí, en el
 * contrato común, porque la usan dos módulos (Yachay y Qillqasqa) y ninguno puede importar del otro. Lo que cambia
 * entre ellos es el detalle de un paso (el prompt, los botones), que el módulo inyecta con `detalle`.
 *
 * Plegada es una línea con su barra: la etapa en que va, el paso actual y un tramo por paso agrupado por etapa, con un
 * hueco entre grupos para que se vean las ocho etapas. Un toque la abre en la lista de pasos.
 *
 * Nada se calcula aquí salvo qué pintar: el estado de cada paso y las etapas los arma el servidor («rutas.v1»).
 */
export type EstadoDePaso = 'hecho' | 'en_curso' | 'falta' | 'opcional' | 'fuera'

/** El programa de la familia del que depende un paso (Biblioteca Studio, Ñawinchay, Data Studio…). */
export interface ProgramaDeRuta {
  clave: string
  nombre: string
  que?: string
  orden?: string
  /** ¿Lo que se hace allá vuelve solo a Qillqa (la ruta de cambios), o hay que esperar a que cambie el archivo? */
  sincroniza?: boolean
  pasos?: string[]
  pendientes?: number
}

export interface EtapaDeRuta {
  clave: string
  numero: number
  nombre: string
  que?: string
  pasos: number
  obligatorios: number
  hechos: number
  estado: EstadoDePaso
}

/** Un paso, con lo mínimo que la franja necesita; cada módulo le agrega lo suyo. */
export interface PasoDeRuta {
  id: string
  nombre: string
  que?: string
  numero?: string
  obligatorio: boolean
  estado: EstadoDePaso
  cuenta: string
  falta?: string
  /** La etapa a la que pertenece (clave de `EtapaDeRuta`). */
  etapa?: string
  fuera?: { nombre?: string; orden?: string }
}

export interface RutaCompuesta<P extends PasoDeRuta = PasoDeRuta> {
  pasos: P[]
  /** El índice del primer paso obligatorio sin hacer; null si todos están hechos. */
  actual: number | null
  hechos: number
  obligatorios: number
  linea: string
  etapas?: EtapaDeRuta[]
  programas?: ProgramaDeRuta[]
}

export const NOMBRE_DE_ESTADO: Record<EstadoDePaso, string> = {
  hecho: 'hecho', en_curso: 'en curso', falta: 'falta', opcional: 'opcional', fuera: 'fuera de Qillqa',
}

/** El color de un estado con los nombres de la paleta del anfitrión (`PALETA`).
 *
 *  Lo que falta es **neutro**, no rojo (T1, 2026-11-28, al verlo en vivo): un proyecto de ley recién empezado tiene
 *  catorce pasos sin hacer, y catorce tramos rojos no dicen «todavía no», dicen «algo anda mal». El rojo se reserva
 *  para lo que de verdad está mal; el paso actual ya se distingue porque su tramo es más alto. */
export function colorDeEstado(estado: EstadoDePaso, paleta: Record<string, string>): string {
  return estado === 'hecho' ? paleta.exito : estado === 'en_curso' ? paleta.aviso : paleta.bordeFuerte
}

/** «3 de 9 pasos hechos» (solo los que la ruta exige). */
export function avanceDe(r: RutaCompuesta): string {
  return `${r.hechos} de ${r.obligatorios} ${r.obligatorios === 1 ? 'paso hecho' : 'pasos hechos'}`
}

/** El paso que se muestra abierto: el elegido, o el actual, o el último. */
export function pasoAbiertoDe(r: RutaCompuesta, elegido: string | null): number {
  const i = elegido ? r.pasos.findIndex((p) => p.id === elegido) : -1
  return i >= 0 ? i : r.actual ?? r.pasos.length - 1
}

/** La etapa en que va la ruta: la del paso actual, o la última si ya está todo hecho. */
export function etapaActualDe(r: RutaCompuesta): EtapaDeRuta | null {
  if (!r.etapas?.length) return null
  const clave = r.actual === null ? r.pasos[r.pasos.length - 1]?.etapa : r.pasos[r.actual]?.etapa
  return r.etapas.find((e) => e.clave === clave) ?? null
}

/** «Etapa 3 de 8 · Estudio»: dónde va, antes de en qué paso va. De ocho etapas, el número es el del catálogo. */
export function lineaDeEtapa(r: RutaCompuesta, total = 8): string {
  const e = etapaActualDe(r)
  return e ? `Etapa ${e.numero} de ${total} · ${e.nombre}` : ''
}

/** Los programas de la familia con pasos pendientes: «Biblioteca Studio (2 pasos)». */
export function programasPendientes(r: RutaCompuesta): ProgramaDeRuta[] {
  return (r.programas ?? []).filter((p) => (p.pendientes ?? 0) > 0)
}

