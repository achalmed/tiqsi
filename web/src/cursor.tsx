/**
 * EL CURSOR SOBRE UN GRÁFICO (2026-12-13, Edison, con paneles de ejemplo a la vista: la barra bajo el cursor se queda en
 * tinta plena, las demás se atenúan y un cuadro oscuro pequeño dice qué es y cuánto vale). Una sola manera para todos los
 * gráficos en SVG de la plataforma (los de Tiqsi y los del Observatorio):
 *
 *   · `resaltar(tinta)`: va en el `sx` de la caja que envuelve al `<svg>`. Dentro, cada cosa que responde al cursor lleva
 *     la clase `marca` (una barra, un punto, una caja) y, si tiene un relleno que deba subir a tinta plena, este lleva
 *     `relleno`. Con el cursor, el foco del teclado o el toque sobre una marca, las otras bajan a un tercio.
 *   · Lo que entra dibujándose: `crece-x` (una barra horizontal crece desde su base), `crece-y` (una columna sube) y
 *     `traza` (una línea se descubre de izquierda a derecha). Una vez, al montarse; nunca en bucle.
 *   · `<CuadroCursor>`: el cuadro oscuro. Oscuro en los dos modos (como lo que se pinta sobre una foto), con cifras
 *     tabulares; no recibe el puntero.
 *   · `useCuadro()`: para un gráfico que no lleva su propia ayuda, dónde va el cuadro de la marca activa.
 *
 * Todo es CSS de la pantalla: el SVG guarda sus atributos de siempre, así que lo que se copia o se descarga sale igual que
 * antes (sin atenuar, sin animación y sin cuadro). Quien pide «reducir movimiento» no ve transiciones ni entradas.
 */
import { useCallback, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode, type RefObject } from 'react'
import Box from '@mui/material/Box'
import { PALETA } from './index'
import { CURVA, DURA } from './movimiento'

const QUIETO = '@media (prefers-reduced-motion: reduce)'

/** El `sx` de la caja de un gráfico: atenuar lo que no está bajo el cursor y dibujar lo que entra. */
export function resaltar(tinta?: string) {
  return {
    '& .marca': { transition: `opacity ${DURA.paso}ms`, outline: 'none' },
    // El foco lo dicen la tinta plena y el cuadro: el contorno del anfitrión rodearía toda la franja de la marca.
    '& .marca:focus-visible:focus-visible': { outline: 'none' },
    '& .relleno': { transition: `fill ${DURA.paso}ms, opacity ${DURA.paso}ms, fill-opacity ${DURA.paso}ms` },
    '&:has(.marca:hover) .marca:not(:hover), &:has(.marca:focus-visible) .marca:not(:focus-visible)': { opacity: 0.32 },
    '& .marca:hover .relleno, & .marca:focus-visible .relleno, & .marca.relleno:hover, & .marca.relleno:focus-visible': {
      ...(tinta ? { fill: tinta } : {}), opacity: 1, fillOpacity: 1,
    },
    '@keyframes tiqsi-crece-x': { from: { transform: 'scaleX(0)' } },
    '@keyframes tiqsi-crece-y': { from: { transform: 'scaleY(0)' } },
    '@keyframes tiqsi-traza': { from: { clipPath: 'inset(-8px 100% -8px -8px)' }, to: { clipPath: 'inset(-8px -8px -8px -8px)' } },
    '& .crece-x': { transformBox: 'fill-box', transformOrigin: 'left center', animation: `tiqsi-crece-x ${DURA.entrada}ms ${CURVA} backwards` },
    '& .crece-y': { transformBox: 'fill-box', transformOrigin: 'center bottom', animation: `tiqsi-crece-y ${DURA.entrada}ms ${CURVA} backwards` },
    '& .traza': { animation: `tiqsi-traza ${DURA.cuenta}ms ${CURVA} backwards` },
    [QUIETO]: {
      '& .marca, & .relleno': { transition: 'none' },
      '& .crece-x, & .crece-y, & .traza': { animation: 'none' },
    },
  } as const
}

/** El retraso de la entrada de la barra número `i` (las primeras, una tras otra; desde la décimo tercera, juntas). */
export const turno = (i: number) => ({ animationDelay: `${Math.min(Math.max(i, 0), 12) * 24}ms` })

