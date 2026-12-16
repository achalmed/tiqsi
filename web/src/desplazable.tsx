/**
 * LA BARRA DE DESPLAZAMIENTO SUTIL (2026-11-09; Edison: «cada columna con su propia barra vertical, sutil»).
 *
 * Dos piezas, una sola regla de diseño (fina, tenue, que no compita con el contenido; ninguna en el celular):
 *
 *   - `barraSutilGlobal(paleta)`: el estilo global de la barra nativa, para el `MuiCssBaseline` de cada tema (el de Qillqa
 *     y el de la cáscara mínima). Fina en Firefox (`scrollbar-width`, `scrollbar-color`) y en Chrome (`::-webkit-scrollbar`),
 *     y oculta donde no hay ratón ni panel táctil (`any-pointer: fine`) o la pantalla es angosta (≤ 900 px), donde la página
 *     entera se desplaza. Antes se ocultaba con `pointer: coarse`, que también se cumple en una laptop con pantalla táctil.
 *   - `Desplazable`: la caja de una COLUMNA que se desplaza por su cuenta (la lista y la ficha de una bandeja). Dibuja su
 *     propia barra, porque la nativa no basta: Zen y Firefox con las barras superpuestas de GTK la esconden hasta que uno
 *     desplaza, y quien no tiene ratón ni rueda (la secretaría, con el panel táctil) no tiene de dónde tomarla. Se ve
 *     SIEMPRE que hay más contenido que alto, pero fina y tenue como la nativa del editor: 4 px del gris de los bordes,
 *     que crece a 8 bajo el puntero; se toma en una franja invisible de 14 px de ancho (6 en una pantalla táctil) y se arrastra.
 *   - `BarraPagina`: la misma barra para la PÁGINA (la bandeja de Gestión documental se desplaza entera), solo cuando la
 *     página es más alta que la ventana; esconde la nativa de la página para que no haya dos. La monta el marco del
 *     anfitrión. Va pegada por dentro al borde derecho de la caja marcada con `data-barra-pagina` (la tabla de la bandeja,
 *     que marca `TablaDesplazable`), a lo alto de lo que se ve de ella; sin caja marcada, al borde de la ventana
 *     (2026-11-09, Edison: «está en un lugar incorrecto», junto a la tabla y no en el borde de la ventana).
 *
 * Historia (2026-11-09): primero 6 px siempre visible; luego la nativa en todas partes (Edison: «como la del editor, así de
 * sutil»), y la barra desapareció para quien no usa ratón (Edison: «esa barra vertical la usa la secretaria y otros que no
 * tienen mouse»). Quedó la dibujada, siempre visible, con la medida y el color de la nativa.
 *
 *   <Desplazable sx={{ flex: 1, minHeight: 0, bgcolor: 'background.paper' }}>{filas}</Desplazable>
 *
 * El `sx` es el de la caja que ocupa su lugar en la página (tamaño, fondo, bordes); el de dentro (relleno, `display`), en
 * `sxContenido`. La referencia apunta al elemento que se desplaza (para `scrollTop` o `scrollIntoView`).
 */
import { forwardRef, useCallback, useLayoutEffect, useRef, useState, type HTMLAttributes, type PointerEvent as EventoPuntero, type ReactNode, type UIEvent } from 'react'
import GlobalStyles from '@mui/material/GlobalStyles'
import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import { modoColumna } from './columna'

/** Donde no se dibuja ninguna barra: sin ratón ni panel táctil (teléfono, tableta) o en pantalla angosta. */
export const SIN_BARRA = '@media not all and (any-pointer: fine), (max-width: 899.95px)'

/** Los colores que la barra toma de la paleta del anfitrión. */
export interface PaletaBarra { bordeFuerte: string; apagado: string }

/** El estilo global de la barra nativa: va en `components.MuiCssBaseline.styleOverrides` del tema. */
export function barraSutilGlobal(paleta: Partial<PaletaBarra>) {
  const barra = paleta.bordeFuerte ?? '#D1D1D6'
  return {
    '*': { scrollbarWidth: 'thin', scrollbarColor: `${barra} transparent` },
    '*::-webkit-scrollbar': { width: 8, height: 8 },
    '*::-webkit-scrollbar-track': { background: 'transparent' },
    '*::-webkit-scrollbar-thumb': { backgroundColor: barra, borderRadius: 8, border: '2px solid transparent', backgroundClip: 'content-box' },
    '*::-webkit-scrollbar-thumb:hover': { backgroundColor: paleta.apagado ?? barra },
    [SIN_BARRA]: {
      '*': { scrollbarWidth: 'none' },
      '*::-webkit-scrollbar': { display: 'none', width: 0, height: 0 },
    },
  } as const
}

