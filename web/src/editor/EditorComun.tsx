/**
 * EditorComun — la caja del editor tipo Word de la plataforma (2026-11-15; Edison: «muy completo, interactivo, intuitivo y
 * fácil de usar», como el de Gestión documental). Recibe un editor de TipTap YA CREADO (cada quien elige sus extensiones,
 * es decir, lo que sabe guardar) y le pone:
 *
 *   - la barra completa (`BarraFormato`) pintada según su esquema: lo que el editor no sabe guardar no se ofrece;
 *   - primero, las herramientas propias de quien lo monta (`antes`: la clase de una afirmación, «Citar»…) y al final las
 *     demás (`extras`: «LaTeX»…);
 *   - la barra quieta arriba al bajar por el texto; en el celular, lo frecuente a la vista y lo secundario en «Más» con
 *     su nombre, con botones de 44 px con el dedo;
 *   - la tabla como hoja de cálculo con su menú del clic derecho, y el menú flotante al elegir texto;
 *   - los estilos del contenido de todos los editores (listas, notas al pie, tablas, búsqueda).
 *
 * No guarda ni decide nada: quien lo monta escucha al editor (`onUpdate`) y guarda lo suyo. Gestión documental no lo usa
 * (su página monta la barra a su manera, con la edición simultánea); la nota de un estudio y la parte de un informe, sí.
 */
import type { ReactNode } from 'react'
import type { SxProps, Theme } from '@mui/material/styles'
import Box from '@mui/material/Box'
import { EditorContent, type Editor } from '@tiptap/react'
import { PALETA } from '../index.tsx'
import BarraFormato, { AYUDAS_GENERALES, MenuTabla, estiloContenido, useMenuTabla, type AyudasBarra } from './BarraFormato.tsx'
import type { Herramienta } from './soporte.ts'

/** El texto como se lee (escala de 16 px para leer, títulos en 20): lo comparten la nota y el informe. */
export const estiloLectura = {
  '& .ProseMirror': { outline: 'none', fontSize: 16, lineHeight: 1.6, wordBreak: 'break-word' },
  '& .ProseMirror > p': { my: 1 },
  '& .ProseMirror h2': { fontSize: 20, fontWeight: 700, mt: 3, mb: 1 },
  '& .ProseMirror h3': { fontSize: 16, fontWeight: 700, mt: 2.5, mb: 0.75 },
  '& .ProseMirror h4, & .ProseMirror h5': { fontSize: 14, fontWeight: 700, mt: 2, mb: 0.5 },
  '& .ProseMirror mark, & .ProseMirror span.resaltado': { borderRadius: '2px' },
  '& .ProseMirror a': { color: 'primary.main' },
} as const

export default function EditorComun({ editor, editable, antes, extras, titulo, nivelTitulo, ocultar, ayudas = AYUDAS_GENERALES, sx, alClic, children }: {
  editor: Editor | null
  editable: boolean
  /** Lo propio que va primero en la barra. */
  antes?: ReactNode
  /** Lo propio que va al final de la barra. */
  extras?: ReactNode
  /** Rótulo del título en «Más» y en el «+» (sin él no se ofrece). */
  titulo?: string
  nivelTitulo?: 2 | 3
  /** Herramientas que no se ofrecen aunque el esquema las tenga. */
  ocultar?: readonly Herramienta[]
  /** Lo que dicen el tachado y el resaltado (por omisión, las de un texto cualquiera, sin el cuadro comparativo). */
  ayudas?: AyudasBarra
  /** Estilos de la caja y del texto (`& .ProseMirror …`) de quien lo monta. */
  sx?: SxProps<Theme>
  /** Un clic en el texto (abrir una cita, por ejemplo). */
  alClic?: (e: React.MouseEvent) => void
  /** Lo que va dentro de la caja, después del texto (diálogos propios). */
  children?: ReactNode
}) {
  const menuTabla = useMenuTabla()
  if (!editor) return null
  return (
    <Box sx={[
      {
        // `clip` y no `hidden`: recorta las esquinas sin volverse caja de desplazamiento, así la barra queda quieta arriba.
        border: editable ? '1px solid' : 0, borderColor: 'divider', borderRadius: '10px', bgcolor: PALETA.superficie, overflow: 'clip',
        '& .ProseMirror': { minHeight: editable ? 280 : 0, p: editable ? { xs: 1.5, sm: 2.5 } : 0 },
      },
      estiloContenido, estiloLectura,
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}>
      {editable && (
        <BarraFormato editor={editor} titulo={titulo} nivelTitulo={nivelTitulo} antes={antes} extras={extras} ocultar={ocultar} ayudas={ayudas}
          segunEsquema compacta tactil
          sx={{
            position: 'sticky', top: 'var(--alto-fijo, 0px)', zIndex: 4, px: 1, py: 0.5, rowGap: 0.5,
            bgcolor: PALETA.superficie, borderBottom: '1px solid', borderColor: 'divider',
          }} />
      )}
      <Box onClick={alClic} onContextMenu={editable ? menuTabla.abrir(editor) : undefined}><EditorContent editor={editor} /></Box>
      {editable && <MenuTabla estado={menuTabla.estado} alCerrar={menuTabla.cerrar} />}
      {children}
    </Box>
  )
}
