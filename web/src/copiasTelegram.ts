/**
 * ¿ESTE REGISTRO TIENE SU MENSAJE EN EL GRUPO DE TELEGRAM? — lo puro, para la LISTA de cualquier módulo
 * (2026-12-07).
 *
 * El 2026-12-07 una secretaria quiso borrar un aviso del bot desde Telegram Desktop y marcó «Delete all
 * from …», la casilla de moderación que borra TODOS los mensajes del bot en TODOS los temas del grupo.
 * Nadie supo después de qué registros se había ido el mensaje: el dato estaba anotado desde noviembre y
 * nunca llegó a la pantalla. De ahí este indicador, registro por registro, en la bandeja de la Mesa de
 * Partes primero y en las demás listas después.
 *
 * El dato lo sirve el chat por «conversaciones.v1» (`copias_telegram(entidades)`): una fila por copia, con
 * su entidad (`entrada:12`, `doc:95`, `evento:7`), el aviso del chat (`mensaje_id`), el mensaje del grupo
 * (`copia_id`), el NOMBRE de su tema y cuándo se quitó. Aquí no se habla con nadie: se reduce lo que llegó a
 * UNO de tres estados y se le pone su rótulo.
 *
 *   `con_copia`  el mensaje está en el grupo (al menos uno de sus temas).
 *   `quitada`    lo tuvo y ya no está (lo borró alguien allá, o lo retiró el sistema).
 *   `sin_copia`  nunca salió al grupo (lo de antes del puente, o lo que no se publica).
 *
 * Sin el dato (el chat apagado, o un anfitrión sin esa capacidad) la lista no recibe nada y la marca no se
 * pinta: `estadoDeCopias(undefined)` es `null`, no «sin copia». Un hueco en la fila mentiría.
 */

/** Una copia en el grupo, tal como la sirve «conversaciones.v1» (`copias_telegram`). */
export type CopiaTelegram = {
  /** `entrada:12`, `doc:95`, `evento:7`: el registro al que acompaña. */
  entidad: string
  /** El AVISO en el chat (Rimay) del que esto es copia; es el que se nombra para quitarla. */
  mensaje_id: number | null
  /** El canal del chat que lo publicó. */
  canal_id: number | null
  /** El NOMBRE del tema del grupo donde salió («Mesa de Partes», «Gestión documental», «Agenda»). */
  tema: string
  /** El mensaje EN EL GRUPO de Telegram; sin él, la copia nunca llegó a existir allá. */
  copia_id: number | null
  enviado_en: string | null
  /** Cuándo dejó de estar en el grupo; vacío mientras siga allá. */
  quitado_en: string | null
}

export type EstadoCopia = 'con_copia' | 'quitada' | 'sin_copia'

/** Lo que la fila necesita saber: el estado, y con qué mensajes se sostiene. */
export type CopiasDelRegistro = {
  estado: EstadoCopia
  /** Las que siguen en el grupo (vacío salvo en `con_copia`). */
  vivas: CopiaTelegram[]
  /** Las que estuvieron y ya no (lo que hay que poder ver tras un borrado en lote). */
  quitadas: CopiaTelegram[]
}

/** Una copia cuenta como presente si tiene su mensaje EN EL GRUPO (`copia_id`) y nadie la quitó. */
export function estaEnElGrupo(c: CopiaTelegram): boolean {
  return !!c.copia_id && !c.quitado_en
}

/**
 * Las filas de UN registro, reducidas a su estado. `undefined` (no llegó el dato) devuelve `null`: la marca
 * no se pinta. Un arreglo vacío sí es una respuesta: nunca salió al grupo.
 */
export function estadoDeCopias(filas: CopiaTelegram[] | null | undefined): CopiasDelRegistro | null {
  if (!filas) return null
  const vivas = filas.filter(estaEnElGrupo)
  // Quitada es la que llegó al grupo y ya no está; la que nunca tuvo mensaje no se cuenta como pérdida.
  const quitadas = filas.filter((c) => !!c.quitado_en && !!c.copia_id)
  if (vivas.length) return { estado: 'con_copia', vivas, quitadas }
  if (quitadas.length) return { estado: 'quitada', vivas: [], quitadas }
  return { estado: 'sin_copia', vivas: [], quitadas: [] }
}

/**
 * Todas las filas de una página, por entidad, listas para la lista: `porEntidad(filas).get('entrada:12')`.
 * Las entidades que no aparecen quedan fuera del mapa y la fila las lee como «sin copia» (un arreglo vacío).
 */
export function porEntidad(filas: CopiaTelegram[] | null | undefined): Map<string, CopiaTelegram[]> {
  const mapa = new Map<string, CopiaTelegram[]>()
  for (const c of filas ?? []) {
    const clave = c.entidad || ''
    if (!clave) continue
    const grupo = mapa.get(clave)
    if (grupo) grupo.push(c)
    else mapa.set(clave, [c])
  }
  return mapa
}

/** Lo que la fila dice, en tinta apagada y sin gritar. Nada de «sí» ni «no»: lo que pasó con el mensaje. */
export const ROTULOS: Record<EstadoCopia, string> = {
  con_copia: 'en el grupo',
  quitada: 'quitado del grupo',
  sin_copia: 'sin copia',
}

/** El detalle que se ve al pasar el ratón (o al tocar): qué mensaje, en qué tema y desde cuándo. */
export function detalleDeCopias(c: CopiasDelRegistro, fecha: (iso: string) => string = (x) => x): string {
  const nombres = (lista: CopiaTelegram[]) => [...new Set(lista.map((x) => x.tema).filter(Boolean))].join(', ')
  if (c.estado === 'con_copia') {
    const temas = nombres(c.vivas)
    const cuando = c.vivas.map((x) => x.enviado_en).filter(Boolean)[0]
    return [
      `En el grupo de Telegram${temas ? ` (${temas})` : ''}.`,
      cuando ? `Salió el ${fecha(cuando)}.` : '',
      c.quitadas.length ? `Otra copia suya se quitó.` : '',
    ].filter(Boolean).join(' ')
  }
  if (c.estado === 'quitada') {
    const temas = nombres(c.quitadas)
    const cuando = c.quitadas.map((x) => x.quitado_en).filter(Boolean)[0]
    return [
      `Tuvo mensaje en el grupo de Telegram${temas ? ` (${temas})` : ''} y ya no está.`,
      cuando ? `Se quitó el ${fecha(cuando)}.` : '',
    ].filter(Boolean).join(' ')
  }
  return 'Nunca salió al grupo de Telegram.'
}
