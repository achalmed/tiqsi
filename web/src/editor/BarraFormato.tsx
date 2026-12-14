/**
 * BarraFormato — la barra de redacción COMÚN de los editores de Qillqa
 * (2026-10-01): documentos (oficio, carta, informe, memorando…) y partes de un
 * proyecto de ley, por turnos o en edición simultánea. Antes vivía dentro de
 * EditorDocumento y el proyecto de ley solo tenía «Texto citado»; ahora todos
 * comparten la misma lógica y cada tipo agrega lo suyo en `extras`.
 *
 * Sutil a propósito: a la vista, lo frecuente (negrita, cursiva, subrayado,
 * listas, sangría, enlace, nota al pie, tabla); lo demás (alineación, tipo de
 * sangría, título, salto de página) en el menú «⋯». Todo funciona igual dentro
 * de una celda de tabla: los comandos actúan sobre la selección.
 *
 * El menú contextual de TABLAS (clic derecho sobre una tabla) es `MenuTabla`
 * con `useMenuTabla`: alinear celda/fila/columna/tabla y filas/columnas.
 *
 * Herramientas tipo Word (2026-10-05, pedido del asesor de proyectos de ley):
 * deshacer/rehacer, tachado, superíndice y subíndice, buscar y reemplazar
 * (Ctrl+F / Ctrl+H), contador de palabras, nota al pie en su diálogo, y en las
 * tablas fila arriba, columna a la izquierda, combinar y dividir celdas, y el
 * título y la fuente del cuadro («CUADRO — N° n» en el PDF).
 */
import MenuFlotante from './MenuFlotante.tsx'
import type { SxProps, Theme } from '@mui/material/styles'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import { NodeSelection } from '@tiptap/pm/state'
import { Fragment } from '@tiptap/pm/model'
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListSubheader from '@mui/material/ListSubheader'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import ToggleButton from '@mui/material/ToggleButton'
import UndoIcon from '@mui/icons-material/Undo'
import RedoIcon from '@mui/icons-material/Redo'
import StrikethroughSIcon from '@mui/icons-material/StrikethroughS'
import SubscriptIcon from '@mui/icons-material/Subscript'
import FindReplaceIcon from '@mui/icons-material/FindReplace'
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import CloseIcon from '@mui/icons-material/Close'
import NotesIcon from '@mui/icons-material/Notes'
import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import FormatUnderlinedIcon from '@mui/icons-material/FormatUnderlined'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import SortByAlphaIcon from '@mui/icons-material/SortByAlpha'
import FormatIndentIncreaseIcon from '@mui/icons-material/FormatIndentIncrease'
import FormatIndentDecreaseIcon from '@mui/icons-material/FormatIndentDecrease'
import InsertLinkIcon from '@mui/icons-material/InsertLink'
import SuperscriptIcon from '@mui/icons-material/Superscript'
import TableChartIcon from '@mui/icons-material/TableChart'
import MoreHorizIcon from '@mui/icons-material/MoreHoriz'
import FormatAlignJustifyIcon from '@mui/icons-material/FormatAlignJustify'
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft'
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter'
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight'
import TitleIcon from '@mui/icons-material/Title'
import InsertPageBreakIcon from '@mui/icons-material/InsertPageBreak'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import CheckIcon from '@mui/icons-material/Check'
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh'
import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import { TIPOS_SANGRIA } from './SangriaParrafo.ts'
import { BarraTabla, ManijasTabla, MenuTabla as MenuDeTabla, enElCursor, estiloTabla, type EstadoMenuTabla as EstadoDelMenu } from '../hoja/editor.tsx'
import { textoATabla } from '../hoja/index.ts'
import { claveBusqueda } from './BuscarReemplazar.ts'
import { EVENTO_ABRIR_NOTA } from './NotaAlPie.ts'
import { conLaReferencia, fuentesQueCoinciden, type FuenteDeNota } from './fuenteDeNota.ts'
import { contarCambios } from './cambios.ts'
import PanelCambios from './PanelCambios.tsx'
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined'
import TrackChangesIcon from '@mui/icons-material/TrackChanges'
import BorderColorOutlinedIcon from '@mui/icons-material/BorderColorOutlined'
import FormatClearIcon from '@mui/icons-material/FormatClear'
import FormatPaintOutlinedIcon from '@mui/icons-material/FormatPaintOutlined'
import type { Mark as MarcaPM } from '@tiptap/pm/model'
import { describirInforme, describirPendiente, huboCambios, ordenarTextoWord, porOrdenar, resumenPendiente, tramoDeListas, type Informe, type Nodo } from './ordenarWord.ts'
import { ejemploMarca, ORDINALES, ORDINALES_A, VARIEDADES, type Variedad } from './MarcaLista.ts'
// Quitar formato vive aparte: lo usan también el menú del clic derecho y la barrita flotante, y así
// no se importan entre sí.
import { quitarFormato } from './quitarFormato.ts'
export { quitarFormato } from './quitarFormato.ts'
import { COLORES_TEXTO } from './ColorTexto.ts'
import { avisar, pedirTexto, PALETA } from '../index.tsx'
import useMediaQuery from '@mui/material/useMediaQuery'
import { filtroHerramientas, type Herramienta } from './soporte.ts'
// Los tipos de las órdenes que la barra llama de extensiones que monta quien la usa (alinear, superíndice, subíndice); en
// tiempo de ejecución no se importan: si el editor no las monta, `segunEsquema` no ofrece sus botones.
import type {} from '@tiptap/extension-text-align'
import type {} from '@tiptap/extension-superscript'
import type {} from '@tiptap/extension-subscript'

/** Estilos del contenido compartidos por los editores: listas, tablas, notas,
 *  saltos de página y texto citado se ven igual en todos. */
/**
 * La barra FIJA dentro del recuadro del editor (p: 2): pegada a su borde
 * superior y, al bajar por el texto, quieta arriba (Edison 2026-10-01: «cuando
 * haga scroll debe quedar así», como sin desplazar). Al desplazar, el borde
 * superior del recuadro se va con el texto; por eso la barra dibuja el suyo
 * POR DENTRO (sombra interior de 1 px del mismo color) y en reposo se monta
 * 1 px sobre el del recuadro, así que se ve una sola línea; quieta arriba, esa
 * línea sigue a la vista. Debajo, una sombra suave para que el texto pase limpio.
 * `--alto-fijo`: lo que ya está fijo encima (el conmutador del celular).
 */
export const barraFija = (activo: boolean, conLinea = true): SxProps<Theme> => (t) => ({
  position: 'sticky',
  top: 'var(--alto-fijo, 0px)',
  zIndex: 4,
  bgcolor: activo ? 'background.paper' : PALETA.superficieTenue,
  mx: -2,
  mt: '-17px', // el relleno del recuadro (16 px) y su borde (1 px)
  px: 2,
  mb: 1.5,
  pt: '11px',
  boxShadow: `inset 0 1px 0 0 ${activo ? t.palette.primary.main : t.palette.divider}, ${PALETA.sombra}`,
  ...(conLinea ? { pb: 1, borderBottom: '1px solid', borderColor: 'divider' } : {}),
})

/** La barra en un recuadro de alto fijo (escritorio): quieta arriba, y el
 *  texto se desplaza debajo, dentro de su propia caja. */
export const barraPanel: SxProps<Theme> = { flexShrink: 0, px: 2, pt: 1.25, pb: 1, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }

/** Estilos de las herramientas tipo Word (2026-10-05): lo que la búsqueda
 *  resalta y el título y la fuente del cuadro. Los usan todos los editores. */
export const estiloHerramientas = {
  // Buscar y reemplazar: todas las coincidencias y la actual.
  '& .ProseMirror .busqueda-coincidencia': { bgcolor: PALETA.resaltado, borderRadius: '2px' },
  '& .ProseMirror .busqueda-actual': { bgcolor: `${PALETA.aviso}66`, borderRadius: '2px', outline: `1px solid ${PALETA.aviso}` },
  // La tabla como hoja de cálculo (título y fuente, totales, fondos, filtro, manijas): la misma en todos los editores.
  ...estiloTabla,
} as const

