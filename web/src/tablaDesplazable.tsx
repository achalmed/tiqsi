/**
 * LA TABLA QUE SE RECORRE SIN RATÓN (2026-11-09; Edison: «algunos usuarios no usan mouse o su laptop no acepta moverse con
 * tres dedos desde su touchpad, y bajar hasta abajo de las tablas para tomar la barra horizontal… dificulta o hace demorar su
 * trabajo»).
 *
 * La caja de una tabla ancha (o de cualquier contenido que se desplaza a lo ancho, como un tablero de columnas) con:
 *
 *   - una BARRA HORIZONTAL ARRIBA, pegada a la cabecera: no hay que bajar hasta el pie de la tabla para moverse de derecha
 *     a izquierda (la de abajo sigue). Es NATIVA (una franja que se desplaza a la par de la tabla), así que se ve y se
 *     comporta como todas las barras de Qillqa: en Zen o Firefox, una línea fina que aparece al desplazarse y crece bajo
 *     el ratón (2026-11-09, Edison: «la barra horizontal igual deben tener esa medida y comportamiento»);
 *   - FLECHAS sutiles a la izquierda y a la derecha, a media altura de lo que SE VE de la tabla (si la tabla es más alta
 *     que la ventana y la que se desplaza es la página, como en la bandeja, las flechas la siguen con `position: sticky`,
 *     al ritmo del desplazamiento: antes se recolocaban en JavaScript con cada `scroll` y tiritaban, 2026-11-09, Edison),
 *     solo cuando hay más contenido hacia ese lado: cada toque corre tres cuartos del ancho visible. Si la caja tiene alto propio (`maxHeight`), también arriba y
 *     abajo, en la esquina inferior derecha;
 *   - el TECLADO: la caja se toma con Tab y las flechas, Inicio y Fin la recorren.
 *
 * MODO PÁGINA (`soloHorizontal`, con ratón o panel táctil y pantalla ancha; 2026-11-09, Edison: «cuando hagamos el
 * desplazamiento vertical, la barra de arriba y los encabezados de la tabla no deben ocultarse», en la bandeja con muchos
 * documentos): la que se desplaza a lo alto es la página, y la CABECERA de la tabla (`thead`) y la franja de arriba se
 * quedan pegadas bajo la barra del marco (`--marco-alto`). Una caja que se desplaza a lo ancho no deja pegar nada a la
 * página, así que en este modo la caja no se desplaza: recorta lo que sobra (`overflow-x: clip`) y la franja de arriba
 * (nativa) corre la tabla con `transform`. La rueda o el panel táctil a lo ancho (o con Mayús) mueven la franja; las
 * flechas y el teclado, también. En el celular sigue la caja que se desplaza (con el dedo).
 *
 * La barra de arriba se esconde donde no hay ratón ni panel táctil (`SIN_BARRA`); las flechas quedan, pequeñas.
 *
 *   <TablaDesplazable sx={{ maxHeight: 560, border: '1px solid', borderColor: 'divider', borderRadius: 1 }} etiqueta="Fichas de caso">
 *     <Table stickyHeader size="small">…</Table>
 *   </TablaDesplazable>
 *
 * El `sx` es el de la caja en la página (alto máximo, bordes, fondo). La referencia apunta al elemento que se desplaza.
 */
import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as EventoTecla, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import useMediaQuery from '@mui/material/useMediaQuery'
import IconButton from '@mui/material/IconButton'
import { alpha, type SxProps, type Theme } from '@mui/material/styles'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp'
import { SIN_BARRA } from './desplazable'

// Vidrio (2026-11-17, Edison: «esa elegancia de la barra principal… se ve pasar el contenido por debajo»): la cabecera
// pegada y su franja continúan la barra del marco, translúcidas y con desenfoque, en vez de un blanco macizo.
const VIDRIO = {
  bgcolor: (t: Theme) => alpha(t.palette.background.paper, t.palette.mode === 'dark' ? 0.86 : 0.8),
  backdropFilter: 'saturate(180%) blur(12px)',
  WebkitBackdropFilter: 'saturate(180%) blur(12px)',
}