/** El cuadro oscuro: `x`, `y` dentro de la caja (que es `position: relative`). `sobre` lo centra encima del punto; si
 *  no, va abajo a la derecha del cursor. `ancho` (el de la caja) lo mantiene dentro. */
export function CuadroCursor({ x, y, ancho, alto = 0, sobre, children }: { x: number; y: number; ancho?: number; alto?: number; sobre?: boolean; children: ReactNode }) {
  const tope = ancho ? Math.max(0, ancho - 232) : undefined
  const centro = ancho ? Math.min(Math.max(x, 72), Math.max(72, ancho - 72)) : x
  const sx = sobre
    ? (y >= 56 ? { left: centro, top: y - 8, transform: 'translate(-50%, -100%)' }
      // Sin sitio arriba: una columna alta lo lleva dentro, en su cabeza; una barra fina, debajo.
      : { left: centro, top: alto > 64 ? y + 8 : y + alto + 8, transform: 'translateX(-50%)' })
    : { left: tope === undefined ? x + 12 : Math.min(x + 12, tope), top: Math.max(0, y - 8) }
  return (
    <Box role="status" sx={{
      position: 'absolute', pointerEvents: 'none', zIndex: 2, ...sx,
      bgcolor: PALETA.oscuroVisor || '#1D1D1F', color: 'rgba(255,255,255,.96)', border: '1px solid rgba(255,255,255,.14)',
      borderRadius: 1.5, boxShadow: '0 6px 18px rgba(0,0,0,.22)', px: 1.25, py: 0.75, maxWidth: 240, fontSize: 12, lineHeight: 1.4,
      fontVariantNumeric: 'tabular-nums',
      '@keyframes tiqsi-cuadro': { from: { opacity: 0 } }, animation: `tiqsi-cuadro ${DURA.toque}ms backwards`,
      [QUIETO]: { animation: 'none' },
    }}>
      {children}
    </Box>
  )
}

/** Las dos líneas de siempre del cuadro: qué es (tenue) y cuánto vale (fuerte). */
export function LineasCuadro({ titulo, valor, nota }: { titulo: ReactNode; valor: ReactNode; nota?: ReactNode }) {
  return (
    <>
      <Box sx={{ opacity: 0.72 }}>{titulo}</Box>
      <Box sx={{ fontWeight: 700, fontSize: 13 }}>{valor}</Box>
      {nota && <Box sx={{ opacity: 0.72 }}>{nota}</Box>}
    </>
  )
}

/** Para un gráfico sin ayuda propia: qué marca está activa y dónde va su cuadro (encima de ella, dentro de la caja).
 *  `props(clave)` va en el elemento de la marca; con teclado (Tab) y con el dedo responde igual que con el ratón. */
export function useCuadro<T extends HTMLElement = HTMLDivElement>(): {
  caja: RefObject<T>
  activa: { clave: string; x: number; y: number; ancho: number; alto: number } | null
  props: (clave: string) => {
    onPointerEnter: (e: PointerEvent<Element>) => void; onPointerDown: (e: PointerEvent<Element>) => void
    onPointerLeave: (e: PointerEvent<Element>) => void; onFocus: (e: FocusEvent<Element>) => void; onBlur: () => void
  }
} {
  const caja = useRef<T>(null)
  const [activa, setActiva] = useState<{ clave: string; x: number; y: number; ancho: number; alto: number } | null>(null)
  const poner = useCallback((clave: string, el: Element) => {
    const c = caja.current?.getBoundingClientRect()
    // El cuadro va sobre el relleno (la barra), no sobre el grupo entero (que incluye el rótulo).
    const r = (el.querySelector('.relleno') ?? el).getBoundingClientRect()
    if (!c) return
    setActiva({ clave, x: r.left + r.width / 2 - c.left, y: r.top - c.top, ancho: c.width, alto: r.height })
  }, [])
  const props = useCallback((clave: string) => ({
    onPointerEnter: (e: PointerEvent<Element>) => poner(clave, e.currentTarget),
    onPointerDown: (e: PointerEvent<Element>) => poner(clave, e.currentTarget),
    // Con el dedo, el valor se queda hasta tocar otra marca (el dedo «sale» al levantarse).
    onPointerLeave: (e: PointerEvent<Element>) => { if (e.pointerType === 'mouse') setActiva(null) },
    onFocus: (e: FocusEvent<Element>) => poner(clave, e.currentTarget),
    onBlur: () => setActiva(null),
  }), [poner])
  return { caja, activa, props }
}
