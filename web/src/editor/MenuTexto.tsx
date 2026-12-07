/**
 * MenuTexto — el clic derecho sobre el texto del editor (2026-11-16, Edison: «aplicar esas configuraciones con anticlic»):
 * lo que se le hace a la selección o al párrafo del cursor sin ir a la barra ni al «⋯». Negrita, cursiva y subrayado;
 * la alineación; la sangría y su tipo (bloque, a ambos lados, primera línea, francesa); cortar y copiar.
 *
 * Lo abre el mismo `useMenuTabla().abrir` que el menú de las tablas: dentro de una tabla sale el de la tabla, fuera, este
 * (hoja/MenuTabla.tsx). No se abre con el dedo (el celular conserva su barra de copiar y pegar) ni con Mayús, que deja el
 * menú del navegador, el de las sugerencias de ortografía.
 */
import type { ReactNode } from 'react'
import type { Editor } from '@tiptap/core'
import Typography from '@mui/material/Typography'
import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import FormatUnderlinedIcon from '@mui/icons-material/FormatUnderlined'
import FormatClearIcon from '@mui/icons-material/FormatClear'
// Quitar formato es el MISMO de la barra: no toca sugerencias ni comentarios, y sin selección se
// lleva el tramo entero de la marca (un enlace pegado).
import { quitarFormato } from './quitarFormato.ts'
import FormatAlignJustifyIcon from '@mui/icons-material/FormatAlignJustify'
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft'
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter'
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight'
import FormatIndentIncreaseIcon from '@mui/icons-material/FormatIndentIncrease'
import FormatIndentDecreaseIcon from '@mui/icons-material/FormatIndentDecrease'
import ContentCutIcon from '@mui/icons-material/ContentCut'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import SpellcheckIcon from '@mui/icons-material/Spellcheck'
import LibraryAddIcon from '@mui/icons-material/LibraryAdd'
import { TIPOS_SANGRIA } from './SangriaParrafo.ts'
import { corregirFalta, faltaEn } from './Ortografia.ts'
import { ensenar } from './diccionario.ts'

export type ItemTexto = { texto: string; accion: () => void; icono?: ReactNode; marcado?: boolean; deshabilitado?: boolean; fila?: ReactNode }
export type GrupoTexto = { titulo: string; items: ItemTexto[] }

/** El clic derecho abre el menú del texto solo con ratón o panel táctil, y sin Mayús (el del navegador). */
export function abreMenuTexto(e: React.MouseEvent): boolean {
  if (e.shiftKey) return false
  const tipo = (e.nativeEvent as PointerEvent).pointerType
  if (tipo) return tipo !== 'touch' && tipo !== 'pen'
  return !window.matchMedia?.('(hover: none)').matches
}

/** Lleva el cursor a donde se hizo el clic derecho, salvo que caiga dentro de lo seleccionado: el navegador mueve el
 * cursor del DOM después de abrir el menú, así que sin esto el menú (de texto o de tabla) obraría sobre el lugar anterior. */
export function cursorAlClic(ed: Editor, e: React.MouseEvent): void {
  if (!ed.isEditable) return
  const punto = ed.view.posAtCoords({ left: e.clientX, top: e.clientY })
  if (!punto) return
  const { from, to, empty } = ed.state.selection
  if (!empty && punto.pos >= from && punto.pos <= to) return
  ed.commands.setTextSelection(punto.pos)
}

