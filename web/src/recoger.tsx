/**
 * RECOGER UN PANEL (2026-12-11, Edison: «esto de ocultar y mostrar secciones… para todos los módulos»). Lo común de
 * toda columna lateral que quita espacio al trabajo: el estado recordado en el aparato y los dos botones, el que la
 * recoge (en su encabezado) y la pestaña que la devuelve (en el borde donde estaba). Cada pantalla decide su rejilla.
 *
 *   const [oculto, alternar] = usePanelRecogido('yachay_nota_contexto')
 *   …{!oculto && <aside><BotonRecoger lado="derecha" alPulsar={alternar} />…</aside>}
 *   …{oculto && <PestanaPanel lado="derecha" rotulo="Mostrar el contexto" alPulsar={alternar} />}
 *
 * La clave se guarda como `qillqa_panel_<clave>` = 'oculto'. Sin almacenamiento, vale para la visita.
 *
 * UN SOLO DIBUJO en todos los módulos (2026-12-13, Edison: «hay varios íconos de abrir y cerrar, debe ser homogéneo»):
 * se oculta con una flecha suelta que apunta hacia donde la cosa se va y se devuelve con la misma flecha, en un botón
 * redondo con borde, apuntando hacia donde vuelve. Ni equis ni rótulos «Ocultar»: quien oculta algo en una pantalla ya
 * sabe hacerlo en todas. Con `lado="arriba"` sirve también para una barra (acciones, filtros) que se recoge hacia arriba.
 */
import { useCallback, useState } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp'
import type { SxProps, Theme } from '@mui/material/styles'

export type LadoPanel = 'izquierda' | 'derecha' | 'arriba'

/** La flecha de cada lado: hacia el borde por donde se va (ocultar) o desde él (mostrar). */
function Flecha({ lado, vuelve }: { lado: LadoPanel; vuelve: boolean }) {
  if (lado === 'arriba') return vuelve ? <KeyboardArrowDownIcon fontSize="small" /> : <KeyboardArrowUpIcon fontSize="small" />
  return (lado === 'izquierda') !== vuelve ? <ChevronLeftIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />
}

const nombre = (clave: string) => `qillqa_panel_${clave}`

/** ¿Está recogido el panel `clave`? (lectura suelta, para quien no usa el hook). */
export function panelRecogido(clave: string, deEntrada = false): boolean {
  try {
    const v = globalThis.localStorage?.getItem(nombre(clave))
    return v == null ? deEntrada : v === 'oculto'
  } catch { return deEntrada }
}

/** El estado recordado de un panel que se recoge: `[oculto, alternar, poner]`. */
export function usePanelRecogido(clave: string, deEntrada = false): [boolean, () => void, (oculto: boolean) => void] {
  const [oculto, setOculto] = useState(() => panelRecogido(clave, deEntrada))
  const poner = useCallback((v: boolean) => {
    setOculto(v)
    try { localStorage.setItem(nombre(clave), v ? 'oculto' : 'visible') } catch { /* sin almacenamiento, vale para esta visita */ }
  }, [clave])
  const alternar = useCallback(() => setOculto((o) => {
    try { localStorage.setItem(nombre(clave), o ? 'visible' : 'oculto') } catch { /* sin almacenamiento */ }
    return !o
  }), [clave])
  return [oculto, alternar, poner]
}

/** El botón que recoge el panel, para su encabezado: la flecha apunta hacia el borde por donde se va. */
export function BotonRecoger({ lado, alPulsar, rotulo = 'Ocultar este panel', sx }: {
  lado: LadoPanel
  alPulsar: () => void
  rotulo?: string
  sx?: SxProps<Theme>
}) {
  return (
    <Tooltip title={rotulo}>
      <IconButton size="small" onClick={alPulsar} aria-label={rotulo} sx={{ color: 'text.secondary', ...sx }}>
        <Flecha lado={lado} vuelve={false} />
      </IconButton>
    </Tooltip>
  )
}

