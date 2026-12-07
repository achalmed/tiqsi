/**
 * TIQSI WEB, EL LENGUAJE VISUAL COMÚN — las piezas puras que todos los módulos dibujan igual, con o sin anfitrión
 * (2026-10-21, para Qillqasqa Q6b-2c). Venían de Qillqa (`componentes/Estilo.tsx`, `BotonActualizar.tsx`,
 * `HojaInferior.tsx`), que ahora las toma de aquí: una sola forma para todas las pantallas.
 *
 *   · `Titulo` — tres niveles, y solo tres: `seccion` (título de un bloque), `sub` (subtítulo dentro de un bloque) y
 *     `grupo` (rótulo de un grupo de campos, con la letra de la etiqueta flotante de un campo).
 *   · `Bloque` — una sección sin caja: espacio, una línea fina arriba (salvo el primero) y un filete a la izquierda.
 *   · `EstadoPieza` — punto + palabra: gris = pendiente, ámbar = parcial, verde = completo.
 *   · `BotonActualizar` — un ícono pequeño que gira mientras el módulo vuelve a leer (no toca lo que espera).
 *   · `HojaInferior` — lo que se abre desde abajo en el celular: esquinas redondeadas, el asa y el borde seguro.
 *   · `pdfEnLinea` — si el navegador muestra un PDF dentro de la página (en el celular, no: se descarga).
 *   · `SiempreOscuro` — lo que se muestra oscuro aunque la página esté en claro (2026-10-27, Edison: la Mediateca y el
 *     kit de transmisiones): el tema oscuro del anfitrión, su fondo y su paleta oscura para `usarPaleta()`.
 *   · `Cifra`, `Segmentado`, `Buscador`, `Vacio` e `Iniciales` (2026-11-08; nacieron en el rediseño de la Mesa de Partes,
 *     Edison: «interactivo, intuitivo, limpio y fácil de usar tanto en celular, tableta y PC»): la cifra que se toca para
 *     filtrar, el selector de pocas opciones, el campo de búsqueda redondeado, el estado vacío y la inicial de un nombre.
 *     Reemplazan a las filas de pastillas y a las cajas de indicadores; nada en mayúsculas sostenidas.
 *
 * Es una entrada aparte (`@qillqa/tiqsi/estilo`) para que el contrato (`@qillqa/tiqsi`), que el anfitrión carga al
 * arrancar, no arrastre MUI: los colores salen de `PALETA`, que se lee al pintar. Solo usa las piezas básicas de MUI
 * (Box, Stack, Typography, Tooltip, IconButton, Drawer): el anfitrión la instala por un enlace y su servidor de desarrollo
 * no preempaqueta lo que importa (un `SvgIcon` que el anfitrión no usa llegaba crudo y la página no abría); el ícono
 * de «Actualizar» es un `<svg>` sobre Box.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import { ContextoPaleta, PALETA, paletaOscura, temaOscuroDelAnfitrion } from './index'
import { ventanaZen } from './ventana'

/** Título con jerarquía fija. `accion` va pegada al borde derecho (un botón, una marca). */
export function Titulo({ nivel = 'seccion', icono, children, accion, sx }: {
  nivel?: 'seccion' | 'sub' | 'grupo'
  icono?: ReactNode
  children: ReactNode
  accion?: ReactNode
  sx?: object
}) {
  const variante = nivel === 'seccion' ? 'h6' : nivel === 'sub' ? 'subtitle2' : 'caption'
  return (
    <Stack direction="row" spacing={0.75} useFlexGap alignItems="center" flexWrap="wrap"
      sx={{ mb: nivel === 'grupo' ? 0.5 : 0.75, minWidth: 0, ...sx }}>
      {icono && <Box sx={{ display: 'flex', color: 'text.secondary', '& svg': { fontSize: 18 } }}>{icono}</Box>}
      <Typography variant={variante} component={nivel === 'seccion' ? 'h2' : nivel === 'sub' ? 'h3' : 'span'}
        sx={nivel === 'grupo' ? { color: 'text.secondary', fontSize: 12, lineHeight: 1.2 } : { minWidth: 0 }}>
        {children}
      </Typography>
      {accion && <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', flex: '0 0 auto' }}>{accion}</Box>}
    </Stack>
  )
}

/** Estado de una pieza (firmado, cargo, respuesta…): la gramática del estado —punto + palabra— sin colores decorativos. */
export function EstadoPieza({ estado, texto }: { estado: 'pendiente' | 'parcial' | 'completo' | 'neutro'; texto: string }) {
  const color = estado === 'completo' ? PALETA.exito : estado === 'parcial' ? PALETA.aviso : PALETA.apagado
  return (
    <Box component="span" sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.75, fontSize: 12, fontWeight: 600,
      color: estado === 'pendiente' || estado === 'neutro' ? 'text.secondary' : color, whiteSpace: 'nowrap',
    }}>
      <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: color, flex: '0 0 auto' }} />
      {texto}
    </Box>
  )
}