// La MARCA de cada elemento se dibuja como en el PDF (2026-11-28, MarcaLista.ts): el delimitador que
// se escribió («1.», «1)», «(1)», «1.-», «1°», «PRIMERO:») y, en la numeración compuesta, el prefijo
// del padre («1.1.»). Va en `::before` y no en `::marker` por dos razones: `::marker` casi no admite
// estilo —no se puede fijar el ancho ni la alineación— y Edison pidió justo eso, que «I.» y «II.»
// arranquen en el mismo punto (hasta ahora el navegador y LaTeX las alineaban a la derecha, y la «I»
// quedaba más adentro que la «II»). `counter(list-item, …)` respeta el `start` de la lista.
const ESTILO_CONTADOR: Record<string, string> = {
  '': 'decimal', a: 'lower-alpha', A: 'upper-alpha', i: 'lower-roman', I: 'upper-roman',
  ordinal: 'qillqa-ordinal', ordinala: 'qillqa-ordinala',
}
const simbolos = (palabras: string[]) => palabras.map((p) => `"${p}"`).join(' ')
const marcasDeLista = {
  // Los ordinales escritos se numeran con palabras, como en el PDF.
  '@counter-style qillqa-ordinal': { system: 'fixed', symbols: simbolos(ORDINALES), suffix: '""', fallback: 'decimal' },
  '@counter-style qillqa-ordinala': { system: 'fixed', symbols: simbolos(ORDINALES_A), suffix: '""', fallback: 'decimal' },
  // Sangría francesa: la marca ocupa un ancho fijo a la izquierda y el texto cae alineado debajo.
  // Va en posición absoluta porque dentro del elemento TipTap pone un párrafo, y un `::before` en
  // línea antes de un bloque se iría a un renglón propio.
  // `--ql-prefijo` se declara vacío en cada lista para CORTAR la herencia: una sublista sin prefijo
  // propio heredaba el del padre y mostraba «1.a)» donde el PDF pone «a)».
  // `--ql-prefijo` y `--ql-ancho` se declaran en CADA lista para CORTAR la herencia: una sublista
  // sin prefijo propio heredaba el del padre y mostraba «1.a)» donde el PDF pone «a)».
  '& .ProseMirror ol': { listStyle: 'none', '--ql-prefijo': '""', '--ql-ancho': '1.9em' },
  '& .ProseMirror ol > li': { position: 'relative', pl: 'var(--ql-ancho)' },
  '& .ProseMirror ol > li::before': {
    position: 'absolute', left: 0, top: 0, width: 'var(--ql-ancho)', textAlign: 'left',
    // La marca no es texto: un clic sobre ella tiene que llegar al párrafo de debajo, o el elemento
    // «no deja escribir» (Edison, 2026-11-28); y al arrastrar no debe entrar en la selección.
    pointerEvents: 'none', userSelect: 'none',
    content: 'var(--ql-abre, "") var(--ql-prefijo, "") counter(list-item, decimal) var(--ql-cierra, ".\\00a0")',
  },
  ...Object.fromEntries(Object.entries(ESTILO_CONTADOR).filter(([t]) => t).map(([tipo, estilo]) => [
    // Por `data-tipo` y no por `type`: en HTML los selectores comparan `type` sin distinguir
    // mayúsculas, así que `[type="i"]` casaba también con «I» y una lista romana en minúscula
    // salía en mayúsculas (MarcaLista repite ahí el tipo justo para esto).
    `& .ProseMirror ol[data-tipo="${tipo}"] > li::before`,
    { content: `var(--ql-abre, "") var(--ql-prefijo, "") counter(list-item, ${estilo}) var(--ql-cierra, ".\\00a0")` },
  ])),
  // Numeración COMPUESTA anidada («1.1.», «2.3.»): la etiqueta se arma con la del padre, y el
  // navegador la recalcula sola al reordenar, insertar o borrar, igual que `label*` en LaTeX. Antes
  // el prefijo era texto congelado en el atributo y bastaba mover un elemento para que el editor
  // dijera «1.1.» donde el PDF ya decía «2.1.» (Edison, 2026-11-28: «mira qué fácil se desordenó»).
  '& .ProseMirror li ol[data-con-padre] > li::before': {
    content: 'var(--ql-abre, "") counters(list-item, ".", decimal) var(--ql-cierra, ".\\00a0")',
  },
  // Dos tramos («1.1.») no caben donde cabe uno.
  '& .ProseMirror ol[data-con-padre], & .ProseMirror ol[data-prefijo]': { '--ql-ancho': '2.9em' },
  // Una palabra necesita más sitio que un número.
  '& .ProseMirror ol[data-tipo="ordinal"], & .ProseMirror ol[data-tipo="ordinala"]': { '--ql-ancho': '7.4em' },
  // La VIÑETA elegida en la barra (sin elegir, manda la del nivel: cuadrada arriba, hueca debajo,
  // que es la identidad de los documentos del despacho).
  '& .ProseMirror ul[data-vineta]': { listStyle: 'none' },
  '& .ProseMirror ul[data-vineta] > li': { position: 'relative', pl: '1.4em' },
  '& .ProseMirror ul[data-vineta] > li::before': {
    position: 'absolute', left: 0, top: 0, width: '1.4em', textAlign: 'left',
    pointerEvents: 'none', userSelect: 'none', content: 'var(--ql-vineta, "\\2022")',
  },
} as const

export const estiloContenido = {
  '& .ProseMirror ul, & .ProseMirror ol': { pl: 3, my: 0.5 },
  '& .ProseMirror li > p': { my: 0.25 },
  ...marcasDeLista,
  // Una lista dentro de otra arranca donde empieza el texto del elemento que la contiene (como en el
  // PDF, labelindent=0pt): antes se iba demasiado a la derecha y los dos niveles no se distinguían.
  '& .ProseMirror li > ul, & .ProseMirror li > ol': { pl: 2.5, my: 0.25 },
  // Las notas se ven numeradas como en el PDF, no con «†». El contador se crea en el CONTENEDOR del editor y no en
  // `.ProseMirror` (2026-12-03): quien usa estos estilos añade casi siempre su propio `'& .ProseMirror'` con el alto
  // y la letra, y esa segunda clave reemplazaba la primera entera —en JavaScript, no se fusionan—, así que el
  // contador desaparecía y todas las notas salían «1» (Edison, en los antecedentes del PL-2026-010).
  // Para que la numeración siga la del PDF entre partes, el contenedor puede fijar su arranque con
  // `counterReset: 'nota <n>'`, que gana por ser más específico.
  counterReset: 'nota',
  '& .ProseMirror sup.nota-al-pie': { color: 'primary.main', fontWeight: 700, cursor: 'pointer', px: '2px', userSelect: 'none',
    counterIncrement: 'nota', fontSize: 0, '&::after': { content: 'counter(nota)', fontSize: '0.75rem' } },
  // Citas enlazadas (extensiones/Referencia.ts): texto normal con un subrayado tenue.
  '& .ProseMirror span.referencia': { borderBottom: '1px dotted', borderColor: 'primary.main', bgcolor: 'action.hover', borderRadius: '2px', px: '1px' },
  // De una sola palabra («OF-0284»), entera en su renglón: el guion no la parte (2026-12-13).
  '& .ProseMirror span.referencia-corta': { whiteSpace: 'nowrap' },
  // La cita de un documento que ya se envió: en el verde de «enviado» y con su visto (2026-12-13). El visto es del
  // estilo, no del texto: copiar o contar palabras ven solo el número.
  '& .ProseMirror span.referencia-enviada': { color: PALETA.enviado, borderColor: PALETA.enviado,
    '&::after': { content: '"✓"', fontWeight: 700, marginLeft: '0.2em' } },
  '& .ProseMirror hr.salto-pagina': {
    border: 0, borderTop: '1px dashed', borderColor: 'text.disabled', my: 2, position: 'relative', overflow: 'visible',
    '&::after': { content: '"salto de página"', position: 'absolute', top: -9, left: '50%', transform: 'translateX(-50%)', px: 1, fontSize: 11, color: 'text.disabled', bgcolor: 'background.paper' },
  },
  '& .ProseMirror hr.salto-pagina.ProseMirror-selectednode': { borderColor: 'primary.main' },
  '& .ProseMirror table': { borderCollapse: 'collapse', width: '100%', my: 1 },
  '& .ProseMirror td, & .ProseMirror th': { border: '1px solid #ddd', p: '3px 6px', verticalAlign: 'top' },
  '& .ProseMirror td p, & .ProseMirror th p': { my: 0.25 },
  // Celdas en bandera (como en el PDF): justificar en columnas estrechas abre huecos.
  '& .ProseMirror td:not([style*="text-align"]) p, & .ProseMirror th:not([style*="text-align"]) p': { textAlign: 'left' },
  '& .ProseMirror .selectedCell': { bgcolor: 'action.selected' },
  ...estiloHerramientas,
} as const

export function Boton({ icono, activo = false, etiqueta, accion, deshabilitado = false, tactil = false }: {
  icono: ReactNode; activo?: boolean; etiqueta: string; accion: () => void; deshabilitado?: boolean
  /** 44 px con el dedo (en una pantalla táctil); sin él, 36 px, como siempre en Gestión documental. */
  tactil?: boolean
}) {
  return (
    <Tooltip title={etiqueta} disableInteractive>
      <span>
        {/* `preventDefault` al apoyar el dedo (2026-11-13): el editor conserva el foco y la selección, así en el celular
            el teclado no baja ni la selección salta al dar formato. En táctil el botón mide 40 px. */}
        {/* Activo = con fondo, no solo con color (2026-11-28, Edison: «que se marque qué formato está
            aplicado para así ubicarme»): el tinte sobre el icono se perdía en la barra llena. */}
        <IconButton size="small" color={activo ? 'primary' : 'default'} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={accion} aria-label={etiqueta} aria-pressed={activo} disabled={deshabilitado} sx={[tactil ? { p: 0.5, '@media (pointer: coarse)': { p: 1.5 } } : { p: 0.5, '@media (pointer: coarse)': { p: 1 } }, activo ? { bgcolor: 'action.selected', '&:hover': { bgcolor: 'action.selected' } } : {}]}>
          {icono}
        </IconButton>
      </span>
    </Tooltip>
  )
}

/** Lista numerada (1.), alfabética (a)) o romana (i)): pasa de una a otra sin
 *  deshacer la lista; pulsar la activa la quita. */
export function lista(editor: Editor, tipo: string | null) {
  const activa = editor.isActive('orderedList')
  const actual = (editor.getAttributes('orderedList').type as string | null) ?? null
  if (activa && actual === tipo) {
    editor.chain().focus().toggleOrderedList().run()
  } else if (activa) {
    editor.chain().focus().updateAttributes('orderedList', { type: tipo }).run()
  } else {
    editor.chain().focus().toggleOrderedList().updateAttributes('orderedList', { type: tipo }).run()
  }
}