/** La pestaña que devuelve un panel recogido: un botón redondo pegado al borde, sin ocupar ancho en la rejilla
 *  (`flotante`, por omisión) o como un elemento más de una barra (`flotante={false}`). */
export function PestanaPanel({ lado, alPulsar, rotulo = 'Mostrar el panel', arriba = 12, flotante = true, sx }: {
  lado: LadoPanel
  alPulsar: () => void
  rotulo?: string
  /** Distancia al borde superior del contenedor que se desplaza (px), cuando flota. */
  arriba?: number
  flotante?: boolean
  sx?: SxProps<Theme>
}) {
  const boton = (
    <Tooltip title={rotulo} placement={lado === 'izquierda' ? 'right' : lado === 'derecha' ? 'left' : 'bottom'}>
      <IconButton size="small" onClick={alPulsar} aria-label={rotulo}
        sx={{ bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', color: 'text.secondary', '&:hover': { bgcolor: 'background.paper', color: 'text.primary' }, ...(flotante ? {} : sx) }}>
        <Flecha lado={lado} vuelve />
      </IconButton>
    </Tooltip>
  )
  if (!flotante || lado === 'arriba') return boton
  // Ancho cero: no mueve la rejilla; el botón asoma hacia dentro del contenido.
  return (
    <Box sx={{ width: 0, height: 0, position: 'sticky', top: arriba, zIndex: 2, alignSelf: 'flex-start', justifySelf: lado === 'izquierda' ? 'start' : 'end', ...sx }}>
      <Box sx={{ position: 'absolute', top: 0, ...(lado === 'izquierda' ? { left: 4 } : { right: 4 }) }}>{boton}</Box>
    </Box>
  )
}

/**
 * UNA LISTA CON SU DETALLE AL LADO (2026-12-13, el barrido tras «poder ocultar» de la vista dividida): la lista se
 * recoge para dejarle todo el ancho al detalle. Dos piezas, las mismas en cada módulo:
 *
 *   const [sinLista, alternar] = usePanelRecogido('casos_lista')
 *   <Box sx={{ display: 'grid', gridTemplateColumns: sinLista ? `${ANCHO_RIEL}px minmax(0, 1fr)` : '420px minmax(0, 1fr)' }}>
 *     {sinLista && <RielLista alPulsar={alternar} />}
 *     <Box sx={{ display: sinLista ? 'none' : 'block' }}><AsaLista alPulsar={alternar} hueco={16} />…la lista…</Box>
 *     …el detalle…
 *   </Box>
 *
 * `AsaLista` es el botón montado sobre la línea que separa la lista del detalle (`hueco`: los px entre las dos
 * columnas); se queda a la vista aunque la lista se desplace. `RielLista` es la franja angosta que queda en su lugar.
 */
export const ANCHO_RIEL = 32

export function AsaLista({ alPulsar, rotulo = 'Ocultar la lista', hueco = 0, arriba = 8, sx }: {
  alPulsar: () => void
  rotulo?: string
  hueco?: number
  /** Distancia al borde superior de lo que se desplaza, cuando la lista baja con la página. */
  arriba?: number | string
  sx?: SxProps<Theme>
}) {
  return (
    <Box sx={{ position: 'sticky', top: arriba, height: 0, zIndex: 2, ...sx }}>
      <BotonRecoger lado="izquierda" rotulo={rotulo} alPulsar={alPulsar}
        sx={{ position: 'absolute', top: 0, right: -(hueco / 2 + 11), p: 0, width: 22, height: 22, bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider',
          '&:hover': { bgcolor: 'background.paper', color: 'text.primary' } }} />
    </Box>
  )
}

export function RielLista({ alPulsar, rotulo = 'Mostrar la lista', arriba = 8, sx }: {
  alPulsar: () => void
  rotulo?: string
  arriba?: number | string
  sx?: SxProps<Theme>
}) {
  return (
    <Box sx={{ position: 'sticky', top: arriba, alignSelf: 'start', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', minWidth: 0, ...sx }}>
      <PestanaPanel flotante={false} lado="izquierda" rotulo={rotulo} alPulsar={alPulsar} />
    </Box>
  )
}