const MARGEN = 3 // separación de la barra con los bordes de arriba y de abajo
const MINIMO = 28 // alto mínimo de la barra, para que se pueda tomar

/** La barra: dónde va y cuánto mide en una pista de `pista` px (puro). */
export function barraVertical(m: { scrollTop: number; scrollHeight: number; clientHeight: number }, pista: number) {
  const alto = Math.max(MINIMO, (pista * m.clientHeight) / Math.max(1, m.scrollHeight))
  const recorrido = Math.max(1, m.scrollHeight - m.clientHeight)
  return { alto, arriba: ((pista - alto) * Math.min(Math.max(0, m.scrollTop), recorrido)) / recorrido }
}

// La franja que se toma (14 px, invisible) y, dentro, la línea que se ve: 4 px del gris de los bordes, 8 bajo el puntero.
// La franja mide lo que mide la barra (no la pista entera): solo ella toma el puntero. En una PC con pantalla táctil
// (`any-pointer: coarse`) baja a 6 px (2026-11-13): con `touch-action: none`, una franja ancha se quedaba con los toques
// del borde derecho y la columna no se desplazaba con el dedo.
const sxBarra = {
  position: 'absolute', top: 0, right: 0, width: 14, visibility: 'hidden', zIndex: 2, cursor: 'default', touchAction: 'none',
  '&::after': {
    content: '""', position: 'absolute', top: 0, bottom: 0, right: 3, width: 4, borderRadius: 4,
    bgcolor: 'action.disabled', opacity: 0.6, transition: 'opacity 120ms, width 120ms',
  },
  '&:hover::after, &[data-arrastre]::after': { width: 8, opacity: 1, bgcolor: 'text.disabled' },
  '@media (any-pointer: coarse)': { width: 6, '&::after': { right: 1 } },
  [SIN_BARRA]: { display: 'none' },
} as const

/** El arrastre de la barra, sobre cualquier elemento que se desplaza. */
function usarArrastre(desplazado: () => { scrollTop: number; scrollHeight: number; clientHeight: number; pista: number; mover: (y: number) => void } | null) {
  const arrastre = useRef<{ y: number; desde: number; razon: number } | null>(null)
  const tomar = (e: EventoPuntero<HTMLDivElement>) => {
    const d = desplazado()
    if (!d || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.setAttribute('data-arrastre', '')
    const { alto } = barraVertical(d, d.pista)
    arrastre.current = { y: e.clientY, desde: d.scrollTop, razon: (d.scrollHeight - d.clientHeight) / Math.max(1, d.pista - alto) }
  }
  const mover = (e: EventoPuntero<HTMLDivElement>) => {
    const a = arrastre.current
    const d = desplazado()
    if (a && d) d.mover(a.desde + (e.clientY - a.y) * a.razon)
  }
  const soltar = (e: EventoPuntero<HTMLDivElement>) => {
    arrastre.current = null
    e.currentTarget.removeAttribute('data-arrastre')
  }
  return { onPointerDown: tomar, onPointerMove: mover, onPointerUp: soltar, onPointerCancel: soltar }
}

/** Pone la línea de la barra (el `::after` va de arriba a abajo de la franja: la franja es la línea). */
function pintar(b: HTMLDivElement, m: { scrollTop: number; scrollHeight: number; clientHeight: number }, pista: number, desde: number) {
  if (pista < 2 * MINIMO) {
    b.style.visibility = 'hidden'
    return
  }
  if (m.scrollHeight <= m.clientHeight + 1) {
    b.style.visibility = 'hidden'
    return
  }
  const { alto, arriba } = barraVertical(m, pista)
  b.style.visibility = 'visible'
  b.style.height = `${alto}px`
  b.style.transform = `translateY(${desde + arriba}px)`
}

/** `SIN_BARRA` sin el `@media`, para `matchMedia`. */
const CONSULTA_ANGOSTA = SIN_BARRA.replace(/^@media /, '')
const esAngosta = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(CONSULTA_ANGOSTA).matches

/** Los demás atributos (`onPasteCapture`, `role`, `data-*`…) van a la caja de afuera. */
export interface PropsDesplazable extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onScroll' | 'className' | 'style'> {
  children?: ReactNode
  /** La caja en la página: tamaño, fondo, bordes (el desplazamiento lo pone el componente). */
  sx?: SxProps<Theme>
  /** El contenido que se desplaza: relleno, `display: flex`… */
  sxContenido?: SxProps<Theme>
  onScroll?: (e: UIEvent<HTMLDivElement>) => void
  className?: string
}