/**
 * Aplica una VARIEDAD de lista del menú de la barra (Edison, 2026-11-28: «aquí debe mostrarse toda
 * variedad de lista, tipo Word»). Pasa de una a otra sin deshacer la lista, y volver a elegir la que
 * ya está puesta la quita, como el botón de siempre.
 */
export function aplicarVariedad(editor: Editor, v: Variedad) {
  const c = () => editor.chain().focus()
  if (v.clase === 'niveles') {
    ;(c() as unknown as { marcarListaDeNiveles: (x: boolean) => { run: () => boolean } }).marcarListaDeNiveles(Boolean(v.compuesta)).run()
    return
  }
  if (v.clase === 'vineta') {
    const vineta = v.vineta ?? null
    if (!editor.isActive('bulletList')) { c().toggleBulletList().updateAttributes('bulletList', { vineta }).run(); return }
    if (((editor.getAttributes('bulletList').vineta as string | null) ?? null) === vineta) { c().toggleBulletList().run(); return }
    c().updateAttributes('bulletList', { vineta }).run()
    return
  }
  const tipo = v.tipo ?? null
  const delim = v.delim ?? null
  if (!editor.isActive('orderedList')) { c().toggleOrderedList().updateAttributes('orderedList', { type: tipo, delim }).run(); return }
  const at = editor.getAttributes('orderedList')
  if (((at.type as string | null) ?? null) === tipo && ((at.delim as string | null) ?? null) === delim) { c().toggleOrderedList().run(); return }
  c().updateAttributes('orderedList', { type: tipo, delim }).run()
}

/** ¿Es esta la variedad puesta donde está el cursor? */
function variedadPuesta(editor: Editor, v: Variedad): boolean {
  if (v.clase === 'niveles') {
    if (!editor.isActive('orderedList')) return false
    // Lo que manda es si la lista del cursor se numera con la del padre; en la de más afuera, si
    // alguna de sus sublistas lo hace.
    return Boolean(editor.getAttributes('orderedList').conPadre) === Boolean(v.compuesta)
  }
  if (v.clase === 'vineta') {
    return editor.isActive('bulletList') && ((editor.getAttributes('bulletList').vineta as string | null) ?? null) === (v.vineta ?? null)
  }
  if (!editor.isActive('orderedList')) return false
  const at = editor.getAttributes('orderedList')
  return ((at.type as string | null) ?? null) === (v.tipo ?? null) && ((at.delim as string | null) ?? null) === (v.delim ?? null)
}

/** El menú de variedades: la marca tal como saldrá, y su nombre. */
function VariedadesLista({ editor, tactil }: { editor: Editor; tactil: boolean }) {
  const [ancla, setAncla] = useState<HTMLElement | null>(null)
  const numeradas = VARIEDADES.filter((v) => v.clase === 'numerada')
  const vinetas = VARIEDADES.filter((v) => v.clase === 'vineta')
  const niveles = VARIEDADES.filter((v) => v.clase === 'niveles')
  const fila = (v: Variedad) => (
    <MenuItem key={`${v.clase}-${v.muestra}`} dense onClick={() => { setAncla(null); aplicarVariedad(editor, v) }}
      sx={tactil ? { '@media (pointer: coarse)': { minHeight: 44 } } : undefined}>
      <ListItemIcon sx={{ minWidth: 72 }}>
        <Box component="span" sx={{ fontFamily: 'ui-monospace, monospace', fontSize: 13, color: 'text.primary' }}>{v.muestra}</Box>
      </ListItemIcon>
      <ListItemText>{v.nombre}</ListItemText>
      {variedadPuesta(editor, v) && <CheckIcon fontSize="small" sx={{ ml: 2, color: 'primary.main' }} />}
    </MenuItem>
  )
  return (
    <>
      <Tooltip title="Variedades de lista: números, letras, romanos, ordinales escritos y viñetas" disableInteractive>
        <IconButton size="small" aria-label="Variedades de lista" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => setAncla(e.currentTarget)} sx={{ p: 0, ml: -0.75, width: 18 }}>
          <ArrowDropDownIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={ancla} open={ancla !== null} onClose={() => setAncla(null)} slotProps={{ paper: { sx: { minWidth: 260 } } }}>
        {numeradas.map(fila)}
        <Divider />
        {vinetas.map(fila)}
        <Divider />
        <ListSubheader sx={{ lineHeight: '28px', fontSize: 12 }}>Varios niveles</ListSubheader>
        {niveles.map(fila)}
      </Menu>
    </>
  )
}

export async function ponerEnlace(editor: Editor) {
  const actual = (editor.getAttributes('link').href as string) ?? ''
  const { from, to } = editor.state.selection
  const url = await pedirTexto('Dirección del enlace (https://…). Vacío para quitarlo:', { inicial: actual, etiqueta: 'Dirección', titulo: 'Enlace' })
  if (url === null) return
  if (url.trim() === '') editor.chain().focus().setTextSelection({ from, to }).extendMarkRange('link').unsetLink().run()
  else editor.chain().focus().setTextSelection({ from, to }).extendMarkRange('link').setLink({ href: url.trim() }).run()
}

/** Nota al pie seleccionada (para editarla) o null. */
function notaSeleccionada(editor: Editor): string | null {
  const { selection } = editor.state
  const nodo = selection instanceof NodeSelection ? selection.node : null
  return nodo?.type.name === 'footnote' ? ((nodo.attrs.texto as string) ?? '') : null
}

/** Nota al pie: si hay una seleccionada, edita su texto; si no, inserta una
 *  nueva en el cursor. El texto va en el atributo (\footnote{...}).
 *  (La barra usa su diálogo; esta versión con prompt queda para quien la importe.) */
export async function insertarNota(editor: Editor) {
  const { selection } = editor.state
  const nodo = selection instanceof NodeSelection ? selection.node : null
  const esNota = nodo?.type.name === 'footnote'
  const actual = esNota ? (nodo?.attrs.texto as string) : ''
  const { from, to } = selection
  const texto = await pedirTexto('Texto de la nota al pie:', { inicial: actual ?? '', multilinea: true, titulo: 'Nota al pie' })
  if (texto === null) return
  if (esNota) editor.chain().focus().setNodeSelection(from).updateAttributes('footnote', { texto }).run()
  else if (texto.trim()) editor.chain().focus().setTextSelection({ from, to }).insertContent({ type: 'footnote', attrs: { texto } }).run()
}

/** ¿Se le puede preguntar algo al editor? Tiptap 3 (2026-10-19) vacía el esquema y los comandos al
 *  destruirlo, y al recrearlo (llega el proveedor de «En vivo») useEditorState corre una vez más
 *  con el viejo: `isActive`, `can()` o `getText()` reventarían la página entera. */
export const editorVivo = (ed: Editor | null): ed is Editor => ed !== null && (ed as { schema: unknown }).schema != null

/** Lo que la barra pinta según el cursor, en primitivos: useEditorState la
 *  repinta solo si algo de esto cambia, no en cada tecla (2026-10-06). */
function estadoBarra(ed: Editor | null, nivelTitulo: 2 | 3) {
  if (!editorVivo(ed)) return null
  const parrafo = ed.getAttributes('paragraph')
  return {
    deshacer: ed.can().undo(),
    rehacer: ed.can().redo(),
    negrita: ed.isActive('bold'),
    cursiva: ed.isActive('italic'),
    subrayado: ed.isActive('underline'),
    tachado: ed.isActive('strike'),
    vinetas: ed.isActive('bulletList'),
    numerada: ed.isActive('orderedList') && !ed.getAttributes('orderedList').type,
    alfabetica: ed.isActive('orderedList', { type: 'a' }),
    sangria: (Number(parrafo.sangria) || 0) > 0,
    enlace: ed.isActive('link'),
    nota: ed.isActive('footnote'),
    sugerir: Boolean((ed.storage as { controlCambios?: { sugerir?: boolean } }).controlCambios?.sugerir),
    resaltado: ed.isActive('resaltado'),
    cambios: contarCambios(ed.getJSON() as Parameters<typeof contarCambios>[0]),
    tabla: ed.isActive('table'),
    superindice: ed.isActive('superscript'),
    subindice: ed.isActive('subscript'),
    titulo: ed.isActive('heading', { level: nivelTitulo }),
    alineacion: (parrafo.textAlign as string) || 'justify',
    tipoSangria: (parrafo.sangriaTipo as string) || 'completa',
    editable: ed.isEditable,
    // Lo que se dice en palabras bajo la barra (2026-11-28): la marca de la lista, el color, el
    // destino del enlace y si lo que hay debajo del cursor es una sugerencia sin resolver.
    marcaLista: ed.isActive('orderedList') ? ejemploMarca(ed.getAttributes('orderedList')) : '',
    color: (ed.getAttributes('colorTexto').color as string) || '',
    destinoEnlace: (ed.getAttributes('link').href as string) || '',
    sugerencia: ed.isActive('insercion') ? 'insercion' : ed.isActive('supresion') ? 'supresion' : '',
    comentario: ed.isActive('comentario'),
    nivelSangria: Number(parrafo.sangria) || 0,
    codigo: ed.isActive('code'),
  }
}

export type EstadoBarra = NonNullable<ReturnType<typeof estadoBarra>>

