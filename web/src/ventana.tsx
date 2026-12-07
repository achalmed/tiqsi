/**
 * LA VENTANA «TIPO ZEN BROWSER», COMÚN A TODO EL SISTEMA (2026-11-12, Edison, mostrando «Pegar seguimiento»: «ese tipo de
 * ventanita en todo nuestro sistema puede verse tipo Zen Browser, por favor, te ruego que sea tipo Zen Browser»).
 *
 * El modelo es el vistazo del Directorio de Qillqa (`componentes/directorio/Vistazo.tsx`), que imita el «glance» de Zen:
 * una ventana grande que flota encima de la página con el fondo atenuado y algo desenfocado, una barra de arriba compacta
 * con el título a la izquierda y los iconos a la derecha (abrir aparte, cerrar), el contenido con su propio desplazamiento,
 * y se cierra con Esc o con un clic fuera; en el celular ocupa la pantalla.
 *
 * Se aplica desde el TEMA, no ventana por ventana: `ventanaZen(paleta)` devuelve el aspecto de `Dialog`, `DialogTitle`,
 * `DialogContent` y `DialogActions` para `components` de `createTheme` (el de Qillqa, que comparten todos los módulos que
 * monta, y el de la cáscara mínima de Tiqsi, para el módulo que corre solo). Así lo toman los ~190 diálogos del ecosistema
 * sin reescribirlos:
 *
 *   · El marco: esquinas de 16 px, borde fino, sombra flotante y un margen alrededor; el fondo de la página, atenuado
 *     y con un desenfoque suave. Al abrir, crece desde el 97 % (como el vistazo de Zen), salvo con «reducir movimiento».
 *   · `DialogTitle` es la barra de arriba: compacta, con una línea fina debajo. La «X» de cerrar la pone `PapelVentana`
 *     (el `PaperComponent` por omisión) a la derecha de esa barra, solo si la ventana tiene título y el título no trae ya
 *     su propio botón de cerrar. La X despacha un Esc: MUI lo trata igual que la tecla, así que respeta
 *     `disableEscapeKeyDown` y el `onClose={guardando ? undefined : …}` de quien no quiere cerrarse mientras guarda.
 *   · `DialogContent` se desplaza por su cuenta (la barra y las acciones quedan fijas); los `dividers` ya no dibujan
 *     líneas dobles: la barra de arriba y las acciones llevan la suya.
 *   · `DialogActions`: discretas, con una línea fina encima.
 *   · Esc y un clic fuera cierran. Con algo escrito (un `input` dentro de la ventana), el clic fuera ya NO cierra: la
 *     ventana da un pequeño latido para decir que sigue ahí; Esc, la X o «Cancelar» sí cierran (son a propósito).
 *   · En el celular (< 600 px) la ventana ocupa la pantalla, con la barra arriba y las acciones abajo, como un diálogo
 *     de pantalla completa de Android. Las ventanas chicas (`maxWidth="xs"`: confirmaciones, un par de campos) siguen
 *     saliendo como hoja inferior, con su asa (decisión del 2026-10-12): media pantalla para un «¿Seguro?» no ayuda.
 *   · Las ventanas `fullScreen` a propósito (visores de PDF y de fotos, el caso entero de la Mesa de Partes) no cambian:
 *     son páginas, no vistazos.
 *
 * Claro y oscuro: todo sale de la paleta del anfitrión (`borde`, `bordeFuerte`, `sombraFlotante`) y del tema (el fondo del papel); `oscuro` solo cambia
 * cuánto se atenúa el fondo.
 *
 * Solo usa piezas de MUI que el anfitrión ya importa (Paper, IconButton, Tooltip): su servidor de desarrollo no
 * preempaqueta lo que importa Tiqsi web (ver `estilo.tsx`). El icono de cerrar es un `<svg>` propio.
 */
import { forwardRef, useCallback, useEffect, useRef, type MouseEvent as EventoRaton, type ReactNode, type Ref } from 'react'
import IconButton from '@mui/material/IconButton'
import Paper, { type PaperProps } from '@mui/material/Paper'
import Tooltip from '@mui/material/Tooltip'
import type { Components, Theme } from '@mui/material/styles'

/** Teléfono y tableta, como en el tema de Qillqa. */
const CEL = '@media (max-width: 599.95px)'
const TAB = '@media (max-width: 899.95px)'

/** La clase de la X que pone `PapelVentana` (el tema decide cuándo se ve). */
export const CLASE_CERRAR = 'TiqsiVentana-cerrar'

