/**
 * MenuFlotante — lo que aparece junto al texto, como en los editores de Google Docs, Notion o Claude (2026-10-22,
 * Edison: «todos los formularios que requieran edición deben tener mini opciones, como el markdown de Claude Code,
 * comentarios, etc., incluso cuando se seleccionan letras, palabras o frases»):
 *
 *   · al SELECCIONAR texto, una barrita encima: negrita, cursiva, subrayado, tachado, resaltar, enlace, nota al pie y
 *     quitar formato;
 *   · en una LÍNEA VACÍA, un «+» al margen que inserta lo de una línea: viñetas, lista numerada o alfabética, título,
 *     tabla y salto de página.
 *
 * Son los mismos comandos de la barra fija (BarraFormato): no hay dos formas de dar formato. Se muestra solo con el
 * editor editable.
 */
import { useState, type ComponentProps, type ReactNode } from 'react'
import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import { BubbleMenu, FloatingMenu } from '@tiptap/react/menus'
import { TextSelection } from '@tiptap/pm/state'
import type { Herramienta } from './soporte.ts'
import { quitarFormato } from './quitarFormato.ts'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Tooltip from '@mui/material/Tooltip'
import AddIcon from '@mui/icons-material/Add'
import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import FormatUnderlinedIcon from '@mui/icons-material/FormatUnderlined'
import StrikethroughSIcon from '@mui/icons-material/StrikethroughS'
import BorderColorOutlinedIcon from '@mui/icons-material/BorderColorOutlined'
import InsertLinkIcon from '@mui/icons-material/InsertLink'
import NotesIcon from '@mui/icons-material/Notes'
import FormatClearIcon from '@mui/icons-material/FormatClear'
import AddCommentOutlinedIcon from '@mui/icons-material/AddCommentOutlined'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import SortByAlphaIcon from '@mui/icons-material/SortByAlpha'
import TitleIcon from '@mui/icons-material/Title'
import TableChartIcon from '@mui/icons-material/TableChart'
import InsertPageBreakIcon from '@mui/icons-material/InsertPageBreak'

// FUERA del componente, para que no cambien de identidad en cada repintado (2026-11-15): BubbleMenu y FloatingMenu de
// Tiptap 3 (@tiptap/react/menus) despachan una transacción («updateOptions») cada vez que cambia `shouldShow` u
// `options`. Escritas en línea, cada repintado despachaba una; en un editor que repinta por transacción
// (`shouldRerenderOnTransaction`, las partes de un proyecto de ley), esa transacción repintaba la barra, la barra
// despachaba otra… y React cortaba con el error #185 («Maximum update depth exceeded») al pulsar «Escribir».
type MostrarBurbuja = NonNullable<ComponentProps<typeof BubbleMenu>['shouldShow']>
type MostrarMas = NonNullable<ComponentProps<typeof FloatingMenu>['shouldShow']>
// Sobre lo seleccionado, salvo una imagen o una tabla entera (esas tienen su propio menú).
const sobreSeleccion: MostrarBurbuja = ({ editor: e, from, to }) => e.isEditable && from !== to && !e.isActive('image')
const sobreTextoEnFoco: MostrarBurbuja = (p) => sobreSeleccion(p) && p.editor.isFocused && p.state.selection instanceof TextSelection
const opcionesBurbuja = { placement: 'top', offset: 8 } as const
// En un párrafo vacío fuera de una tabla: lo que se inserta empieza una línea.
// Dentro de una LISTA no sale (Edison 2026-11-28: «el + está tapando el número 3, esto ocurre en
// todos los niveles»): se dibuja a la izquierda del cursor, que es justo donde va la marca del
// elemento, y un elemento vacío es lo más normal del mundo mientras se escribe la lista.
const enLineaVacia: MostrarMas = ({ editor: e, state }) => {
  const { $from, empty } = state.selection
  return e.isEditable && empty && $from.parent.type.name === 'paragraph' && $from.parent.content.size === 0
    && !e.isActive('table') && !e.isActive('listItem')
}
const opcionesMas = { placement: 'left', offset: 6 } as const

const caja = { display: 'flex', alignItems: 'center', gap: 0.25, px: 0.5, py: 0.25, borderRadius: 2.5, border: '1px solid', borderColor: 'divider' } as const

function Boton({ icono, etiqueta, activo, accion }: { icono: ReactNode; etiqueta: string; activo?: boolean; accion: () => void }) {
  return (
    <Tooltip title={etiqueta} disableInteractive>
      <IconButton size="small" aria-label={etiqueta} color={activo ? 'primary' : 'default'} onMouseDown={(e) => e.preventDefault()} onClick={accion} sx={{ p: 0.5 }}>
        {icono}
      </IconButton>
    </Tooltip>
  )
}