/** El formato que hay DEBAJO DEL CURSOR, en palabras, para la línea bajo la barra. */
export function formatoEnElCursor(est: EstadoBarra, nombreTitulo = 'título'): string[] {
  const partes: string[] = []
  if (est.negrita) partes.push('negrita')
  if (est.cursiva) partes.push('cursiva')
  if (est.subrayado) partes.push('subrayado')
  if (est.tachado) partes.push('tachado')
  if (est.superindice) partes.push('superíndice')
  if (est.subindice) partes.push('subíndice')
  if (est.codigo) partes.push('código')
  if (est.color) partes.push(`color ${(COLORES_TEXTO.find((c) => c.hex === est.color)?.nombre ?? `#${est.color}`).toLowerCase()}`)
  if (est.resaltado) partes.push('resaltado')
  if (est.destinoEnlace) partes.push(`enlace a ${est.destinoEnlace.replace(/^\w+:\/\//, '').slice(0, 32)}`)
  if (est.nota) partes.push('nota al pie')
  if (est.titulo) partes.push(nombreTitulo.toLowerCase())
  if (est.vinetas) partes.push('lista con viñetas')
  else if (est.marcaLista) partes.push(`lista ${est.marcaLista}`)
  if (est.tabla) partes.push('tabla')
  if (est.nivelSangria > 0) partes.push(`sangría ${est.nivelSangria}`)
  if (est.tipoSangria !== 'completa') partes.push((TIPOS_SANGRIA.find(([t]) => t === est.tipoSangria)?.[1] ?? est.tipoSangria).toLowerCase())
  if (est.alineacion !== 'justify') partes.push(ALINEACION_EN_PALABRAS[est.alineacion] ?? est.alineacion)
  return partes
}

const ALINEACION_EN_PALABRAS: Record<string, string> = { left: 'a la izquierda', center: 'centrado', right: 'a la derecha' }

/** La línea tenue bajo la barra: hoy, solo lo que el texto no dice por sí mismo (una sugerencia sin aceptar). */
function ResumenFormato({ est, titulo, alVerCambios }: {
  est: EstadoBarra; titulo?: string; alVerCambios: () => void
}) {
  const partes = formatoEnElCursor(est, titulo ?? 'título')
  // Lo verde subrayado de un pegado con «Sugerir» encendido NO es formato: es una sugerencia sin
  // resolver, y por eso «Quitar formato» no se la llevaba. Se dice, y se abre su panel.
  if (est.sugerencia) {
    return (
      <Box sx={{ flexBasis: '100%', display: 'flex', alignItems: 'center', gap: 0.5, pl: 0.75, pt: 0.25, minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {est.sugerencia === 'insercion' ? 'Texto sugerido, aún sin aceptar' : 'Texto marcado para borrar, aún sin aceptar'}
          {partes.length ? ` · ${partes.join(' · ')}` : ''}
        </Typography>
        <Button size="small" onClick={alVerCambios} sx={{ minWidth: 0, px: 0.75, py: 0, fontSize: 12 }}>Ver cambios</Button>
      </Box>
    )
  }
  // El formato del tramo donde está el cursor YA se ve: los botones de la barra salen activos y el texto se ve como
  // es. Decirlo otra vez en un renglón con su «Quitar» era una línea fija bajo la barra, en todo momento, que
  // además duplicaba el botón de quitar formato y la opción del clic derecho (2026-12-03, Edison, escribiendo el
  // articulado del PL-2026-010: «no es necesario que aparezca esta opción; cuando sale así, distrae»). Lo que no se
  // ve solo —una sugerencia de cambio sin aceptar— sigue dicho, arriba.
  return null
}

/** Palabras del texto, recontadas con pausa (500 ms tras el último cambio):
 *  contar todo el documento en cada tecla trababa la escritura en el celular.
 *  Escucha 'transaction' y no 'update': la carga inicial (setContent sin
 *  evento) también cambia el texto. */
function usePalabras(editor: Editor | null): number {
  const [palabras, setPalabras] = useState(0)
  useEffect(() => {
    if (!editor) return
    const contar = () => setPalabras(editor.state.doc.textContent.split(/\s+/).filter(Boolean).length)
    contar()
    let t: ReturnType<typeof setTimeout> | undefined
    const alCambiar = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!transaction.docChanged) return
      clearTimeout(t)
      t = setTimeout(contar, 500)
    }
    editor.on('transaction', alCambiar)
    return () => { clearTimeout(t); editor.off('transaction', alCambiar) }
  }, [editor])
  return palabras
}

/** Dónde se guarda el interruptor del formato automático de las listas (por navegador, como los demás
 *  ajustes de la barra). Ausente = encendido. */
const AUTO_LISTAS = 'qillqa_listas_automaticas'

/**
 * LAS HERRAMIENTAS CON ESTADO que comparten esta barra y la del Formato Word (`word/BarraWord`,
 * 2026-10-19): el pincel de copiar formato, la nota al pie y su diálogo, buscar y reemplazar, el panel
 * de sugerencias de cambio, el orden del texto pegado de Word y el contador de palabras. Un solo lugar:
 * las dos barras pintan botones distintos sobre la misma lógica y los mismos diálogos (`dialogos`).
 */
/** `ordenarWord`: si se sugiere y se hace solo, al pegar, el orden del texto de Word (sus notas «[1]», sus listas a mano).
 *  Lo apaga quien oculta esa herramienta (2026-11-15: un escrito de escritura no tiene notas «[1]» que ordenar). */
export function useHerramientasEditor(
  editor: Editor | null, nivelTitulo: 2 | 3 = 3, ordenarWord = true, fuentesDeNota?: () => FuenteDeNota[],
) {
  // `fuentes`: las del expediente que se pueden poner en la nota sin teclearlas (2026-12-03). Se piden al ABRIR el
  // diálogo, no al montar la barra, porque el orden depende de dónde está el cursor: primero las que sustentan ese
  // artículo. `busca` es lo tecleado en el buscador de la lista.
  const [nota, setNota] = useState<{ texto: string; editando: boolean; fuentes: FuenteDeNota[]; busca: string } | null>(null)
  // En una referencia, porque quien monta la barra la pasa como función nueva en cada pintado y el oyente del clic
  // en el número de la nota no debe volver a engancharse por eso.
  const daFuentes = useRef(fuentesDeNota)
  daFuentes.current = fuentesDeNota
  const notaNueva = (texto: string, editando: boolean) => ({ texto, editando, fuentes: daFuentes.current?.() ?? [], busca: '' })
  const [buscando, setBuscando] = useState<{ reemplazar: boolean } | null>(null)
  const [cambiosAbierto, setCambiosAbierto] = useState(false)
  // Copiar formato (2026-10-19, como el pincel de Google Docs): un clic toma las marcas de la selección; la
  // siguiente selección las recibe y el pincel se suelta.
  const [pincel, setPincel] = useState<MarcaPM[] | null>(null)
  useEffect(() => {
    if (!editor || !pincel) return
    const aplicar = () => {
      const { from, to, empty } = editor.state.selection
      if (empty) return
      let tr = editor.state.tr
      editor.state.doc.nodesBetween(from, to, (n, pos) => {
        if (n.isText) for (const m of n.marks) if (!['insercion', 'supresion', 'cambioFormato'].includes(m.type.name)) tr = tr.removeMark(Math.max(pos, from), Math.min(pos + n.nodeSize, to), m.type)
        return true
      })
      for (const m of pincel) tr = tr.addMark(from, to, m)
      editor.view.dispatch(tr)
      setPincel(null)
    }
    editor.on('selectionUpdate', aplicar)
    return () => { editor.off('selectionUpdate', aplicar) }
  }, [editor, pincel])
  // Ordenar lo pegado de Word convierte las «[1]» en notas al pie: solo en un editor que las guarda (2026-11-15, el
  // editor común; Gestión documental siempre las tiene).
  const conNotas = () => ordenarWord && Boolean(editor && editorVivo(editor) && editor.schema.nodes.footnote)
  // Lo que hay por ordenar (lo aprendido del asesor, 2026-10-06), con nombre y número y no «parece pegado
  // de Word»: desde el 2026-12-02 las listas se formatean solas y esto es solo lo que queda.
  const [sugerirOrden, setSugerirOrden] = useState<Informe | null>(null)
  const [avisoOrden, setAvisoOrden] = useState<string | null>(null)
  // El formato automático de las listas: encendido salvo que se apague. Se guarda en este navegador, para
  // quien va a pegar algo que NO quiere que se toque (Edison, 2026-12-02: «con opción manual, pero ya
  // dentro de opciones»). Se ve y se apaga en el menú «⋯» de la barra.
  const [autoListas, setAutoListas] = useState(() => { try { return localStorage.getItem(AUTO_LISTAS) !== 'no' } catch { return true } })
  const alternarAutoListas = () => setAutoListas((v) => {
    try { localStorage.setItem(AUTO_LISTAS, v ? 'no' : 'si') } catch { /* sin almacenamiento */ }
    return !v
  })
  useEffect(() => {
    if (!editor) return
    let t: ReturnType<typeof setTimeout> | undefined
    const revisar = () => {
      clearTimeout(t)
      // Con pausa: un texto largo no se revisa a cada tecla.
      t = setTimeout(() => setSugerirOrden(editor.isEditable && conNotas() ? porOrdenar(editor.getJSON() as Nodo) : null), 1200)
    }
    revisar()
    editor.on('update', revisar)
    return () => { clearTimeout(t); editor.off('update', revisar) }
  }, [editor])
  // Ctrl+F / Ctrl+H dentro del texto abren el panel (BuscarReemplazar.ts).
  useEffect(() => {
    const dom = editor?.view.dom
    if (!dom) return
    const abrir = (e: Event) => setBuscando({ reemplazar: Boolean((e as CustomEvent).detail?.reemplazar) })
    dom.addEventListener('qillqa-buscar', abrir)
    return () => dom.removeEventListener('qillqa-buscar', abrir)
  }, [editor])
  // Un clic en el número de una nota al pie abre su editor (NotaAlPie.ts, 2026-10-18).
  useEffect(() => {
    const dom = editor?.view.dom
    if (!dom) return
    const abrir = (e: Event) => setNota(notaNueva(String((e as CustomEvent).detail?.texto ?? ''), true))
    dom.addEventListener(EVENTO_ABRIR_NOTA, abrir)
    return () => dom.removeEventListener(EVENTO_ABRIR_NOTA, abrir)
  }, [editor])
  // Al PEGAR, se ordena solo (Edison 2026-10-06: «debe ser automático al momento de pegar»). El
  // pegado de Word ya se ordena en su porción (PegadoNotas), pero las notas «[1]» y su lista al final,
  // o lo pegado desde el celular sin formato, solo se reconocen mirando el documento entero: tras el
  // pegado se revisa el todo y, si parece Word sin ordenar, se ordena con aviso (Ctrl+Z lo deshace).
  // El botón «Ordenar texto pegado de Word» sigue en «Más» para hacerlo a mano.
  const ordenarAuto = useRef<() => void>(() => {})
  useEffect(() => {
    const dom = editor?.view.dom
    if (!editor || !dom) return
    let t: ReturnType<typeof setTimeout> | undefined
    const alPegar = () => {
      clearTimeout(t)
      t = setTimeout(() => {
        if (editor.isEditable && conNotas() && porOrdenar(editor.getJSON() as Nodo)) ordenarAuto.current()
      }, 120)
    }
    dom.addEventListener('paste', alPegar)
    return () => { clearTimeout(t); dom.removeEventListener('paste', alPegar) }
  }, [editor])
  // AL ESCRIBIR, las listas toman su formato SOLAS (Edison, 2026-12-02: «esto debería ser automático…, y
  // con opción manual, pero ya dentro de opciones, no como notificación, porque ocupa espacio y distrae»).
  //
  // CUÁNDO. Al cerrar la línea (Enter) y al salir del texto; nunca mientras se teclea. Dos razones. La
  // primera es del reconocedor: una marca sola es prosa hasta que otra la continúa («1.» no es lista hasta
  // que llega el «2.»), así que antes de cerrar la línea no hay nada que decidir. La segunda es de quien
  // escribe: reformatear a media palabra mueve el texto bajo el cursor.
  //
  // QUÉ. Solo lo que está ANTES del bloque donde está el cursor (al salir, todo): la línea en curso no se
  // toca. Y dentro de eso, solo el TRAMO que de veras cambió —los bloques que el reconocedor no tocó son
  // los mismos objetos, así que se comparan por identidad—, porque en edición simultánea reescribir el
  // texto entero movería el cursor de los demás y llenaría el historial.
  //
  // CÓMO. Una sola transacción de ProseMirror: ella mapea el cursor (el de aquí y el de los demás) y
  // Ctrl+Z la deshace de una vez, sin pasos sueltos.
  const conListas = () => Boolean(ordenarWord && editor && editorVivo(editor) && (editor.schema.nodes.bulletList || editor.schema.nodes.orderedList))
  const formatear = (todo: boolean): number => {
    if (!editor || !editor.isEditable || !conListas()) return 0
    const { state } = editor
    const sel = state.selection.$from
    // Hasta dónde se mira: el comienzo del bloque de raíz donde está el cursor (o todo el texto, al salir).
    const indice = todo ? state.doc.childCount : (sel.depth ? sel.index(0) : 0)
    if (!indice) return 0
    const antes: Nodo[] = []
    for (let k = 0; k < indice; k += 1) antes.push(state.doc.child(k).toJSON() as Nodo)
    // Qué cambia y dónde, en índices de bloque (ordenarWord.ts); aquí solo se pasan a posiciones del texto.
    const tramo = tramoDeListas(antes)
    if (tramo.hasta <= tramo.desde) return 0
    let desde = 0
    for (let k = 0; k < tramo.desde; k += 1) desde += state.doc.child(k).nodeSize
    let hasta = desde
    for (let k = tramo.desde; k < tramo.hasta; k += 1) hasta += state.doc.child(k).nodeSize
    try {
      editor.view.dispatch(state.tr.replaceWith(desde, hasta, Fragment.fromJSON(state.schema, tramo.bloques)))
    } catch {
      // El esquema de este editor no expresa lo que se armó: se queda como estaba y lo dirá la línea tenue.
      return 0
    }
    return tramo.informe.listas
  }
  /** El mismo formato, pedido a mano desde el menú: dice qué hizo, como «Quitar formato». */
  const formatearListasAMano = () => {
    const n = formatear(true)
    setAvisoOrden(n ? `${n} lista${n === 1 ? '' : 's'} con su formato. Ctrl+Z lo deshace.` : 'Las listas ya tienen su formato.')
    return n
  }
  const formatearAuto = useRef<(todo: boolean) => number>(() => 0)
  formatearAuto.current = formatear
  useEffect(() => {
    const dom = editor?.view.dom
    if (!editor || !dom || !autoListas) return
    let t: ReturnType<typeof setTimeout> | undefined
    // Tras el Enter, no durante: el párrafo todavía no está partido cuando llega la tecla.
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.isComposing) return
      clearTimeout(t)
      t = setTimeout(() => formatearAuto.current(false), 0)
    }
    const alSalir = () => { clearTimeout(t); t = setTimeout(() => formatearAuto.current(true), 0) }
    dom.addEventListener('keydown', alTeclear)
    dom.addEventListener('blur', alSalir)
    return () => { clearTimeout(t); dom.removeEventListener('keydown', alTeclear); dom.removeEventListener('blur', alSalir) }
  }, [editor, autoListas])
  const palabras = usePalabras(editor)
  const est = useEditorState({ editor, selector: ({ editor: e }) => estadoBarra(e, nivelTitulo) })
  const abrirNota = () => {
    if (!editor) return
    const actual = notaSeleccionada(editor)
    setNota(notaNueva(actual ?? '', actual !== null))
  }
  const guardarNota = () => {
    if (!nota || !editor) return
    const texto = nota.texto.replace(/\s+/g, ' ').trim()
    if (nota.editando) editor.chain().focus().updateAttributes('footnote', { texto }).run()
    else if (texto) editor.chain().focus().insertContent({ type: 'footnote', attrs: { texto } }).run()
    setNota(null)
  }
  const ordenar = (automatico = false) => {
    if (!editor) return
    const { doc, informe } = ordenarTextoWord(editor.getJSON() as Nodo)
    // setContent queda en el historial: Ctrl+Z lo deshace entero.
    if (huboCambios(informe)) editor.chain().focus().setContent(doc, { emitUpdate: true }).run()
    else if (automatico) return
    setAvisoOrden(automatico ? `Texto pegado ordenado solo. ${describirInforme(informe).replace(/^Ordenado: /, 'Se arregló: ')} Ctrl+Z lo deshace.` : describirInforme(informe))
    setSugerirOrden(null)
  }
  ordenarAuto.current = () => ordenar(true)
  const alternarPincel = () => {
    if (!editor) return
    setPincel(pincel ? null : editor.state.selection.$from.marks().filter((m) => !['insercion', 'supresion'].includes(m.type.name)))
  }
  const alternarBuscar = () => setBuscando(buscando ? null : { reemplazar: true })
  // Quitar formato DICE qué quitó: antes se pulsaba y, si no había nada seleccionado, no pasaba nada
  // visible y parecía que el enlace pegado «no se dejaba quitar» (Edison 2026-11-28).
  const quitarFormato_ = () => {
    if (!editor) return
    const quitado = quitarFormato(editor)
    setAvisoOrden(quitado ? `Formato quitado: ${quitado}.` : 'No había formato que quitar aquí.')
  }
  // Lo que QUEDA por ordenar y el sistema no hace solo (las notas «[1]» sueltas al final, los párrafos en
  // blanco de relleno; y las listas, si se apagó el automático). Ya no es una franja encima del texto
  // (Edison, 2026-12-02: «no como notificación, porque ocupa espacio y distrae»): la barra lo dice en la
  // misma línea tenue donde dice las palabras, y de ahí se puede ordenar.
  const pendiente = sugerirOrden ? { informe: sugerirOrden, resumen: resumenPendiente(sugerirOrden), frase: describirPendiente(sugerirOrden) } : null
  const dialogos = editor ? (
    <>
      <Snackbar open={avisoOrden !== null} autoHideDuration={9000} onClose={() => setAvisoOrden(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" onClose={() => setAvisoOrden(null)} sx={{ maxWidth: 560 }}>{avisoOrden}</Alert>
      </Snackbar>
      {buscando && <PanelBuscar editor={editor} reemplazarVisible={buscando.reemplazar} alCerrar={() => { editor.commands.limpiarBusqueda(); setBuscando(null); editor.commands.focus() }} />}
      <Dialog open={cambiosAbierto} onClose={() => setCambiosAbierto(false)} fullWidth maxWidth="sm" scroll="paper">
        <DialogTitle>Sugerencias de cambio</DialogTitle>
        <DialogContent dividers><PanelCambios editor={editor} /></DialogContent>
      </Dialog>
      <Dialog open={nota !== null} onClose={() => setNota(null)} fullWidth maxWidth="sm" scroll="paper">
        <DialogTitle>{nota?.editando ? 'Editar nota al pie' : 'Nueva nota al pie'}</DialogTitle>
        <DialogContent dividers={Boolean(nota?.fuentes.length)}>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            sx={{ mt: 1 }}
            label="Texto de la nota"
            placeholder="Ley N° 29664, artículo 14. Disponible en: https://…"
            value={nota?.texto ?? ''}
            onChange={(e) => setNota((n) => (n ? { ...n, texto: e.target.value } : n))}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) guardarNota() }}
            helperText="Va al pie de la página con su número. Las direcciones web se parten solas. Ctrl+Enter para guardar."
          />
          {/* Las fuentes del expediente, ya en APA 7: un toque y la referencia entra en la nota, sin teclearla
              (2026-12-03). Vienen ordenadas por el anfitrión: primero las que sustentan este artículo. Lista
              ordenada y líneas tenues, no pastillas. */}
          {!!nota?.fuentes.length && (
            <Box sx={{ mt: 2.5 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
                O tome la referencia de una fuente del expediente:
              </Typography>
              {nota.fuentes.length > 6 && (
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Buscar entre las fuentes…"
                  value={nota.busca}
                  onChange={(e) => setNota((n) => (n ? { ...n, busca: e.target.value } : n))}
                  sx={{ mb: 1 }}
                />
              )}
              <Box sx={{ maxHeight: 240, overflowY: 'auto' }}>
                {fuentesQueCoinciden(nota.fuentes, nota.busca).map((f) => (
                  <Box
                    key={f.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setNota((n) => (n ? { ...n, texto: conLaReferencia(n.texto, f.referencia) } : n))}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setNota((n) => (n ? { ...n, texto: conLaReferencia(n.texto, f.referencia) } : n)) } }}
                    sx={{
                      px: 1, py: 0.75, borderRadius: 1, cursor: 'pointer', minHeight: 44,
                      '&:hover, &:focus-visible': { bgcolor: 'action.hover' },
                    }}
                  >
                    <Typography variant="body2">{f.referencia}</Typography>
                    {f.porque && (
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>{f.porque}</Typography>
                    )}
                  </Box>
                ))}
                {!fuentesQueCoinciden(nota.fuentes, nota.busca).length && (
                  <Typography variant="body2" sx={{ color: 'text.secondary', px: 1, py: 1 }}>
                    Ninguna fuente del expediente dice eso.
                  </Typography>
                )}
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          {nota?.editando && (
            <Button color="error" onClick={() => { editor.chain().focus().deleteSelection().run(); setNota(null) }} sx={{ mr: 'auto' }}>Quitar la nota</Button>
          )}
          <Button onClick={() => setNota(null)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarNota} disabled={!nota?.editando && !nota?.texto.trim()}>
            {nota?.editando ? 'Guardar' : 'Insertar'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  ) : null
  return { est, palabras, pincel: pincel !== null, alternarPincel, abrirNota, buscando: buscando !== null, alternarBuscar, abrirCambios: () => setCambiosAbierto(true), ordenar, formatearListas: formatearListasAMano, autoListas, alternarAutoListas, quitarFormato: quitarFormato_, pendiente, dialogos }
}