/** Hacia dónde se puede seguir: lo que decide qué flechas se ven (puro). */
export function hacia(m: { scrollLeft: number; scrollTop: number; scrollWidth: number; scrollHeight: number; clientWidth: number; clientHeight: number }) {
  // 6 px (2026-11-14): en una pantalla táctil, el área de toque invisible de 44 px de un botón pequeño (`::after` del tema)
  // asoma unos píxeles por el borde y, con 2, aparecía la flecha «columnas a la derecha» sin columnas (Seguimiento de
  // enviados en el celular, encima de «Por vencer»).
  const holgura = 6
  return {
    izquierda: m.scrollLeft > holgura,
    derecha: m.scrollLeft + m.clientWidth < m.scrollWidth - holgura,
    arriba: m.scrollTop > holgura,
    abajo: m.scrollTop + m.clientHeight < m.scrollHeight - holgura,
    ancho: m.scrollWidth > m.clientWidth + holgura,
  }
}

/** Dónde están las flechas sin desplazar la página, medido desde el borde de arriba de la caja: el medio de lo que se ve de
 *  ella con la página arriba (`arriba` es su borde en el documento). Al bajar, `sticky` las deja a media ventana (puro). */
export function inicioFlechas(caja: { arriba: number; alto: number }, alto_ventana: number): number {
  const visto = Math.min(caja.alto, alto_ventana - caja.arriba)
  const centro = visto > 32 ? visto / 2 : caja.alto / 2
  return Math.max(16, Math.min(centro, caja.alto - 16))
}

const sxFlecha = {
  position: 'absolute', zIndex: 4, width: 30, height: 30, bgcolor: 'background.paper', color: 'text.secondary',
  border: '1px solid', borderColor: 'divider', boxShadow: '0 1px 3px rgba(0,0,0,.12)', opacity: 0.82,
  transition: 'opacity 120ms', '&:hover': { opacity: 1, bgcolor: 'background.paper', color: 'text.primary' },
} as const

export interface PropsTablaDesplazable {
  children?: ReactNode
  /** La caja en la página: `maxHeight`, bordes, fondo. */
  sx?: SxProps<Theme>
  /** Para lectores de pantalla y el foco con Tab («Fichas de caso»). */
  etiqueta?: string
  /** Sin las flechas de arriba y abajo (un tablero cuya página ya se desplaza). */
  soloHorizontal?: boolean
}