export const Desplazable = forwardRef<HTMLDivElement, PropsDesplazable>(function Desplazable(
  { children, sx, sxContenido, onScroll, className, ...resto }, ref,
) {
  const caja = useRef<HTMLDivElement | null>(null)
  const contenido = useRef<HTMLDivElement | null>(null)
  const barra = useRef<HTMLDivElement | null>(null)

  // La barra se mueve sin volver a pintar el contenido: alto y posición van directo a su estilo. Es lo único que cambia al
  // desplazar, así que es lo único que corre en `scroll` (barato).
  const pintarBarra = useCallback(() => {
    const c = caja.current
    const b = barra.current
    if (c && b) pintar(b, c, c.clientHeight - 2 * MARGEN, MARGEN)
  }, [])
  // El modo columna (si contiene el desbordamiento, si suelta el overflow) solo cambia con el TAMAÑO, no al desplazar:
  // escribir `overflow`/`overscroll` en cada `scroll` invalidaba el layout y trababa el dedo (2026-12-14, Edison: «se lentea»).
  const ajustarModo = useCallback(() => {
    const c = caja.current
    if (!c) return
    const modo = modoColumna(c, esAngosta())
    c.style.overscrollBehavior = modo.contener ? 'contain' : 'auto'
    c.style.overflow = modo.suelta ? 'visible' : ''
  }, [])
  const medir = useCallback(() => { pintarBarra(); ajustarModo() }, [pintarBarra, ajustarModo])
  // Al desplazar, solo la barra y coalescida a un frame; el modo se reajusta en el ResizeObserver, que es cuando puede cambiar.
  const rafBarra = useRef(0)
  const alDesplazar = useCallback((e: UIEvent<HTMLDivElement>) => {
    if (!rafBarra.current) rafBarra.current = requestAnimationFrame(() => { rafBarra.current = 0; pintarBarra() })
    onScroll?.(e)
  }, [pintarBarra, onScroll])

  useLayoutEffect(() => {
    medir()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(medir)
    if (caja.current) ro.observe(caja.current)
    if (contenido.current) ro.observe(contenido.current)
    return () => { ro.disconnect(); if (rafBarra.current) cancelAnimationFrame(rafBarra.current) }
  }, [medir])

  const ponerCaja = (el: HTMLDivElement | null) => {
    caja.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) ref.current = el
  }

  const eventos = usarArrastre(() => {
    const c = caja.current
    return c && { scrollTop: c.scrollTop, scrollHeight: c.scrollHeight, clientHeight: c.clientHeight, pista: c.clientHeight - 2 * MARGEN, mover: (y: number) => { c.scrollTop = y } }
  })

  return (
    <Box {...resto} className={className} sx={[{ position: 'relative', display: 'flex', flexDirection: 'column', minHeight: 0 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Box
        ref={ponerCaja}
        onScroll={alDesplazar}
        sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}
      >
        <Box ref={contenido} sx={sxContenido}>{children}</Box>
      </Box>
      <Box ref={barra} aria-hidden {...eventos} sx={sxBarra} />
    </Box>
  )
})

/** La barra de la PÁGINA, fija al borde derecho de la ventana: la misma de `Desplazable`, para las páginas que se
 *  desplazan enteras (la bandeja). No se ve si la página cabe en la ventana; esconde la nativa de la página. */
export function BarraPagina() {
  const barra = useRef<HTMLDivElement | null>(null)
  const raiz = () => document.scrollingElement ?? document.documentElement
  // La pista: la parte visible de la caja marcada (o la ventana entera), en coordenadas de la ventana.
  const pista = () => {
    const alto = window.innerHeight
    const ancla = [...document.querySelectorAll<HTMLElement>('[data-barra-pagina]')].find((e) => e.offsetParent !== null)
    if (!ancla) return { arriba: MARGEN, largo: alto - 2 * MARGEN, izquierda: null as number | null }
    const r = ancla.getBoundingClientRect()
    // Debajo de lo que queda pegado arriba: la barra del marco, la franja y la cabecera de la tabla.
    const cabecera = ancla.querySelector('thead')?.getBoundingClientRect().height ?? 0
    const franja = parseFloat(getComputedStyle(ancla).getPropertyValue('--alto-franja')) || 0
    const pegado = altoMarco() + franja + cabecera
    const arriba = Math.max(r.top, pegado) + MARGEN
    return { arriba, largo: Math.min(r.bottom, alto) - MARGEN - arriba, izquierda: r.right - 16 }
  }
  const medir = useCallback(() => {
    const b = barra.current
    if (!b) return
    const r = raiz()
    const p = pista()
    b.style.left = p.izquierda === null ? '' : `${p.izquierda}px`
    b.style.right = p.izquierda === null ? '0px' : 'auto'
    pintar(b, { scrollTop: r.scrollTop, scrollHeight: r.scrollHeight, clientHeight: window.innerHeight }, p.largo, p.arriba)
  }, [])
  useLayoutEffect(() => {
    medir()
    window.addEventListener('scroll', medir, { passive: true })
    window.addEventListener('resize', medir)
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir)
    ro?.observe(document.body)
    return () => {
      window.removeEventListener('scroll', medir)
      window.removeEventListener('resize', medir)
      ro?.disconnect()
    }
  }, [medir])
  const eventos = usarArrastre(() => {
    const r = raiz()
    return { scrollTop: r.scrollTop, scrollHeight: r.scrollHeight, clientHeight: window.innerHeight, pista: pista().largo, mover: (y: number) => window.scrollTo({ top: y }) }
  })
  return (
    <>
      {/* La nativa de la página, fuera: la dibujada la reemplaza (en el celular no hay ninguna). */}
      <GlobalStyles styles={{ html: { scrollbarWidth: 'none' }, 'html::-webkit-scrollbar': { display: 'none' } }} />
      {/* Sobre la barra del marco (1100) y debajo de cajones y diálogos (1200, 1300): no se pone encima de lo que se abre. */}
      <Box ref={barra} aria-hidden {...eventos} sx={{ ...sxBarra, position: 'fixed', top: 0, zIndex: 1150 }} />
    </>
  )
}