/** Un título que ya trae su propio botón de cerrar (un icono `Close…` de MUI o un botón «Cerrar…»). */
const TITULO_CON_CERRAR = ':has(> .MuiDialogTitle-root :is([data-testid^="Close"], [aria-label^="Cerrar"]))'

/** Los colores que la ventana toma de la paleta del anfitrión (todos opcionales: cualquier paleta de Tiqsi sirve). */
export type PaletaVentana = Partial<Record<'borde' | 'bordeFuerte' | 'sombra' | 'sombraFlotante', string>>

function IconoCerrar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
      <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
    </svg>
  )
}

function unirRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (nodo: T | null) => {
    for (const r of refs) {
      if (typeof r === 'function') r(nodo)
      else if (r) (r as { current: T | null }).current = nodo
    }
  }
}

const sinMovimiento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * El papel de toda ventana (el `PaperComponent` por omisión de `Dialog`): el de MUI, más la X de la barra de arriba,
 * la entrada «que crece» y la guarda del clic fuera cuando hay algo escrito.
 */
export const PapelVentana = forwardRef<HTMLDivElement, PaperProps & { children?: ReactNode }>(function PapelVentana({ children, ...resto }, ref) {
  const propio = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const papel = propio.current
    const marco = papel?.parentElement // el contenedor de MUI: un clic en él es un clic «fuera»
    if (!papel || !marco) return
    if (!sinMovimiento() && !papel.classList.contains('MuiDialog-paperFullScreen')) {
      papel.animate?.([{ transform: 'scale(0.97)' }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
    }
    let escrito = false
    const alEscribir = () => { escrito = true }
    // MUI decide el «clic fuera» en el mousedown del contenedor (y cierra en el click). Con algo escrito, ese mousedown
    // no llega a MUI y la ventana late en vez de cerrarse.
    const alPresionar = (e: MouseEvent) => {
      if (!escrito || e.target !== marco) return
      e.stopPropagation()
      if (!sinMovimiento()) papel.animate?.([{ transform: 'none' }, { transform: 'scale(1.012)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' })
    }
    papel.addEventListener('input', alEscribir)
    marco.addEventListener('mousedown', alPresionar, true)
    return () => {
      papel.removeEventListener('input', alEscribir)
      marco.removeEventListener('mousedown', alPresionar, true)
    }
  }, [])

  // Cerrar = un Esc desde dentro de la ventana: MUI llama a su `onClose(evento, 'escapeKeyDown')` si lo admite.
  const cerrar = useCallback((e: EventoRaton<HTMLButtonElement>) => {
    e.currentTarget.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
  }, [])

  return (
    <Paper ref={unirRefs(ref, propio)} {...resto}>
      {children}
      <Tooltip title="Cerrar (Esc)">
        <IconButton className={CLASE_CERRAR} size="small" aria-label="Cerrar" onClick={cerrar}><IconoCerrar /></IconButton>
      </Tooltip>
    </Paper>
  )
})

/**
 * El aspecto de las ventanas para `components` de `createTheme`:
 *
 *   createTheme({ components: { ...ventanaZen(PALETA, { oscuro }), MuiPaper: {…} } })
 */
export function ventanaZen(paleta: PaletaVentana, { oscuro = false }: { oscuro?: boolean } = {}): Components<Omit<Theme, 'components'>> {
  const sombra = paleta.sombraFlotante ?? paleta.sombra ?? '0 12px 40px rgba(0, 0, 0, 0.18)'
  const borde = paleta.borde ?? (oscuro ? '#38383B' : '#E5E5EA')
  const asa = paleta.bordeFuerte ?? borde
  return {
    MuiDialog: {
      defaultProps: { PaperComponent: PapelVentana },
      styleOverrides: {
        // El fondo de la página, atenuado y algo desenfocado (el vistazo de Zen). Por la raíz: MUI 5 no aplica
        // `styleOverrides.backdrop` del Dialog (su `styled` dice `overrides` en vez de `overridesResolver`).
        root: { '& > .MuiBackdrop-root:not(.MuiBackdrop-invisible)': { backgroundColor: oscuro ? 'rgba(0, 0, 0, 0.5)' : 'rgba(0, 0, 0, 0.32)', backdropFilter: 'blur(3px)' } },
        // En el celular, las hojas inferiores se pegan abajo (las de pantalla completa la llenan igual).
        container: { [CEL]: { alignItems: 'flex-end' } },
        paper: {
          borderRadius: 16,
          boxShadow: sombra,
          backgroundImage: 'none', // el velo claro que MUI pone a los papeles del modo oscuro
          '&:not(.MuiDialog-paperFullScreen)': { border: `1px solid ${borde}` },
          '&.MuiDialog-paperFullScreen': { borderRadius: 0 },
          // La X de la barra de arriba: solo con título, y solo si el título no trae la suya.
          [`& > .${CLASE_CERRAR}`]: { display: 'none', position: 'absolute', top: 8, right: 10, zIndex: 2, color: 'inherit', opacity: 0.72, '&:hover': { opacity: 1 } },
          [`& > .MuiDialogTitle-root ~ .${CLASE_CERRAR}`]: { display: 'inline-flex' },
          [`&${TITULO_CON_CERRAR} > .${CLASE_CERRAR}`]: { display: 'none' },
          '& > .MuiDialogTitle-root': { paddingRight: 52 },
          [`&${TITULO_CON_CERRAR} > .MuiDialogTitle-root`]: { paddingRight: 12 },
          [TAB]: { [`& > .${CLASE_CERRAR}`]: { top: 6, right: 6 }, '& > .MuiDialogTitle-root': { paddingRight: 46 } },
          [CEL]: {
            // En el teléfono, toda ventana ocupa la pantalla…
            '&:not(.MuiDialog-paperFullScreen)': {
              margin: 0, width: '100%', maxWidth: '100%', height: '100%', maxHeight: '100%', borderRadius: 0, border: 'none',
              paddingTop: 'env(safe-area-inset-top)',
            },
            // …salvo las chicas, que salen como hoja inferior con su asa (las de `HojaInferior`).
            '&.MuiDialog-paperWidthXs:not(.MuiDialog-paperFullScreen)': {
              height: 'auto', maxHeight: 'calc(100% - 32px)', borderRadius: '16px 16px 0 0', paddingTop: 0,
              paddingBottom: 'env(safe-area-inset-bottom)', borderTop: `1px solid ${borde}`,
              '&::before': { content: '""', display: 'block', flexShrink: 0, width: 36, height: 4, borderRadius: 2, backgroundColor: asa, margin: '8px auto 0' },
              [`& > .${CLASE_CERRAR}`]: { top: 14 },
            },
          },
        },
      },
    },
    // La barra de arriba: el título a la izquierda, compacto, con una línea fina debajo.
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontSize: '1rem', fontWeight: 600, lineHeight: 1.35, letterSpacing: '-0.005em',
          padding: '12px 18px', minHeight: 48, boxSizing: 'border-box', borderBottom: `1px solid ${borde}`,
          [TAB]: { fontSize: 14, padding: '10px 14px', minHeight: 44 },
        },
      },
    },
    // El contenido, con su propio desplazamiento (el de MUI con `scroll="paper"`, que es el de omisión).
    MuiDialogContent: {
      styleOverrides: {
        root: {
          padding: '16px 18px',
          // MUI quita el relleno de arriba tras un título; con la barra separada por su línea, hace falta. Manda sobre el
          // `pt: '8px !important'` que unas 30 ventanas ponían para dar aire a la etiqueta del primer campo, y sobre el
          // `pt: 0` de las confirmaciones (el texto quedaría pegado a la línea). No toca las de `dividers`: ahí MUI ya
          // deja el relleno y alguna va a sangre completa (`p: 0`: las versiones de una parte, el organigrama).
          '.MuiDialogTitle-root + &:not(.MuiDialogContent-dividers)': { paddingTop: '16px !important' },
          [TAB]: { padding: '12px 14px', '.MuiDialogTitle-root + &:not(.MuiDialogContent-dividers)': { paddingTop: '12px !important' } },
        },
        // Las líneas ya las ponen la barra de arriba y las acciones: nada de líneas dobles.
        dividers: { borderTop: 'none', borderBottom: 'none' },
      },
    },
    // Las acciones de abajo, discretas: una línea fina encima y botones a la derecha.
    MuiDialogActions: {
      styleOverrides: {
        root: {
          padding: '10px 14px', borderTop: `1px solid ${borde}`,
          // Sin botones (el «Cerrar» de abajo se quitó: la X de arriba basta), la barra no se dibuja.
          '&:empty': { display: 'none' },
          [TAB]: { padding: '8px 12px' },
          [CEL]: { paddingBottom: 'calc(8px + env(safe-area-inset-bottom))' },
        },
      },
    },
  }
}