export const TablaDesplazable = forwardRef<HTMLDivElement, PropsTablaDesplazable>(function TablaDesplazable(
  { children, sx, etiqueta = 'Tabla', soloHorizontal = false }, ref,
) {
  const exterior = useRef<HTMLDivElement | null>(null)
  const flechas = useRef<HTMLDivElement | null>(null)
  const caja = useRef<HTMLDivElement | null>(null)
  const espejo = useRef<HTMLDivElement | null>(null)
  const anchoEspejo = useRef<HTMLDivElement | null>(null)
  // Quién movió a quién: el `scroll` que provoca la sincronización no debe devolver el golpe (el rebote dejaba la tabla
  // atrás). Se marca el que se mueve por código y su siguiente `scroll` se ignora.
  const eco = useRef({ caja: false, espejo: false })
  const lienzo = useRef<HTMLDivElement | null>(null)
  // El modo página: con ratón o panel táctil y pantalla ancha (lo contrario de `SIN_BARRA`).
  const fino = useMediaQuery('(any-pointer: fine) and (min-width: 900px)', { noSsr: true })
  const pagina = soloHorizontal && fino
  const enPagina = useRef(pagina)
  enPagina.current = pagina
  const [lados, setLados] = useState({ izquierda: false, derecha: false, arriba: false, abajo: false, ancho: false })

  const medir = useCallback(() => {
    const c = caja.current
    if (!c) return
    if (enPagina.current) {
      medirPagina()
      return
    }
    const h = hacia(c)
    setLados((a) => (a.izquierda === h.izquierda && a.derecha === h.derecha && a.arriba === h.arriba && a.abajo === h.abajo && a.ancho === h.ancho ? a : h))
    const e = exterior.current
    const f = flechas.current
    if (e && f) {
      const r = e.getBoundingClientRect()
      f.style.marginTop = `${inicioFlechas({ arriba: r.top + window.scrollY, alto: r.height }, window.innerHeight)}px`
    }
    // La franja de arriba, con el mismo recorrido que la tabla y en el mismo punto (salvo si fue ella la que movió la tabla).
    const p = espejo.current
    const a = anchoEspejo.current
    const desdeEspejo = eco.current.caja
    eco.current.caja = false
    if (p && a) {
      a.style.width = `${c.scrollWidth - c.clientWidth + p.clientWidth}px`
      if (!desdeEspejo && Math.abs(p.scrollLeft - c.scrollLeft) > 1) {
        eco.current.espejo = true
        p.scrollLeft = c.scrollLeft
      }
    }
  }, [])

  // Modo página: el ancho del contenido es el del lienzo; lo que se ha corrido, el de la franja.
  const medirPagina = useCallback(() => {
    const c = caja.current
    const l = lienzo.current
    if (!c || !l) return
    const p = espejo.current
    const a = anchoEspejo.current
    const ancho = Math.max(l.scrollWidth, l.firstElementChild?.getBoundingClientRect().width ?? 0)
    if (p && a) a.style.width = `${ancho - c.clientWidth + p.clientWidth}px`
    const corrido = p?.scrollLeft ?? 0
    l.style.transform = corrido ? `translateX(${-corrido}px)` : ''
    const h = hacia({ scrollLeft: corrido, scrollWidth: ancho, clientWidth: c.clientWidth, scrollTop: 0, scrollHeight: 0, clientHeight: 0 })
    setLados((x) => (x.izquierda === h.izquierda && x.derecha === h.derecha && x.arriba === h.arriba && x.abajo === h.abajo && x.ancho === h.ancho ? x : h))
    const e = exterior.current
    const f = flechas.current
    if (e) e.style.setProperty('--alto-franja', `${p?.offsetHeight ?? 0}px`)
    if (e && f) {
      const r = e.getBoundingClientRect()
      f.style.marginTop = `${inicioFlechas({ arriba: r.top + window.scrollY, alto: r.height }, window.innerHeight)}px`
    }
  }, [])

  // El desplazamiento mide y escribe estilos; coalescerlo a un frame evita el reflujo forzado por cada evento (2026-12-14,
  // Edison: «al correr rápido se lentea»): en el celular, mover el dedo dispara decenas de `scroll` por segundo.
  const rafMedir = useRef(0)
  const alDesplazar = useCallback(() => {
    if (rafMedir.current) return
    rafMedir.current = requestAnimationFrame(() => { rafMedir.current = 0; medir() })
  }, [medir])

  useLayoutEffect(() => {
    medir()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(medir)
    if (caja.current) {
      ro.observe(caja.current)
      if (caja.current.firstElementChild) ro.observe(caja.current.firstElementChild)
    }
    if (lienzo.current?.firstElementChild) ro.observe(lienzo.current.firstElementChild)
    // El desplazamiento de la página no se escucha: las flechas lo siguen solas (`sticky`).
    window.addEventListener('resize', medir)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', medir)
      if (rafMedir.current) cancelAnimationFrame(rafMedir.current)
    }
  }, [medir, pagina])

  // Al cambiar de modo, la caja vuelve al principio y se mide otra vez.
  useLayoutEffect(() => {
    if (caja.current) caja.current.scrollLeft = 0
    if (espejo.current) espejo.current.scrollLeft = 0
    if (lienzo.current) lienzo.current.style.transform = ''
    medir()
  }, [pagina, medir])

  // Modo página: la rueda o el panel táctil a lo ancho (o la rueda con Mayús) corren la franja. Escuchado a mano, sin
  // `passive`, para poder impedir que el gesto lateral vuelva a la página anterior.
  useEffect(() => {
    const c = caja.current
    if (!pagina || !c) return
    const rueda = (e: WheelEvent) => {
      const p = espejo.current
      if (!p) return
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0
      if (!dx) return
      e.preventDefault()
      p.scrollLeft += dx
    }
    c.addEventListener('wheel', rueda, { passive: false })
    return () => c.removeEventListener('wheel', rueda)
  }, [pagina])

  // La franja de arriba aparece después de la primera medida (cuando se sabe que la tabla es más ancha): medir otra vez
  // para darle el ancho del contenido.
  useLayoutEffect(() => { if (lados.ancho) medir() }, [lados.ancho, medir])

  const ponerCaja = (el: HTMLDivElement | null) => {
    caja.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) ref.current = el
  }
  const correr = (dx: number, dy: number) => {
    const c = caja.current
    if (!c) return
    if (pagina) espejo.current?.scrollBy({ left: dx * c.clientWidth * 0.75, behavior: 'smooth' })
    else c.scrollBy({ left: dx * c.clientWidth * 0.75, top: dy * c.clientHeight * 0.8, behavior: 'smooth' })
  }
  // Modo página: el teclado sobre la caja (la caja ya no se desplaza sola).
  const tecla = (e: EventoTecla<HTMLDivElement>) => {
    const p = espejo.current
    if (!pagina || !p || e.target !== e.currentTarget) return
    const paso = { ArrowLeft: -60, ArrowRight: 60, Home: -p.scrollWidth, End: p.scrollWidth }[e.key]
    if (paso === undefined) return
    e.preventDefault()
    p.scrollLeft += paso
  }

  // La franja de arriba mueve la tabla (y la tabla, a la franja, en `medir`).
  const seguirEspejo = () => {
    if (pagina) {
      medirPagina()
      return
    }
    if (eco.current.espejo) {
      eco.current.espejo = false
      return
    }
    const c = caja.current
    const p = espejo.current
    if (c && p && Math.abs(c.scrollLeft - p.scrollLeft) > 1) {
      eco.current.caja = true
      c.scrollLeft = p.scrollLeft
    }
  }

  return (
    // Con `soloHorizontal` la que se desplaza a lo alto es la página: su barra (`BarraPagina`) se pega a esta caja.
    <Box ref={exterior} data-barra-pagina={soloHorizontal ? '' : undefined}
      sx={[{ position: 'relative', display: 'flex', flexDirection: 'column', minHeight: 0 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {lados.ancho && (
        // Una franja que se desplaza a lo ancho con un contenido tan ancho como la tabla: su barra es la nativa.
        <Box ref={espejo} aria-hidden onScroll={seguirEspejo}
          sx={{ flexShrink: 0, minHeight: 10, overflowX: 'auto', overflowY: 'hidden', [SIN_BARRA]: { display: 'none' },
            ...(pagina ? { position: 'sticky', top: 'var(--marco-alto, 0px)', zIndex: 3, ...VIDRIO, borderRadius: 'inherit' } : {}) }}>
          <Box ref={anchoEspejo} sx={{ height: '1px' }} />
        </Box>
      )}
      <Box ref={ponerCaja} onScroll={pagina ? undefined : alDesplazar} onKeyDown={tecla} tabIndex={0} role="region" aria-label={etiqueta}
        // Solo a lo ancho se contiene el desplazamiento (que el gesto lateral no vuelva a la página anterior). A lo alto NO:
        // con `contain` en los dos ejes, la rueda sobre una tabla sin alto propio (la bandeja) no bajaba la página y había
        // que llevar el puntero fuera de la tabla para desplazarse (2026-11-09, Edison).
        sx={{ flex: 1, minHeight: 0, borderRadius: 'inherit',
          ...(pagina
            // Modo página: la caja recorta (no se desplaza) y la cabecera se pega bajo el marco y la franja.
            ? { overflowX: 'clip', overflowY: 'visible',
                '& thead th': { position: 'sticky', top: 'calc(var(--marco-alto, 0px) + var(--alto-franja, 0px))', zIndex: 2, ...VIDRIO } }
            : { overflow: 'auto', overscrollBehaviorX: 'contain' }),
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 } }}>
        {pagina ? <Box ref={lienzo} sx={{ willChange: 'transform' }}>{children}</Box> : children}
      </Box>
      {/* Una capa del tamaño de la caja y, dentro, una franja sin alto, pegajosa a media ventana: las flechas cuelgan de ella
          y el navegador las mueve con la página, sin JavaScript (y sin saltos). La capa las mantiene dentro de la tabla. */}
      <Box sx={{ position: 'absolute', inset: 0, zIndex: 4, pointerEvents: 'none' }}>
      <Box ref={flechas} sx={{ position: 'sticky', top: '50dvh', height: 0 }}>
        {lados.izquierda && (
          <IconButton size="small" aria-label="Ver las columnas de la izquierda" onClick={() => correr(-1, 0)} sx={{ ...sxFlecha, left: 6, top: -15, pointerEvents: 'auto' }}>
            <ChevronLeftIcon fontSize="small" />
          </IconButton>
        )}
        {lados.derecha && (
          <IconButton size="small" aria-label="Ver las columnas de la derecha" onClick={() => correr(1, 0)} sx={{ ...sxFlecha, right: 6, top: -15, pointerEvents: 'auto' }}>
            <ChevronRightIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
      </Box>
      {!soloHorizontal && (lados.arriba || lados.abajo) && (
        <Box sx={{ position: 'absolute', right: 6, bottom: 8, zIndex: 4, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <IconButton size="small" aria-label="Subir" disabled={!lados.arriba} onClick={() => correr(0, -1)} sx={{ ...sxFlecha, position: 'static', '&.Mui-disabled': { opacity: 0.35, bgcolor: 'background.paper' } }}>
            <KeyboardArrowUpIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" aria-label="Bajar" disabled={!lados.abajo} onClick={() => correr(0, 1)} sx={{ ...sxFlecha, position: 'static', '&.Mui-disabled': { opacity: 0.35, bgcolor: 'background.paper' } }}>
            <KeyboardArrowDownIcon fontSize="small" />
          </IconButton>
        </Box>
      )}
    </Box>
  )
})