/** Los grupos del menú, solo con lo que este editor tiene (un editor sin alineación no la ofrece). */
export function accionesTexto(ed: Editor | null, despues: () => void): GrupoTexto[] {
  if (!ed || ed.isDestroyed || !ed.isEditable) return []
  const tiene = (nombre: string) => ed.extensionManager.extensions.some((x) => x.name === nombre)
  const hacer = (f: () => void) => () => { f(); despues() }
  const vacia = ed.state.selection.empty
  const parrafo = ed.getAttributes('paragraph')
  const nivel = Number(parrafo.sangria) || 0
  const tipoSangria = (parrafo.sangriaTipo as string) || 'completa'
  const alineacion = (parrafo.textAlign as string) || 'justify'
  const grupos: GrupoTexto[] = []

  // Si el clic cayó sobre una palabra marcada, lo primero del menú es arreglarla (2026-11-28, el corrector propio).
  const marcada = tiene('ortografia') ? faltaEn(ed.state, ed.state.selection.from) : null
  if (marcada) {
    const items: ItemTexto[] = marcada.sugerencias.slice(0, 5).map((sugerencia): ItemTexto => ({
      texto: sugerencia, icono: <SpellcheckIcon fontSize="small" />,
      accion: hacer(() => corregirFalta(ed, marcada, sugerencia)),
    }))
    if (marcada.porQue !== undefined) {
      items.push({ texto: `Dejarlo en «${marcada.porQue.trim() || 'un solo espacio'}»`, icono: <SpellcheckIcon fontSize="small" />,
                   accion: hacer(() => corregirFalta(ed, marcada, marcada.porQue!)) })
    }
    if (marcada.tipo === 'ortografia') {
      items.push({
        texto: 'Agregar al diccionario del despacho', icono: <LibraryAddIcon fontSize="small" />,
        accion: hacer(() => { void ensenar(marcada.texto).then(() => ed.commands.revisarOrtografia()) }),
      })
    }
    if (!items.length || marcada.tipo === 'redaccion') {
      items.push({ texto: '', accion: () => undefined, fila: (
        <Typography variant="caption" color="text.secondary" sx={{ py: 0.5, whiteSpace: 'normal' }}>
          {marcada.que}{marcada.regla ? ` (${marcada.regla})` : ''}
        </Typography>
      ) })
    }
    grupos.push({ titulo: marcada.tipo === 'ortografia' ? `«${marcada.texto}»` : 'Redacción', items })
  }

  const texto: ItemTexto[] = []
  if (tiene('bold')) texto.push({ texto: 'Negrita', icono: <FormatBoldIcon fontSize="small" />, marcado: ed.isActive('bold'), accion: hacer(() => ed.chain().focus().toggleBold().run()) })
  if (tiene('italic')) texto.push({ texto: 'Cursiva', icono: <FormatItalicIcon fontSize="small" />, marcado: ed.isActive('italic'), accion: hacer(() => ed.chain().focus().toggleItalic().run()) })
  if (tiene('underline')) texto.push({ texto: 'Subrayado', icono: <FormatUnderlinedIcon fontSize="small" />, marcado: ed.isActive('underline'), accion: hacer(() => ed.chain().focus().toggleUnderline().run()) })
  if (texto.length) texto.push({ texto: 'Quitar formato', icono: <FormatClearIcon fontSize="small" />, deshabilitado: vacia, accion: hacer(() => { quitarFormato(ed) }) })
  if (texto.length) grupos.push({ titulo: 'Texto', items: texto })

  if (tiene('textAlign')) {
    const alinear = (valor: string, nombre: string, icono: ReactNode): ItemTexto =>
      ({ texto: nombre, icono, marcado: alineacion === valor, accion: hacer(() => ed.chain().focus().setTextAlign(valor).run()) })
    grupos.push({ titulo: 'Alineación', items: [
      alinear('justify', 'Justificar (normal)', <FormatAlignJustifyIcon fontSize="small" />),
      alinear('left', 'Alinear a la izquierda', <FormatAlignLeftIcon fontSize="small" />),
      alinear('center', 'Centrar', <FormatAlignCenterIcon fontSize="small" />),
      alinear('right', 'Alinear a la derecha', <FormatAlignRightIcon fontSize="small" />),
    ] })
  }

  if (tiene('sangriaParrafo')) {
    grupos.push({ titulo: 'Sangría', items: [
      { texto: 'Adentrar sangría (Tab)', icono: <FormatIndentIncreaseIcon fontSize="small" />, accion: hacer(() => ed.chain().focus().ajustarSangria(1).run()) },
      { texto: 'Sacar sangría (Mayús+Tab)', icono: <FormatIndentDecreaseIcon fontSize="small" />, deshabilitado: nivel === 0, accion: hacer(() => ed.chain().focus().ajustarSangria(-1).run()) },
      // Elegir un tipo sin sangría no cambiaría nada a la vista: entra un paso (0,75 cm) con ese tipo.
      ...TIPOS_SANGRIA.map(([tipo, nombre]): ItemTexto => ({
        texto: nombre, marcado: nivel > 0 && tipoSangria === tipo,
        accion: hacer(() => { const c = ed.chain().focus().fijarTipoSangria(tipo); (nivel === 0 ? c.ajustarSangria(1) : c).run() }),
      })),
    ] })
  }

  grupos.push({ titulo: 'Edición', items: [
    { texto: 'Cortar', icono: <ContentCutIcon fontSize="small" />, deshabilitado: vacia, accion: hacer(() => { ed.commands.focus(); document.execCommand('cut') }) },
    { texto: 'Copiar', icono: <ContentCopyIcon fontSize="small" />, deshabilitado: vacia, accion: hacer(() => { ed.commands.focus(); document.execCommand('copy') }) },
    { texto: '', accion: () => undefined, fila: (
      <Typography variant="caption" color="text.secondary" sx={{ py: 0.5, whiteSpace: 'normal' }}>
        Pegar: Ctrl+V. El menú del navegador: Mayús + clic derecho.
      </Typography>
    ) },
  ] })
  return grupos
}