/** Bloque de sección sin caja: separación por espacio, una línea fina arriba (salvo el primero) y un filete a la izquierda. */
export function Bloque({ children, primero = false, sx }: { children: ReactNode; primero?: boolean; sx?: object }) {
  return (
    <Box sx={{
      pt: primero ? 0 : 2.5, mt: primero ? 0 : 2.5, borderTop: primero ? 'none' : `1px solid ${PALETA.borde}`,
      pl: 1.5, borderLeft: `2px solid ${PALETA.borde}`, ...sx,
    }}>
      {children}
    </Box>
  )
}

/** «Actualizar» discreto: gira mientras `alActualizar` relee (al menos media vuelta, para que se note). */
export function BotonActualizar({ alActualizar, etiqueta = 'Actualizar', tamano = 'small', color = 'text.secondary' }: {
  /** Vuelve a leer; si devuelve una promesa, el ícono gira hasta que termine. */
  alActualizar: () => void | Promise<unknown>
  etiqueta?: string
  tamano?: 'small' | 'medium'
  /** Color del ícono: `inherit` sobre un encabezado oscuro. */
  color?: string
}) {
  const [girando, setGirando] = useState(false)
  const vivo = useRef(true)
  useEffect(() => () => { vivo.current = false }, [])
  const pulsar = async () => {
    if (girando) return
    setGirando(true)
    const desde = Date.now()
    try {
      await alActualizar()
    } catch {
      /* el módulo ya muestra su propio error */
    } finally {
      window.setTimeout(() => { if (vivo.current) setGirando(false) }, Math.max(0, 450 - (Date.now() - desde)))
    }
  }
  return (
    <Tooltip title={etiqueta} disableInteractive>
      <span>
        <IconButton size={tamano} onClick={() => void pulsar()} aria-label={etiqueta} disabled={girando}
          sx={{ color, '&.Mui-disabled': { color, opacity: 0.7 } }}>
          <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={{
            width: '1em', height: '1em', fill: 'currentColor', fontSize: tamano === 'small' ? 20 : 24,
            '@keyframes tiqsi-girar': { to: { transform: 'rotate(360deg)' } },
            animation: girando ? 'tiqsi-girar 0.9s linear infinite' : 'none',
          }}>
            <path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z" />
          </Box>
        </IconButton>
      </span>
    </Tooltip>
  )
}

/** El papel de toda hoja inferior: una sola forma para todas (en la tableta, centrada y no más ancha que un teléfono). */
export const PAPEL_HOJA = {
  borderTopLeftRadius: 16,
  borderTopRightRadius: 16,
  pb: 'env(safe-area-inset-bottom)',
  maxHeight: '85dvh',
  maxWidth: 640,
  mx: 'auto',
} as const

/** El asa: la rayita que dice «esto se desliza». */
export function Asa() {
  return <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'divider', mx: 'auto', mt: 1, flexShrink: 0 }} />
}

/** El ícono en un círculo de color (como el menú de adjuntar de un chat). */
export function Circulo({ color, tamano = 36, children }: { color: string; tamano?: number; children: ReactNode }) {
  return (
    <Box sx={{
      width: tamano, height: tamano, borderRadius: '50%', bgcolor: `${color}26`, color, flexShrink: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center', '& svg': { fontSize: Math.round(tamano * 0.52) },
    }}>
      {children}
    </Box>
  )
}

/** La hoja inferior con su asa y, si se da, un título breve. */
export function HojaInferior({ abierta, alCerrar, titulo, children }: {
  abierta: boolean
  alCerrar: () => void
  titulo?: ReactNode
  children: ReactNode
}) {
  return (
    <Drawer anchor="bottom" open={abierta} onClose={alCerrar} PaperProps={{ sx: { ...PAPEL_HOJA, display: 'flex', flexDirection: 'column' } }}>
      <Asa />
      {titulo && <Typography component="h2" sx={{ fontWeight: 700, fontSize: 16, px: 2, pt: 1.25, pb: 0.5 }}>{titulo}</Typography>}
      <Box sx={{ overflowY: 'auto', minHeight: 0 }}>{children}</Box>
    </Drawer>
  )
}