/** El alto de lo que el marco deja pegado arriba (su barra), en `--marco-alto` del documento. */
export function altoMarco(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--marco-alto')) || 0
}

/** La barra del marco, pegada arriba (2026-11-09, Edison: «la barra de arriba y los encabezados no deben ocultarse»):
 *  mide su alto y lo pone en `--marco-alto` del documento, para que lo demás se pegue debajo (la cabecera de una tabla,
 *  `TablaDesplazable` en modo página). Va en el `ref` de la barra, que lleva `position: sticky; top: 0`.
 *
 *    const barra = useAltoMarco()
 *    <Box ref={barra} sx={{ position: 'sticky', top: 0, zIndex: 'appBar' }}>…</Box>
 */
export function useAltoMarco() {
  const ref = useRef<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const raiz = document.documentElement
    // Solo si de verdad está pegada (en el celular la barra puede no estarlo): si no, 0.
    const poner = () => raiz.style.setProperty('--marco-alto',
      `${getComputedStyle(el).position === 'sticky' ? Math.round(el.getBoundingClientRect().height) : 0}px`)
    poner()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(poner)
    ro?.observe(el)
    window.addEventListener('resize', poner)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', poner)
      raiz.style.removeProperty('--marco-alto')
    }
  }, [])
  return ref
}

/** El alto que queda desde una caja hasta el pie de la ventana, medido (la barra y las opciones del módulo cambian de alto):
 *  así las columnas ocupan justo la ventana y el pie de su barra se ve. `activo` en falso (el celular) no mide nada.
 *
 *    const { ref, alto } = useAltoHastaAbajo(ancha)
 *    <Box ref={ref} sx={{ display: 'flex', flexDirection: 'column', ...(ancha ? { height: alto } : {}) }}>…</Box>
 */
export function useAltoHastaAbajo(activo = true) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [arriba, setArriba] = useState(96)
  useLayoutEffect(() => {
    if (!activo) return
    const medir = () => ref.current && setArriba(Math.max(0, Math.round(ref.current.getBoundingClientRect().top + window.scrollY)))
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [activo])
  return { ref, alto: `calc(100dvh - ${arriba}px)` }
}