export default function MenuFlotante({ editor, nivelTitulo, conTitulo, alEnlace, alNota, alLista, alComentar, hay = () => true, soloTexto = false }: {
  editor: Editor
  nivelTitulo?: 2 | 3
  /** Ofrecer «Título» en el «+» (solo donde el documento tiene títulos). */
  conTitulo?: boolean
  alEnlace: () => void
  alNota: () => void
  /** Lista numerada (`null`) o alfabética (`'a'`), como la barra fija. */
  alLista: (tipo: string | null) => void
  /** Comentar lo seleccionado (donde el editor tiene comentarios: el Formato Word). */
  alComentar?: () => void
  /** Qué herramientas sabe guardar este editor (soporte.ts); sin él, todas, como en Gestión documental. */
  hay?: (h: Herramienta) => boolean
  /** La barrita solo sobre TEXTO elegido con el editor en foco (no sobre una pieza, como una pieza LaTeX, ni al abrir
   *  un documento que empieza con una). Sin él, como en Gestión documental. */
  soloTexto?: boolean
}) {
  const [ancla, setAncla] = useState<HTMLElement | null>(null)
  const est = useEditorState({
    editor,
    selector: ({ editor: e }) => (e && (e as { schema?: unknown }).schema ? {
      negrita: e.isActive('bold'), cursiva: e.isActive('italic'), subrayado: e.isActive('underline'),
      tachado: e.isActive('strike'), resaltado: e.isActive('resaltado'), enlace: e.isActive('link'), editable: e.isEditable,
    } : null),
  })
  if (!est?.editable) return null
  const cadena = () => editor.chain().focus()
  const insertar = (accion: () => void) => { setAncla(null); accion() }
  return (
    <>
      <BubbleMenu
        editor={editor}
        shouldShow={soloTexto ? sobreTextoEnFoco : sobreSeleccion}
        options={opcionesBurbuja}
      >
        <Paper elevation={4} sx={caja}>
          <Boton icono={<FormatBoldIcon fontSize="small" />} etiqueta="Negrita (Ctrl+B)" activo={est.negrita} accion={() => cadena().toggleBold().run()} />
          <Boton icono={<FormatItalicIcon fontSize="small" />} etiqueta="Cursiva (Ctrl+I)" activo={est.cursiva} accion={() => cadena().toggleItalic().run()} />
          {hay('subrayado') && <Boton icono={<FormatUnderlinedIcon fontSize="small" />} etiqueta="Subrayado (Ctrl+U)" activo={est.subrayado} accion={() => cadena().toggleUnderline().run()} />}
          {hay('tachado') && <Boton icono={<StrikethroughSIcon fontSize="small" />} etiqueta="Tachado" activo={est.tachado} accion={() => cadena().toggleStrike().run()} />}
          {hay('resaltado') && <Boton icono={<BorderColorOutlinedIcon fontSize="small" />} etiqueta="Resaltar (no sale al PDF)" activo={est.resaltado}
            accion={() => (cadena() as unknown as { toggleResaltado: () => { run: () => boolean } }).toggleResaltado().run()} />}
          <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
          {hay('enlace') && <Boton icono={<InsertLinkIcon fontSize="small" />} etiqueta="Enlace" activo={est.enlace} accion={alEnlace} />}
          {hay('nota') && <Boton icono={<NotesIcon fontSize="small" />} etiqueta="Nota al pie" accion={alNota} />}
          <Boton icono={<FormatClearIcon fontSize="small" />} etiqueta="Quitar formato" accion={() => { quitarFormato(editor) }} />
          {alComentar && <Boton icono={<AddCommentOutlinedIcon fontSize="small" />} etiqueta="Comentar lo seleccionado" accion={alComentar} />}
        </Paper>
      </BubbleMenu>
      <FloatingMenu
        editor={editor}
        shouldShow={enLineaVacia}
        options={opcionesMas}
      >
        <Tooltip title="Insertar: lista, título, tabla, salto de página" disableInteractive>
          <IconButton size="small" aria-label="Insertar" onMouseDown={(e) => e.preventDefault()} onClick={(e) => setAncla(e.currentTarget)}
            sx={{ p: 0.25, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', color: 'text.secondary', '&:hover': { color: 'text.primary' } }}>
            <AddIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </FloatingMenu>
      <Menu anchorEl={ancla} open={ancla !== null} onClose={() => setAncla(null)} slotProps={{ paper: { sx: { minWidth: 220 } } }}>
        {hay('vinetas') && (
          <MenuItem dense onClick={() => insertar(() => cadena().toggleBulletList().run())}>
            <ListItemIcon><FormatListBulletedIcon fontSize="small" /></ListItemIcon><ListItemText>Viñetas</ListItemText>
          </MenuItem>
        )}
        {hay('numerada') && (
          <MenuItem dense onClick={() => insertar(() => alLista(null))}>
            <ListItemIcon><FormatListNumberedIcon fontSize="small" /></ListItemIcon><ListItemText>Lista numerada</ListItemText>
          </MenuItem>
        )}
        {hay('alfabetica') && (
          <MenuItem dense onClick={() => insertar(() => alLista('a'))}>
            <ListItemIcon><SortByAlphaIcon fontSize="small" /></ListItemIcon><ListItemText>Lista alfabética</ListItemText>
          </MenuItem>
        )}
        {conTitulo && nivelTitulo && hay('titulo') && (
          <MenuItem dense onClick={() => insertar(() => cadena().toggleHeading({ level: nivelTitulo }).run())}>
            <ListItemIcon><TitleIcon fontSize="small" /></ListItemIcon><ListItemText>Título</ListItemText>
          </MenuItem>
        )}
        {hay('tabla') && (
          <MenuItem dense onClick={() => insertar(() => cadena().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}>
            <ListItemIcon><TableChartIcon fontSize="small" /></ListItemIcon><ListItemText>Tabla</ListItemText>
          </MenuItem>
        )}
        {hay('salto') && (
          <MenuItem dense onClick={() => insertar(() => (cadena() as unknown as { insertarSaltoPagina: () => { run: () => boolean } }).insertarSaltoPagina().run())}>
            <ListItemIcon><InsertPageBreakIcon fontSize="small" /></ListItemIcon><ListItemText>Salto de página</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </>
  )
}