/** ¿El navegador muestra un PDF dentro de la página? (`pdfViewerEnabled`; sin él, no en el celular). */
export const pdfEnLinea = (): boolean => {
  const n = navigator as Navigator & { pdfViewerEnabled?: boolean }
  if (typeof n.pdfViewerEnabled === 'boolean') return n.pdfViewerEnabled
  return !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
}

/** Lo que se muestra OSCURO aunque la página esté en claro (Edison 2026-10-27: «la mediateca y kit de transmisiones por
 *  defecto deben ser modo oscuro, incluso cuando los demás estén en modo claro»), como un visor de fotos: la interfaz no
 *  compite con la imagen. Pinta su contenido con el tema oscuro del anfitrión (o uno neutro armado con su paleta
 *  oscura), con su fondo, y da la paleta oscura a `usarPaleta()`. Va dentro del `Marco`: la franja sigue con el modo de
 *  la página. Los diálogos y menús que se abren desde dentro también salen oscuros (el tema viaja por el contexto). */
export function SiempreOscuro({ children, sx }: { children: ReactNode; sx?: object }) {
  const paleta = paletaOscura()
  const tema = useMemo(() => temaOscuroDelAnfitrion() ?? createTheme({
    palette: {
      mode: 'dark',
      primary: { main: paleta.guinda, contrastText: paleta.sobrePrimario },
      background: { default: paleta.fondo, paper: paleta.superficie },
      text: { primary: paleta.texto, secondary: paleta.textoSecundario },
      divider: paleta.borde,
      error: { main: paleta.error }, success: { main: paleta.exito }, warning: { main: paleta.aviso },
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: ventanaZen(paleta, { oscuro: true }),
  }), [paleta])
  return (
    <ContextoPaleta.Provider value={paleta}>
      <ThemeProvider theme={tema}>
        <Box sx={{
          flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative',
          bgcolor: 'background.default', color: 'text.primary', colorScheme: 'dark', ...sx,
        }}>
          {children}
        </Box>
      </ThemeProvider>
    </ContextoPaleta.Provider>
  )
}

// --- piezas de interacción (2026-11-08) ------------------------------------------------------------------------------

/** Las dos primeras iniciales de un nombre («Gobierno Regional de Ayacucho» → «GR»); sin nombre, «?». */
export function iniciales(nombre: string): string {
  const palabras = (nombre ?? '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((p) => p.length > 2 || /^\p{Lu}/u.test(p))
  const letras = palabras.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('')
  return letras || '?'
}

/** El círculo con las iniciales de un nombre; con `resaltado` (lo nuevo), en el acento. */
export function Iniciales({ nombre, resaltado, tam = 36 }: { nombre: string; resaltado?: boolean; tam?: number }) {
  return (
    <Box aria-hidden sx={{
      width: tam, height: tam, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', fontSize: tam * 0.36, fontWeight: 700, letterSpacing: 0.2,
      color: resaltado ? PALETA.acento : 'text.secondary', bgcolor: resaltado ? `${PALETA.acento}1A` : 'action.selected',
    }}>{iniciales(nombre)}</Box>
  )
}

/** Una cifra que se toca para filtrar (o para ir a su lista): el número arriba, la etiqueta abajo; activa, en el acento.
 *  `detalle` es la línea tenue de debajo, si hace falta. Sin `alPulsar`, es solo una cifra. */
export function Cifra({ valor, etiqueta, detalle, activa, alPulsar, color, titulo }: {
  valor: number | string; etiqueta: string; detalle?: string; activa?: boolean; alPulsar?: () => void; color?: string; titulo?: string
}) {
  // El detalle va en un Tooltip y no en `title` (2026-11-13, celular): `title` no sale nunca al tocar; con
  // `enterTouchDelay` 0 basta un toque (y la cifra sin `alPulsar`, deshabilitada, lo recibe por su envoltorio).
  const ayuda = titulo ?? detalle
  const boton = (
    <ButtonBase onClick={alPulsar} focusRipple={Boolean(alPulsar)} disabled={!alPulsar} aria-pressed={alPulsar ? Boolean(activa) : undefined}
      sx={{ flexShrink: 0, minWidth: 64, maxWidth: '100%', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', px: 1.25, py: 0.5, borderRadius: 2,
        bgcolor: activa ? `${PALETA.acento}14` : 'transparent', '&.Mui-disabled': { color: 'inherit' },
        '&:hover': { bgcolor: alPulsar ? (activa ? `${PALETA.acento}1F` : 'action.hover') : 'transparent' } }}>
      <Typography component="span" sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums', color: activa ? PALETA.acento : color ?? 'text.primary' }}>{valor}</Typography>
      <Typography component="span" variant="caption" sx={{ lineHeight: 1.25, color: activa ? PALETA.acento : 'text.secondary', overflowWrap: 'anywhere' }}>{etiqueta}</Typography>
      {detalle && <Typography component="span" sx={{ fontSize: 11, lineHeight: 1.25, color: 'text.disabled', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{detalle}</Typography>}
    </ButtonBase>
  )
  if (!ayuda) return boton
  return (
    <Tooltip title={ayuda} describeChild enterTouchDelay={0} leaveTouchDelay={4000} disableInteractive>
      <Box component="span" sx={{ display: 'inline-flex', flexShrink: 0, maxWidth: '100%' }}>{boton}</Box>
    </Tooltip>
  )
}

/** El selector de dos a seis opciones, como un control segmentado (la elegida, sobre una superficie). En el celular se
 *  desliza de lado si no cabe. */
export function Segmentado<T extends string>({ valor, opciones, alElegir, etiqueta }: {
  valor: T; opciones: { v: T; t: string; titulo?: string }[]; alElegir: (v: T) => void; etiqueta?: string
}) {
  return (
    <Box sx={{ maxWidth: '100%', overflowX: 'auto', scrollbarWidth: 'none', flexShrink: 0 }}>
      <Box role="group" aria-label={etiqueta} sx={{ display: 'inline-flex', p: 0.375, gap: 0.25, borderRadius: 999, bgcolor: 'action.hover' }}>
        {opciones.map((o) => (
          <ButtonBase key={o.v} onClick={() => alElegir(o.v)} aria-pressed={valor === o.v} title={o.titulo} focusRipple
            sx={{ px: 1.25, py: 0.375, minHeight: 24, '@media (pointer: coarse)': { minHeight: 44 }, borderRadius: 999, fontSize: 13, fontWeight: valor === o.v ? 600 : 400, whiteSpace: 'nowrap',
              color: valor === o.v ? 'text.primary' : 'text.secondary', bgcolor: valor === o.v ? 'background.paper' : 'transparent',
              boxShadow: valor === o.v ? '0 1px 2px rgba(0,0,0,.12)' : 'none' }}>
            {o.t}
          </ButtonBase>
        ))}
      </Box>
    </Box>
  )
}

/** El campo de búsqueda redondeado, con su lupa. `alEnter`: lo que hace Enter (buscar, abrir el primero). */
export function Buscador({ valor, alCambiar, placeholder, alEnter, autoFocus, sx }: {
  valor: string; alCambiar: (v: string) => void; placeholder: string; alEnter?: () => void; autoFocus?: boolean; sx?: object
}) {
  return (
    <TextField size="small" value={valor} onChange={(e) => alCambiar(e.target.value)} placeholder={placeholder} autoFocus={autoFocus}
      onKeyDown={(e) => { if (e.key === 'Enter' && alEnter) alEnter() }} inputProps={{ 'aria-label': placeholder }}
      InputProps={{ sx: { borderRadius: 999, bgcolor: 'background.paper', pl: 1.5 }, startAdornment: (
        <InputAdornment position="start">
          <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={{ width: 20, height: 20, fill: 'currentColor', color: 'text.secondary' }}>
            <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
          </Box>
        </InputAdornment>
      ) }}
      sx={{ flex: '1 1 220px', minWidth: 0, ...sx }} />
  )
}

/** El estado vacío: un icono en un círculo tenue, una frase y, si hace falta, lo que se puede hacer. */
export function Vacio({ icono, titulo, texto, accion }: { icono?: ReactNode; titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <Box sx={{ py: { xs: 5, md: 8 }, px: 3, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
      {icono && <Box sx={{ width: 56, height: 56, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary', mb: 0.5 }}>{icono}</Box>}
      <Typography sx={{ fontWeight: 600 }}>{titulo}</Typography>
      {texto && <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 360 }}>{texto}</Typography>}
      {accion}
    </Box>
  )
}