export type HerramientasEditor = ReturnType<typeof useHerramientasEditor>

/** Las ayudas que cambian según el módulo: la larga va en la etiqueta del botón; la corta, en el menú «Más». */
export interface AyudasBarra { tachado: string; resaltado: string; resaltadoCorta: string }

/** Las de Gestión documental y Proyectos de ley: el tachado es lo que el cuadro comparativo suprime y el resaltado no
 *  se imprime. */
export const AYUDAS_DOCUMENTOS: AyudasBarra = {
  tachado: 'Tachado (Ctrl+Shift+S): lo que se suprime en el cuadro comparativo',
  resaltado: 'Resaltar (Ctrl+Shift+H): ayuda de revisión; no sale al PDF',
  resaltadoCorta: 'Resaltar (no sale al PDF)',
}

/** Las de un texto cualquiera (notas, escritos): sin el sentido del cuadro comparativo. */
export const AYUDAS_GENERALES: AyudasBarra = {
  tachado: 'Tachado (Ctrl+Shift+S)',
  resaltado: 'Resaltar (Ctrl+Shift+H): una marca para revisar',
  resaltadoCorta: 'Resaltar',
}

export default function BarraFormato({
  editor, titulo, nivelTitulo = 3, extras, conEnlace = true, sx, antes, segunEsquema = false, ocultar, compacta = false, tactil = false,
  ayudas, fuentesDeNota,
}: {
  editor: Editor | null
  /** Rótulo del botón de título del menú «⋯» (p. ej. «Sección», «Título de
   *  artículo o apartado»); sin él, no se ofrece. */
  titulo?: string
  /** Nivel del título (los documentos con secciones usan 2). */
  nivelTitulo?: 2 | 3
  /** Acciones propias del tipo (Texto citado, Armar cuadro…), a la derecha. */
  extras?: ReactNode
  conEnlace?: boolean
  sx?: SxProps<Theme>
  /** Las herramientas propias de quien monta el editor que van PRIMERO (la clase de una afirmación, «Citar»…). */
  antes?: ReactNode
  /** Pintar solo lo que el esquema del editor expresa (soporte.ts): lo que no se puede guardar no se ofrece; y el menú
   *  flotante, solo sobre texto elegido. Sin él, toda la barra, como en Gestión documental. */
  segunEsquema?: boolean
  /** Herramientas que no se ofrecen aunque el esquema las tenga. */
  ocultar?: readonly Herramienta[]
  /** En pantalla angosta (< 600 px), a la vista solo lo frecuente (deshacer, negrita, cursiva, listas, tabla, buscar);
   *  lo demás, en «Más», con su nombre. */
  compacta?: boolean
  /** Botones de 44 px con el dedo (en pantallas táctiles). */
  tactil?: boolean
  /** Lo que dicen el tachado y el resaltado en cada módulo (2026-11-15, Edison: en los escritos, el tachado no es «lo
   *  que se suprime en el cuadro comparativo»). Sin ellas, las de Gestión documental y Proyectos de ley. */
  ayudas?: AyudasBarra
  /** Las fuentes del expediente que pueden llenar una nota al pie, ya en APA 7 y EN ORDEN (2026-12-03): el diálogo
   *  de la nota las ofrece para no teclear la referencia otra vez. Se pide al abrir el diálogo, para que traiga lo
   *  que hay en ese momento y donde está el cursor. Sin ella, el diálogo es el recuadro de siempre. */
  fuentesDeNota?: () => FuenteDeNota[]
}) {
  const [menuTabla, setMenuTabla] = useState<EstadoDelMenu>(null)
  const [masAncla, setMasAncla] = useState<HTMLElement | null>(null)
  const h = useHerramientasEditor(editor, nivelTitulo, !ocultar?.includes('ordenarWord'), fuentesDeNota)
  const angostaPantalla = useMediaQuery('(max-width:599.95px)', { noSsr: true })
  const { est, palabras } = h
  if (!editor || !est) return null
  const ed = editor
  const { alineacion, tipoSangria } = est
  const hay = filtroHerramientas(ed, segunEsquema, ocultar)
  // En compacta y angosta, lo secundario va al menú «Más»: cada entrada dice qué es, como un botón con su ayuda.
  const angosta = compacta && angostaPantalla
  const cerrarMas = (accion?: () => void) => {
    setMasAncla(null)
    accion?.()
  }
  const opcion = (icono: ReactNode, texto: string, activo: boolean, accion: () => void) => (
    <MenuItem key={texto} dense onClick={() => cerrarMas(accion)} sx={tactil ? { '@media (pointer: coarse)': { minHeight: 44 } } : undefined}>
      <ListItemIcon>{icono}</ListItemIcon>
      <ListItemText>{texto}</ListItemText>
      {activo && <CheckIcon fontSize="small" sx={{ ml: 2, color: 'primary.main' }} />}
    </MenuItem>
  )
  /** Un botón secundario: a la vista en pantalla ancha; en «Más» (con su nombre) en la angosta compacta. */
  const secundario = (clave: string, icono: ReactNode, etiqueta: string, activo: boolean, accion: () => void) =>
    angosta ? null : <Boton key={clave} icono={icono} activo={activo} etiqueta={etiqueta} accion={accion} tactil={tactil} />
  const sugerir = () => ed.commands.ponerSugerir(!est.sugerir, localStorage.getItem('qillqa_nombre') ?? 'Yo')
  const conLinea = (...grupo: ReactNode[]) => grupo.some(Boolean)
  // Los grupos de la barra, en el orden de siempre; un divisor solo entre grupos que tienen algo.
  const formato = [
    hay('subrayado') && secundario('subrayado', <FormatUnderlinedIcon fontSize="small" />, 'Subrayado (Ctrl+U)', est.subrayado, () => ed.chain().focus().toggleUnderline().run()),
    hay('tachado') && secundario('tachado', <StrikethroughSIcon fontSize="small" />, ayudas?.tachado ?? AYUDAS_DOCUMENTOS.tachado, est.tachado, () => ed.chain().focus().toggleStrike().run()),
    hay('resaltado') && secundario('resaltado', <BorderColorOutlinedIcon fontSize="small" />, ayudas?.resaltado ?? AYUDAS_DOCUMENTOS.resaltado, est.resaltado, () => ed.chain().focus().toggleResaltado().run()),
    secundario('pincel', <FormatPaintOutlinedIcon fontSize="small" />, h.pincel ? 'Copiar formato: seleccione el texto que lo recibirá' : 'Copiar formato: toma el formato de la selección y lo aplica a la siguiente', h.pincel, h.alternarPincel),
    secundario('limpiar', <FormatClearIcon fontSize="small" />, 'Quitar formato (negrita, cursiva, color, resaltado, enlaces…). Sin seleccionar nada, quita el del tramo donde está el cursor; las sugerencias de cambio y los comentarios no se tocan', false, h.quitarFormato),
  ]
  const listas = [
    hay('vinetas') && <Boton key="vinetas" icono={<FormatListBulletedIcon fontSize="small" />} activo={est.vinetas} etiqueta="Viñetas" accion={() => ed.chain().focus().toggleBulletList().run()} tactil={tactil} />,
    hay('numerada') && <Boton key="numerada" icono={<FormatListNumberedIcon fontSize="small" />} activo={est.numerada} etiqueta="Lista numerada (1. 2. 3.)" accion={() => lista(ed, null)} tactil={tactil} />,
    hay('alfabetica') && secundario('alfabetica', <SortByAlphaIcon fontSize="small" />, 'Lista alfabética (a) b) c)); Tab dentro de una lista crea una sublista', est.alfabetica, () => lista(ed, 'a')),
    // Toda la variedad, como en Word (2026-11-28): «1.», «1)», «(1)», «1.-», «1°», «a)», «A.», «i)»,
    // «I.», «PRIMERO:», «PRIMERA.-» y las cuatro viñetas. Lo que se elija es lo que sale en el PDF.
    hay('numerada') && <VariedadesLista key="variedades" editor={ed} tactil={tactil} />,
  ]
  const sangrias = hay('sangria') ? [
    secundario('menos', <FormatIndentDecreaseIcon fontSize="small" />, 'Sacar sangría (Shift+Tab)', false, () => ed.chain().focus().ajustarSangria(-1).run()),
    secundario('mas', <FormatIndentIncreaseIcon fontSize="small" />, 'Adentrar sangría (Tab)', est.sangria, () => ed.chain().focus().ajustarSangria(1).run()),
  ] : []
  const insertar = [
    conEnlace && hay('enlace') && secundario('enlace', <InsertLinkIcon fontSize="small" />, 'Enlace', est.enlace, () => ponerEnlace(ed)),
    hay('nota') && secundario('nota', <NotesIcon fontSize="small" />, 'Nota al pie (seleccione una para editarla)', est.nota, h.abrirNota),
    hay('tabla') && (
      /* Con el cursor en una tabla, el mismo botón abre su menú (en el celular no hay clic derecho; 2026-11-12). */
      <Boton key="tabla" icono={<TableChartIcon fontSize="small" />} activo={est.tabla}
        etiqueta={est.tabla ? 'Tabla: numerar, totales, formato de columnas, ordenar, filas y columnas (también con clic derecho)' : 'Insertar tabla (clic derecho sobre ella: numerar, totales, ordenar, filas, columnas)'}
        accion={() => (est.tabla ? setMenuTabla(enElCursor(ed)) : ed.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())} tactil={tactil} />
    ),
    hay('tabla') && <MenuDeTabla key="menu-tabla" estado={menuTabla} alCerrar={() => setMenuTabla(null)} />,
    /* La tabla como hoja de cálculo (2026-11-12): las letras y los números alrededor de la tabla activa. */
    hay('tabla') && <ManijasTabla key="manijas" editor={ed} />,
    hay('buscar') && <Boton key="buscar" icono={<FindReplaceIcon fontSize="small" />} activo={h.buscando} etiqueta="Buscar y reemplazar (Ctrl+F, Ctrl+H)" accion={h.alternarBuscar} tactil={tactil} />,
  ]
  // Lo que en la angosta compacta va a «Más», en el mismo orden que en la barra ancha.
  const enMas = angosta ? [
    hay('subrayado') && opcion(<FormatUnderlinedIcon fontSize="small" />, 'Subrayado', est.subrayado, () => ed.chain().focus().toggleUnderline().run()),
    hay('tachado') && opcion(<StrikethroughSIcon fontSize="small" />, 'Tachado', est.tachado, () => ed.chain().focus().toggleStrike().run()),
    hay('resaltado') && opcion(<BorderColorOutlinedIcon fontSize="small" />, ayudas?.resaltadoCorta ?? AYUDAS_DOCUMENTOS.resaltadoCorta, est.resaltado, () => ed.chain().focus().toggleResaltado().run()),
    opcion(<FormatPaintOutlinedIcon fontSize="small" />, h.pincel ? 'Copiar formato: elija el texto que lo recibe' : 'Copiar formato', h.pincel, h.alternarPincel),
    opcion(<FormatClearIcon fontSize="small" />, 'Quitar formato', false, h.quitarFormato),
    hay('alfabetica') && opcion(<SortByAlphaIcon fontSize="small" />, 'Lista alfabética (a) b) c))', est.alfabetica, () => lista(ed, 'a')),
    hay('sangria') && opcion(<FormatIndentDecreaseIcon fontSize="small" />, 'Sacar sangría', false, () => ed.chain().focus().ajustarSangria(-1).run()),
    hay('sangria') && opcion(<FormatIndentIncreaseIcon fontSize="small" />, 'Adentrar sangría', est.sangria, () => ed.chain().focus().ajustarSangria(1).run()),
    conEnlace && hay('enlace') && opcion(<InsertLinkIcon fontSize="small" />, 'Enlace', est.enlace, () => void ponerEnlace(ed)),
    hay('nota') && opcion(<NotesIcon fontSize="small" />, 'Nota al pie', est.nota, h.abrirNota),
    hay('sugerir') && opcion(<TrackChangesIcon fontSize="small" />, est.sugerir ? 'Sugerir: encendido' : 'Sugerir cambios', est.sugerir, sugerir),
  ].filter(Boolean) : []
  const masMenu = [
    hay('superindice') && opcion(<SuperscriptIcon fontSize="small" />, 'Superíndice (m², 1.º)', est.superindice, () => ed.chain().focus().toggleSuperscript().run()),
    hay('subindice') && opcion(<SubscriptIcon fontSize="small" />, 'Subíndice (CO₂)', est.subindice, () => ed.chain().focus().toggleSubscript().run()),
  ].filter(Boolean)
  const alinear = hay('alineacion') ? [
    opcion(<FormatAlignJustifyIcon fontSize="small" />, 'Justificar (normal)', alineacion === 'justify', () => ed.chain().focus().setTextAlign('justify').run()),
    opcion(<FormatAlignLeftIcon fontSize="small" />, 'Alinear a la izquierda', alineacion === 'left', () => ed.chain().focus().setTextAlign('left').run()),
    opcion(<FormatAlignCenterIcon fontSize="small" />, 'Centrar', alineacion === 'center', () => ed.chain().focus().setTextAlign('center').run()),
    opcion(<FormatAlignRightIcon fontSize="small" />, 'Alinear a la derecha', alineacion === 'right', () => ed.chain().focus().setTextAlign('right').run()),
  ] : []
  const tiposSangria = hay('sangria') ? TIPOS_SANGRIA.map(([tipo, nombre]) =>
    opcion(
      <FormatIndentIncreaseIcon fontSize="small" />,
      nombre,
      tipoSangria === tipo,
      () => ed.chain().focus().fijarTipoSangria(tipo).run(),
    ),
  ) : []
  const finales = [
    titulo && hay('titulo') && opcion(<TitleIcon fontSize="small" />, titulo, est.titulo, () => ed.chain().focus().toggleHeading({ level: nivelTitulo }).run()),
    hay('salto') && opcion(<InsertPageBreakIcon fontSize="small" />, 'Salto de página', false, () => ed.chain().focus().insertarSaltoPagina().run()),
    hay('tabla') && !est.tabla && opcion(<TableChartIcon fontSize="small" />, 'Convertir el texto seleccionado en tabla', false, () => { const r = textoATabla(ed); if (r) void avisar(r).catch(() => undefined) }),
  ].filter(Boolean)
  const ordenarWord = hay('ordenarWord') && est.editable
  // Las secciones del menú «Más», con su divisor solo entre las que tienen algo (Gestión documental las tiene todas).
  // El formato de las listas: lo automático SE VE y se puede apagar, y su control manual vive aquí dentro,
  // no en un cartel sobre el texto (2026-12-02).
  const listasAMano = hay('numerada') && est.editable ? [
    opcion(<AutoFixHighIcon fontSize="small" />, 'Dar formato a las listas escritas («1.», «1.1.», «I.», viñetas)', false, () => { h.formatearListas() }),
    opcion(<AutoFixHighIcon fontSize="small" />, 'Darlo automáticamente al terminar cada línea', h.autoListas, h.alternarAutoListas),
  ] : []
  const secciones = [enMas, masMenu, alinear, tiposSangria, finales, listasAMano, ordenarWord ? [opcion(<AutoFixHighIcon fontSize="small" />, 'Ordenar todo lo pegado de Word (notas, listas, vacíos)', false, () => h.ordenar())] : []]
    .filter((g) => g.length)
  const divisor = (clave: string) => <Divider key={clave} orientation="vertical" flexItem sx={{ mx: 0.5 }} />
  const barraCompleta = !segunEsquema && !angosta && !ocultar?.length

  return (
    <Box sx={[{ display: 'flex', alignItems: 'center', gap: 0.25, flexWrap: 'wrap' }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {antes}
      {antes && divisor('antes')}
      <Boton icono={<UndoIcon fontSize="small" />} etiqueta="Deshacer (Ctrl+Z)" accion={() => ed.chain().focus().undo().run()} deshabilitado={!est.deshacer} tactil={tactil} />
      <Boton icono={<RedoIcon fontSize="small" />} etiqueta="Rehacer (Ctrl+Y)" accion={() => ed.chain().focus().redo().run()} deshabilitado={!est.rehacer} tactil={tactil} />
      {divisor('d1')}
      <Boton icono={<FormatBoldIcon fontSize="small" />} activo={est.negrita} etiqueta="Negrita (Ctrl+B)" accion={() => ed.chain().focus().toggleBold().run()} tactil={tactil} />
      <Boton icono={<FormatItalicIcon fontSize="small" />} activo={est.cursiva} etiqueta="Cursiva (Ctrl+I)" accion={() => ed.chain().focus().toggleItalic().run()} tactil={tactil} />
      {formato}
      {conLinea(...listas) && divisor('d2')}
      {listas}
      {conLinea(...sangrias) && divisor('d3')}
      {sangrias}
      {conLinea(...insertar) && divisor('d4')}
      {insertar}
      {/* Control de cambios (2026-10-19): «Sugerir» marca lo escrito y lo borrado; «Cambios» los acepta o rechaza. */}
      {hay('sugerir') && !angosta && divisor('d5')}
      {hay('sugerir') && !angosta && <Boton icono={<TrackChangesIcon fontSize="small" />} activo={est.sugerir} etiqueta={est.sugerir ? 'Sugerir: encendido (lo que escribe o borra queda como sugerencia)' : 'Sugerir: lo que escriba o borre quedará como sugerencia para aceptar o rechazar'} accion={sugerir} tactil={tactil} />}
      {hay('sugerir') && (est.cambios > 0 || est.sugerir) && (
        <Tooltip title="Sugerencias pendientes: aceptar o rechazar" disableInteractive>
          <Button size="small" color={est.cambios ? 'primary' : 'inherit'} startIcon={<RateReviewOutlinedIcon fontSize="small" />} onClick={h.abrirCambios} sx={{ minWidth: 0, px: 0.75, whiteSpace: 'nowrap', color: est.cambios ? undefined : 'text.secondary' }}>
            Cambios{est.cambios ? ` (${est.cambios})` : ''}
          </Button>
        </Tooltip>
      )}
      {(barraCompleta || secciones.length > 0) && (
        <Tooltip title={barraCompleta ? 'Más: superíndice, subíndice, alineación, tipo de sangría, título, salto de página' : 'Más herramientas'} disableInteractive>
          <IconButton size="small" onClick={(e) => setMasAncla(e.currentTarget)} aria-label="Más opciones de formato" sx={tactil ? { p: 0.5, '@media (pointer: coarse)': { p: 1.5 } } : { p: 0.5 }}>
            <MoreHorizIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      <Menu anchorEl={masAncla} open={masAncla !== null} onClose={() => cerrarMas()}>
        {angosta && (
          <Typography variant="caption" color="text.secondary" component="div" sx={{ px: 2, pb: 0.5 }}>
            {palabras.toLocaleString('es-PE')} palabra{palabras === 1 ? '' : 's'}
            {h.pendiente?.resumen ? ` · ${h.pendiente.resumen}` : ''}
          </Typography>
        )}
        {secciones.flatMap((g, i) => (i === 0 ? g : [<Divider key={`s${i}`} />, ...g]))}
      </Menu>
      {!angosta && <Box sx={{ flex: 1 }} />}
      {!angosta && (
        <Tooltip title="Palabras del texto (las notas al pie no cuentan)" disableInteractive>
          <Typography variant="caption" color="text.secondary" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
            {palabras.toLocaleString('es-PE')} palabra{palabras === 1 ? '' : 's'}
          </Typography>
        </Tooltip>
      )}
      {/* Lo que queda por ordenar, en la misma línea tenue y no en una franja: un botón de texto que lo
          ordena, con la frase entera en su ayuda (2026-12-02). */}
      {!angosta && h.pendiente && h.pendiente.resumen && (
        <Tooltip title={`${h.pendiente.frase} Ctrl+Z lo deshace.`} disableInteractive>
          <Button size="small" color="inherit" onClick={() => h.ordenar()} sx={{ minWidth: 0, px: 0.75, color: 'text.secondary', fontWeight: 400, textTransform: 'none', whiteSpace: 'nowrap' }}>
            {h.pendiente.resumen}
          </Button>
        </Tooltip>
      )}
      {extras}
      {/* El formato que hay DEBAJO DEL CURSOR, en palabras (2026-11-28, Edison: «que se marque qué
          formato está aplicado para así ubicarme… y así poder decidir quitar formato o no»): los
          botones ya se ven hundidos, pero la alineación, la sangría o el color viven en «⋯» y no se
          veían. En el celular no entra: ahí manda el botón hundido. */}
      {!angosta && est.editable && <ResumenFormato est={est} titulo={titulo} alVerCambios={h.abrirCambios} />}
      {/* Con el cursor en una tabla, su barra: la celda, la barra de fórmulas y los menús (Tabla, Filas y columnas, Datos…). */}
      {est.editable && hay('tabla') && <BarraTabla editor={ed} />}
      {h.dialogos}
      {/* Junto al texto (2026-10-22): la barrita al seleccionar y el «+» de las líneas vacías. */}
      {est.editable && (
        <MenuFlotante editor={ed} nivelTitulo={nivelTitulo} conTitulo={Boolean(titulo)} alEnlace={() => void ponerEnlace(ed)}
          alNota={h.abrirNota} alLista={(t) => lista(ed, t)} hay={hay} soloTexto={segunEsquema} />
      )}
    </Box>
  )
}

/** Panel de buscar y reemplazar, bajo la barra (Word: Ctrl+F / Ctrl+H). */
function PanelBuscar({ editor, reemplazarVisible, alCerrar }: { editor: Editor; reemplazarVisible: boolean; alCerrar: () => void }) {
  const [termino, setTermino] = useState('')
  const [por, setPor] = useState('')
  const [mayusculas, setMayusculas] = useState(false)
  const [conReemplazo, setConReemplazo] = useState(reemplazarVisible)
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => setConReemplazo((v) => v || reemplazarVisible), [reemplazarVisible])
  useEffect(() => campo.current?.focus(), [])
  useEffect(() => {
    editor.commands.buscar(termino, mayusculas)
  }, [editor, termino, mayusculas])
  // Sin re-render por transacción: el recuento se vigila aparte.
  const estado = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const b = claveBusqueda.getState(e.state)
      return { total: b?.resultados.length ?? 0, actual: b?.actual ?? 0 }
    },
  })
  const total = estado.total
  const irA = (sentido: 1 | -1) => {
    if (sentido === 1) editor.commands.siguienteCoincidencia()
    else editor.commands.anteriorCoincidencia()
    const e = claveBusqueda.getState(editor.state)
    const r = e?.resultados[e.actual]
    if (r) {
      const dom = editor.view.domAtPos(r.desde).node as HTMLElement
      ;(dom.nodeType === 3 ? dom.parentElement : dom)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }
  return (
    <Box sx={{ flexBasis: '100%', display: 'flex', gap: 0.75, alignItems: 'center', flexWrap: 'wrap', mt: 0.75, pt: 0.75, borderTop: '1px dashed', borderColor: 'divider' }}>
      <TextField
        inputRef={campo}
        size="small"
        placeholder="Buscar en el texto"
        value={termino}
        onChange={(e) => setTermino(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); irA(e.shiftKey ? -1 : 1) }
          if (e.key === 'Escape') alCerrar()
        }}
        sx={{ width: { xs: '100%', sm: 220 } }}
      />
      <Typography variant="caption" color="text.secondary" sx={{ minWidth: 64 }}>
        {termino ? (total ? `${(estado?.actual ?? 0) + 1} de ${total}` : 'sin resultados') : ''}
      </Typography>
      <IconButton size="small" onClick={() => irA(-1)} disabled={!total} aria-label="Anterior"><KeyboardArrowUpIcon fontSize="small" /></IconButton>
      <IconButton size="small" onClick={() => irA(1)} disabled={!total} aria-label="Siguiente"><KeyboardArrowDownIcon fontSize="small" /></IconButton>
      <Tooltip title="Distinguir mayúsculas y minúsculas">
        <ToggleButton size="small" value="Aa" selected={mayusculas} onChange={() => setMayusculas((v) => !v)} sx={{ py: 0.25, px: 0.9, textTransform: 'none', fontSize: 12 }}>Aa</ToggleButton>
      </Tooltip>
      {conReemplazo ? (
        <>
          <TextField size="small" placeholder="Reemplazar por" value={por} onChange={(e) => setPor(e.target.value)} sx={{ width: { xs: '100%', sm: 200 } }} />
          <Button size="small" disabled={!total} onClick={() => editor.chain().reemplazarActual(por).run()}>Reemplazar</Button>
          <Button size="small" disabled={!total} onClick={() => editor.chain().reemplazarTodo(por).run()}>Reemplazar todo ({total})</Button>
        </>
      ) : (
        <Button size="small" onClick={() => setConReemplazo(true)}>Reemplazar…</Button>
      )}
      <Box sx={{ flex: 1 }} />
      <IconButton size="small" onClick={alCerrar} aria-label="Cerrar la búsqueda"><CloseIcon fontSize="small" /></IconButton>
    </Box>
  )
}

// --- Menú de tablas ----------------------------------------------------------
// Vive en MenuTabla.tsx (2026-11-12, la tabla como hoja de cálculo); se reexporta para los editores que lo importan de aquí.
export { MenuTabla, useMenuTabla, type EstadoMenuTabla } from '../hoja/editor.tsx'
