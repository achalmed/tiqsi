/**
 * MenuTabla — lo que se hace con una tabla del editor, en dos lugares que comparten las MISMAS acciones (2026-11-12):
 *  · `BarraTabla`: aparece en la barra del editor solo con el cursor dentro de una tabla (la interfaz sigue sencilla,
 *    como una tabla de Word): la dirección de la celda («E12»), la barra de fórmulas (=SUMA(E2:E9)) y seis menús
 *    (Tabla, Filas y columnas, Datos, Fórmulas, Formato, Página);
 *  · `MenuTabla`: el clic derecho (o la pulsación larga en el celular), con todo junto. Fuera de una tabla, el clic derecho
 *    con ratón abre el menú del texto (editor/MenuTexto.tsx, 2026-11-16): formato, alineación y sangría.
 * La manipulación directa (letras, números, arrastrar, anchos, rellenar) está en ManijasTabla.tsx. Los cálculos, en
 * extensiones/hoja.ts y formulas.ts; las órdenes, en extensiones/comandosTabla.ts.
 */
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import type { Editor } from '@tiptap/core'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import ListSubheader from '@mui/material/ListSubheader'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft'
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter'
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import FunctionsIcon from '@mui/icons-material/Functions'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import TuneIcon from '@mui/icons-material/Tune'
import BorderOuterIcon from '@mui/icons-material/BorderOuter'
import BorderHorizontalIcon from '@mui/icons-material/BorderHorizontal'
import BorderAllIcon from '@mui/icons-material/BorderAll'
import CheckIcon from '@mui/icons-material/Check'
import FilterListIcon from '@mui/icons-material/FilterList'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined'
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { copiarTabla, descargarExcel, descargarTexto, tablaCsv } from '../tabla'
import { CampoFuente } from '../editor/CampoFuente'
import { alinearTabla, type Alineacion, type AmbitoAlineacion } from './TablaAlineada'
import { columnasDe, revisar, sumaDeColumna, type Formato, type Hallazgo, type Mayusculas, type Sumar } from './hoja'
import { letra } from './formulas'
import { claveVista, planoDe, ponerFiltro, resaltarDuplicados } from './TablaHoja'
import {
  alternarNumeracion, alternarTotal, cambiarMayusculas, celdaActiva, datosDeTabla, duplicarFila, eliminarColumnas, eliminarDuplicados,
  eliminarFilas, eliminarFilasVacias, escribirEnCelda, insertarColumnas, insertarFilas, insertarSubtotal, insertarTablaDeFilas, irACelda,
  leerCsv, moverFila, ordenarPorColumna, ponerAtributosTabla, ponerFondo, ponerLineas, ponerPropiedadesColumna, ponerTipoDeFila,
  propiedadesColumna, rellenarSeleccion, repartirAnchos, tablaATexto, tablaDelCursor, tieneTotal, tipoDeFila,
} from './comandosTabla'
import { orientacionDe, orientacionEfectiva } from './orientacionTabla'
import { abreMenuTexto, accionesTexto, cursorAlClic } from '../editor/MenuTexto.tsx'

export type EstadoMenuTabla = { x: number; y: number; ed: Editor } | null

/** Estado y apertura del menú: `abrir(editor)` es el onContextMenu del área. */
export function useMenuTabla() {
  const [estado, setEstado] = useState<EstadoMenuTabla>(null)
  const abrir = (ed: Editor | null) => (e: React.MouseEvent) => {
    if (ed && !e.shiftKey) cursorAlClic(ed, e)
    if (!ed || (!ed.isActive('table') && !(ed.isEditable && abreMenuTexto(e)))) return
    e.preventDefault()
    setEstado({ x: e.clientX, y: e.clientY, ed })
  }
  return { estado, abrir, cerrar: () => setEstado(null) }
}

/** El menú junto al cursor (para abrirlo desde un botón, sin clic derecho). */
export function enElCursor(ed: Editor): EstadoMenuTabla {
  try {
    const c = ed.view.coordsAtPos(ed.state.selection.from)
    return { x: c.left, y: c.bottom + 4, ed }
  } catch {
    const r = ed.view.dom.getBoundingClientRect()
    return { x: r.left + 16, y: r.top + 16, ed }
  }
}

const NOMBRE_FORMATO: Record<Formato, string> = {
  '': 'Automático',
  texto: 'Texto o código (CUI, SNIP, RUC, DNI)',
  numero: 'Número (1,250.50)',
  moneda: 'Moneda (S/ 1,250.50)',
  porcentaje: 'Porcentaje (12.5 %)',
  fecha: 'Fecha (dd/mm/aaaa)',
}

/** Los fondos de celda, con el color que se ve en pantalla (en el PDF, el mismo, tenue). */
export const COLOR_FONDO: Record<string, string> = { gris: '#e6e6e6', amarillo: '#fff3bf', verde: '#d3f0d8', rojo: '#fbd5d5', azul: '#d6e6fa' }

// --- Los diálogos (uno por instancia del menú o de la barra) ---------------------------------------------------------
type Dialogo =
  | { tipo: 'cantidad'; accion: 'filas' | 'columnas' | 'quitarFilas' | 'quitarColumnas'; ed: Editor; n: string; donde: string }
  | { tipo: 'columna'; ed: Editor; encabezado: string; formato: Formato; sumar: Sumar; ancho: string; ahora: string }
  | { tipo: 'rotulo'; ed: Editor; titulo: string; fuente: string }
  | { tipo: 'filtro'; ed: Editor; tabla: number; col: number; texto: string; columnas: string[] }
  | { tipo: 'revisar'; ed: Editor; tabla: number; hallazgos: Hallazgo[] }
  | { tipo: 'formulas'; ed: Editor }

const TITULO_CANTIDAD = {
  filas: 'Insertar filas', columnas: 'Insertar columnas',
  quitarFilas: 'Eliminar filas desde la del cursor', quitarColumnas: 'Eliminar columnas desde la del cursor',
} as const

function DialogosTabla({ dialogo, setDialogo, avisar }: { dialogo: Dialogo | null; setDialogo: (d: Dialogo | null) => void; avisar: (t: string) => void }) {
  const cerrar = () => setDialogo(null)
  const cantidad = dialogo?.tipo === 'cantidad' ? dialogo : null
  const columna = dialogo?.tipo === 'columna' ? dialogo : null
  const rotulo = dialogo?.tipo === 'rotulo' ? dialogo : null
  const filtro = dialogo?.tipo === 'filtro' ? dialogo : null
  const revision = dialogo?.tipo === 'revisar' ? dialogo : null
  const aplicarCantidad = () => {
    if (!cantidad) return
    const n = Math.max(1, Math.min(200, parseInt(cantidad.n, 10) || 1))
    const { ed: e, accion, donde } = cantidad
    const r = accion === 'filas' ? insertarFilas(e, n, donde as 'arriba' | 'debajo')
      : accion === 'columnas' ? insertarColumnas(e, n, donde as 'izquierda' | 'derecha')
        : accion === 'quitarFilas' ? eliminarFilas(e, n) : eliminarColumnas(e, n)
    if (r) avisar(r)
    e.commands.focus()
    cerrar()
  }
  return (
    <>
      <Dialog open={Boolean(cantidad)} onClose={cerrar} fullWidth maxWidth="xs">
        <DialogTitle>{cantidad ? TITULO_CANTIDAD[cantidad.accion] : ''}</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth type="number" label="Cuántas" value={cantidad?.n ?? ''} sx={{ mt: 1 }}
            inputProps={{ min: 1, max: 200, inputMode: 'numeric' }}
            onChange={(e) => cantidad && setDialogo({ ...cantidad, n: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Enter') aplicarCantidad() }} />
          {(cantidad?.accion === 'filas' || cantidad?.accion === 'columnas') && (
            <ToggleButtonGroup exclusive size="small" fullWidth sx={{ mt: 2 }} value={cantidad.donde} onChange={(_e, v) => v && setDialogo({ ...cantidad, donde: v })}>
              {(cantidad.accion === 'filas' ? ['arriba', 'debajo'] : ['izquierda', 'derecha']).map((d) => (
                <ToggleButton key={d} value={d} sx={{ textTransform: 'none' }}>{({ arriba: 'Arriba', debajo: 'Debajo', izquierda: 'A la izquierda', derecha: 'A la derecha' } as Record<string, string>)[d]}</ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={cerrar}>Cancelar</Button>
          <Button variant="contained" color={cantidad?.accion.startsWith('quitar') ? 'error' : 'primary'} onClick={aplicarCantidad}>
            {cantidad?.accion.startsWith('quitar') ? 'Eliminar' : 'Insertar'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(columna)} onClose={cerrar} fullWidth maxWidth="sm">
        <DialogTitle>Columna{columna?.encabezado.trim() ? ` «${columna.encabezado.trim()}»` : ''}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Las cifras se suman en los subtotales y en la fila de total; los códigos y los años, no. Ahora esta columna {columna?.ahora}.
            {/(s\/|soles)/i.test(columna?.encabezado ?? '') && ' El encabezado ya dice «S/»: use Número; la moneda repite «S/» en cada fila y ensancha la columna.'}
          </Typography>
          <TextField select fullWidth SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} label="Formato" value={columna?.formato ?? ''} sx={{ mb: 2 }}
            onChange={(e) => columna && setDialogo({ ...columna, formato: e.target.value as Formato })}>
            {(Object.keys(NOMBRE_FORMATO) as Formato[]).map((f) => <MenuItem key={f} value={f}>{NOMBRE_FORMATO[f]}</MenuItem>)}
          </TextField>
          <TextField select fullWidth SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} label="Sumar en subtotales y total" value={columna?.sumar ?? ''} sx={{ mb: 2 }}
            onChange={(e) => columna && setDialogo({ ...columna, sumar: e.target.value as Sumar })}>
            <MenuItem value="">Automático: solo si son cifras y no códigos</MenuItem>
            <MenuItem value="si">Siempre</MenuItem>
            <MenuItem value="no">Nunca</MenuItem>
          </TextField>
          <TextField fullWidth type="number" label="Ancho (% del ancho de la tabla)" placeholder="Automático" value={columna?.ancho ?? ''}
            helperText="Vacío: el reparto de siempre. También puede arrastrar el borde de la letra de la columna."
            inputProps={{ min: 3, max: 90, inputMode: 'numeric' }}
            onChange={(e) => columna && setDialogo({ ...columna, ancho: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={cerrar}>Cancelar</Button>
          <Button variant="contained" onClick={() => {
            if (columna) {
              const ancho = parseInt(columna.ancho, 10)
              const r = ponerPropiedadesColumna(columna.ed, { formato: columna.formato, sumar: columna.sumar, ancho: Number.isFinite(ancho) && ancho > 0 ? ancho : null })
              if (r) avisar(r)
              columna.ed.commands.focus()
            }
            cerrar()
          }}>Guardar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(rotulo)} onClose={cerrar} fullWidth maxWidth="sm">
        <DialogTitle>Título y fuente del cuadro</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>En el PDF sale «CUADRO — N° n», con el título encima de la tabla y la fuente debajo.</Typography>
          <TextField autoFocus fullWidth label="Título" placeholder="Pérdidas agropecuarias por distrito, 2026" value={rotulo?.titulo ?? ''} onChange={(e) => rotulo && setDialogo({ ...rotulo, titulo: e.target.value })} sx={{ mb: 2 }} />
          {/* La fuente, guiada a APA 7 (2026-11-16): el ejemplo, la forma y un aviso tenue que no impide guardar. */}
          <CampoFuente valor={rotulo?.fuente ?? ''} alCambiar={(fuente) => rotulo && setDialogo({ ...rotulo, fuente })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={cerrar}>Cancelar</Button>
          <Button variant="contained" onClick={() => {
            if (rotulo) rotulo.ed.chain().focus().updateAttributes('table', { titulo: rotulo.titulo.trim(), fuente: rotulo.fuente.trim() }).run()
            cerrar()
          }}>Guardar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(filtro)} onClose={cerrar} fullWidth maxWidth="xs">
        <DialogTitle>Filtrar la tabla</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Solo en pantalla: esconde las filas cuya celda no contiene el texto. El PDF lleva todas.</Typography>
          <TextField select fullWidth label="Columna" value={filtro?.col ?? 0} sx={{ mb: 2 }} onChange={(e) => filtro && setDialogo({ ...filtro, col: Number(e.target.value) })}>
            {filtro?.columnas.map((n, j) => <MenuItem key={j} value={j}>{letra(j)} · {n || '(sin encabezado)'}</MenuItem>)}
          </TextField>
          <TextField autoFocus fullWidth label="Contiene" value={filtro?.texto ?? ''} onChange={(e) => filtro && setDialogo({ ...filtro, texto: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Enter' && filtro) { ponerFiltro(filtro.ed, filtro.tabla, filtro.col, filtro.texto); cerrar() } }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={cerrar}>Cancelar</Button>
          <Button variant="contained" onClick={() => { if (filtro) ponerFiltro(filtro.ed, filtro.tabla, filtro.col, filtro.texto); cerrar() }}>Filtrar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(revision)} onClose={cerrar} fullWidth maxWidth="sm">
        <DialogTitle>Revisar la tabla</DialogTitle>
        <DialogContent>
          {revision && !revision.hallazgos.length && <Typography variant="body2">Nada que observar: sin códigos repetidos, celdas vacías, texto entre cifras ni fórmulas con error.</Typography>}
          {revision && revision.hallazgos.length > 0 && (
            <List dense disablePadding>
              {revision.hallazgos.map((h, k) => (
                <ListItemButton key={k} onClick={() => { irACelda(revision.ed, revision.tabla, h.fila, h.col); cerrar() }}>
                  <ListItemText primary={h.mensaje} secondary={`${letra(h.col)}${h.fila + 1} · ${({ repetido: 'repetido', vacio: 'vacía', texto: 'texto entre cifras', error: 'error' } as Record<string, string>)[h.tipo]}`} />
                </ListItemButton>
              ))}
            </List>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={dialogo?.tipo === 'formulas'} onClose={cerrar} fullWidth maxWidth="sm">
        <DialogTitle>Fórmulas</DialogTitle>
        <DialogContent>
          <Typography variant="body2" component="div" sx={{ '& code': { bgcolor: 'action.hover', px: 0.5, borderRadius: 0.5 } }}>
            Escriba en una celda (o en la barra de fórmulas) algo que empiece con <code>=</code>. Las columnas son letras (A, B, C…) y
            las filas, números (1, 2, 3…), como se ven alrededor de la tabla.
            <ul>
              <li><code>=SUMA(E2:E20)</code>, <code>=PROMEDIO(…)</code>, <code>=CONTAR(…)</code>, <code>=MAX(…)</code>, <code>=MIN(…)</code></li>
              <li><code>=C2*D2</code>, <code>=(B2-C2)/C2*100</code>: operaciones entre celdas</li>
              <li><code>=SUMA(E:E)</code>: toda la columna (sus filas de datos)</li>
              <li><code>=D2/D$34*100</code>: con <code>$</code>, la referencia no se corre al rellenar</li>
              <li><code>=REDONDEAR(D2/3; 2)</code>, <code>=SI(E2&gt;1000000; "Mayor"; "Menor")</code></li>
            </ul>
            El resultado queda escrito en la celda y sale así al PDF y al Word. Al insertar o eliminar filas, las referencias se corren
            solas. Si escribe otra cosa encima, la celda deja de ser fórmula.
          </Typography>
        </DialogContent>
        <DialogActions><Button onClick={cerrar}>Entendido</Button></DialogActions>
      </Dialog>
    </>
  )
}

// --- Las acciones, en grupos (los mismos en el menú y en la barra) ---------------------------------------------------
type Item = { texto: string; accion: () => void; icono?: ReactNode; marcado?: boolean; deshabilitado?: boolean; peligro?: boolean; fila?: ReactNode }
type Grupo = { titulo: string; items: Item[] }

function acciones(ed: Editor | null, avisar: (t: string) => void, setDialogo: (d: Dialogo | null) => void, despues: () => void, importar: () => void): Grupo[] {
  if (!ed || ed.isDestroyed) return []
  const t = tablaDelCursor(ed)
  if (!t) return []
  const hacer = (f: (e: Editor) => string | null | void) => () => { const r = f(ed); if (typeof r === 'string') avisar(r); ed.commands.focus(); despues() }
  const abrir = (d: Dialogo) => () => { setDialogo(d); despues() }
  const numerada = Boolean(t.table.attrs.numerar)
  const conTotal = tieneTotal(t.table)
  const lineas = String(t.table.attrs.lineas ?? '')
  const estilo = String(t.table.attrs.estilo ?? '')
  const orientacion = orientacionDe(t.table)
  const filaEspecial = tipoDeFila(ed)
  const vista = claveVista.getState(ed.state)
  const filtrada = vista?.filtro?.tabla === t.pos
  const repetidos = vista?.duplicados?.tabla === t.pos && vista.duplicados.col === t.left
  let encabezado = t.table.firstChild!.childCount > 0
  t.table.firstChild!.forEach((c) => { if (c.type.name !== 'tableHeader') encabezado = false })
  const nombresColumnas = () => { const d = datosDeTabla(ed); return d ? d.cabecera : [] }
  const celda = celdaActiva(ed)
  const autoFormula = (fn: string) => () => {
    if (!celda) return
    // El rango: las filas de datos de la columna, encima de la celda (desde el encabezado o el subtotal anterior).
    let a = celda.fila - 1
    while (a > 0 && !t.table.child(a - 1).attrs.tipo && !(a - 1 === 0 && encabezado)) a--
    if (a < (encabezado ? 1 : 0) || a >= celda.fila) { avisar('Ponga el cursor debajo de las cifras que quiere calcular.'); despues(); return }
    escribirEnCelda(ed, celda.pos, `=${fn}(${letra(celda.col)}${a + 1}:${letra(celda.col)}${celda.fila})`)
    despues()
  }
  const alinear = (ambito: AmbitoAlineacion, align: Alineacion) => () => { alinearTabla(ed, ambito, align); despues() }
  const fila = (contenido: ReactNode): Item => ({ texto: '', accion: () => undefined, fila: contenido })
  const botonIcono = (titulo: string, icono: ReactNode, accion: () => void, activo = false) => (
    <Tooltip key={titulo} title={titulo} disableInteractive><IconButton size="small" color={activo ? 'primary' : 'default'} onClick={accion} aria-label={titulo}>{icono}</IconButton></Tooltip>
  )
  const botonTexto = (titulo: string, texto: string, accion: () => void) => (
    <Tooltip key={titulo} title={titulo} disableInteractive><Button size="small" onClick={accion} sx={{ minWidth: 0, px: 0.75, textTransform: 'none' }}>{texto}</Button></Tooltip>
  )
  return [
    { titulo: 'Tabla', items: [
      { texto: 'Numerar filas', icono: <FormatListNumberedIcon fontSize="small" />, marcado: numerada, accion: hacer(alternarNumeracion) },
      { texto: 'Fila de total', icono: <FunctionsIcon fontSize="small" />, marcado: conTotal, accion: hacer(alternarTotal) },
      { texto: 'Primera fila como encabezado', marcado: encabezado, accion: hacer((e) => { e.chain().focus().toggleHeaderRow().run() }) },
      { texto: 'Combinar celdas seleccionadas', deshabilitado: !ed.can().mergeCells(), accion: hacer((e) => { e.chain().focus().mergeCells().run() }) },
      { texto: 'Dividir celda', deshabilitado: !ed.can().splitCell(), accion: hacer((e) => { e.chain().focus().splitCell().run() }) },
      { texto: 'Título y fuente del cuadro…', accion: abrir({ tipo: 'rotulo', ed, titulo: String(t.table.attrs.titulo || ''), fuente: String(t.table.attrs.fuente || '') }) },
      { texto: 'Convertir la tabla en texto', accion: hacer(tablaATexto) },
      { texto: 'Eliminar tabla', peligro: true, accion: hacer((e) => { e.chain().focus().deleteTable().run() }) },
    ] },
    { titulo: 'Filas y columnas', items: [
      { texto: 'Insertar fila arriba', accion: hacer((e) => insertarFilas(e, 1, 'arriba')) },
      { texto: 'Insertar fila debajo', accion: hacer((e) => insertarFilas(e, 1, 'debajo')) },
      { texto: 'Insertar varias filas…', accion: abrir({ tipo: 'cantidad', accion: 'filas', ed, n: '5', donde: 'debajo' }) },
      { texto: 'Duplicar fila', icono: <ContentCopyIcon fontSize="small" />, accion: hacer(duplicarFila) },
      fila(<><ListItemText inset sx={{ mr: 1 }}>Mover fila</ListItemText>{botonIcono('Subir la fila', <ArrowUpwardIcon fontSize="small" />, () => { const r = moverFila(ed, -1); if (r) avisar(r) })}{botonIcono('Bajar la fila', <ArrowDownwardIcon fontSize="small" />, () => { const r = moverFila(ed, 1); if (r) avisar(r) })}</>),
      filaEspecial
        ? { texto: filaEspecial === 'total' ? 'Volver la fila de total una fila normal' : 'Volver el subtotal una fila normal', accion: hacer((e) => ponerTipoDeFila(e, '')) }
        : { texto: 'Subtotal debajo de esta fila', accion: hacer(insertarSubtotal) },
      { texto: 'Eliminar fila', peligro: true, accion: hacer((e) => eliminarFilas(e, 1)) },
      { texto: 'Eliminar varias filas…', peligro: true, accion: abrir({ tipo: 'cantidad', accion: 'quitarFilas', ed, n: '2', donde: '' }) },
      { texto: 'Eliminar filas vacías', peligro: true, accion: hacer(eliminarFilasVacias) },
      { texto: 'Insertar columna a la izquierda', accion: hacer((e) => insertarColumnas(e, 1, 'izquierda')) },
      { texto: 'Insertar columna a la derecha', accion: hacer((e) => insertarColumnas(e, 1, 'derecha')) },
      { texto: 'Insertar varias columnas…', accion: abrir({ tipo: 'cantidad', accion: 'columnas', ed, n: '2', donde: 'derecha' }) },
      { texto: 'Eliminar columna', peligro: true, accion: hacer((e) => eliminarColumnas(e, 1)) },
      { texto: 'Eliminar varias columnas…', peligro: true, accion: abrir({ tipo: 'cantidad', accion: 'quitarColumnas', ed, n: '2', donde: '' }) },
      { texto: 'Ajustar anchos al contenido', marcado: t.table.attrs.anchos === 'contenido', accion: hacer((e) => repartirAnchos(e, 'contenido')) },
      { texto: 'Distribuir columnas por igual', accion: hacer((e) => repartirAnchos(e, 'iguales')) },
    ] },
    { titulo: 'Datos', items: [
      { texto: 'Ordenar de menor a mayor (A → Z)', icono: <ArrowDownwardIcon fontSize="small" />, accion: hacer((e) => ordenarPorColumna(e, true)) },
      { texto: 'Ordenar de mayor a menor (Z → A)', icono: <ArrowUpwardIcon fontSize="small" />, accion: hacer((e) => ordenarPorColumna(e, false)) },
      filtrada
        ? { texto: 'Quitar el filtro', icono: <FilterListIcon fontSize="small" />, marcado: true, accion: () => { ponerFiltro(ed, t.pos, 0, ''); despues() } }
        : { texto: 'Filtrar…', icono: <FilterListIcon fontSize="small" />, accion: abrir({ tipo: 'filtro', ed, tabla: t.pos, col: t.left, texto: '', columnas: nombresColumnas() }) },
      { texto: 'Resaltar repetidos de esta columna', marcado: repetidos, accion: () => { resaltarDuplicados(ed, t.pos, repetidos ? null : t.left); despues() } },
      { texto: 'Eliminar filas repetidas (por esta columna)', peligro: true, accion: hacer(eliminarDuplicados) },
      { texto: 'Revisar la tabla…', icono: <FactCheckOutlinedIcon fontSize="small" />, accion: abrir({ tipo: 'revisar', ed, tabla: t.pos, hallazgos: revisar(planoDe(t.table, t.pos).plano) }) },
      { texto: 'Rellenar hacia abajo (selección)', accion: hacer(rellenarSeleccion) },
      { texto: 'Importar CSV…', icono: <FileUploadOutlinedIcon fontSize="small" />, accion: () => { importar(); despues() } },
      { texto: 'Descargar en Excel', icono: <FileDownloadOutlinedIcon fontSize="small" />, accion: () => {
        const d = datosDeTabla(ed)
        if (d) descargarExcel({ nombre: (d.titulo || 'cuadro').slice(0, 60), titulo: d.titulo || 'Cuadro', cabecera: d.cabecera, filas: d.filas }).catch((e: Error) => avisar(e.message))
        despues()
      } },
      { texto: 'Descargar en CSV', accion: () => { const d = datosDeTabla(ed); if (d) descargarTexto(`${(d.titulo || 'cuadro').slice(0, 60)}.csv`, tablaCsv({ nombre: 'cuadro', cabecera: d.cabecera, filas: d.filas }), 'text/csv'); despues() } },
      { texto: 'Copiar para Excel o Word', icono: <ContentCopyIcon fontSize="small" />, accion: () => { const d = datosDeTabla(ed); if (d) void copiarTabla({ nombre: 'cuadro', cabecera: d.cabecera, filas: d.filas }).then(() => avisar('Copiada: péguela en Excel, Calc o Word.')); despues() } },
    ] },
    { titulo: 'Fórmulas', items: [
      { texto: 'Suma de las cifras de encima', icono: <FunctionsIcon fontSize="small" />, accion: autoFormula('SUMA') },
      { texto: 'Promedio', accion: autoFormula('PROMEDIO') },
      { texto: 'Contar', accion: autoFormula('CONTAR') },
      { texto: 'Máximo', accion: autoFormula('MAX') },
      { texto: 'Mínimo', accion: autoFormula('MIN') },
      { texto: 'Cómo escribir fórmulas…', accion: abrir({ tipo: 'formulas', ed }) },
    ] },
    { titulo: 'Formato', items: [
      { texto: 'Formato, suma y ancho de la columna…', icono: <TuneIcon fontSize="small" />, accion: () => {
        const p = propiedadesColumna(ed)
        if (p) {
          const { plano } = planoDe(t.table, t.pos)
          const suma = sumaDeColumna(plano, p.columna, columnasDe(plano.filas))
          setDialogo({ tipo: 'columna', ed, encabezado: p.encabezado, formato: p.formato, sumar: p.sumar, ancho: p.ancho ? String(p.ancho) : '', ahora: suma.sumar ? 'se suma' : 'no se suma' })
        }
        despues()
      } },
      ...(['celda', 'fila', 'columna', 'tabla'] as AmbitoAlineacion[]).map((ambito) => fila(<>
        <ListItemText inset sx={{ mr: 1, '&::first-letter': { textTransform: 'uppercase' } }}>Alinear {ambito}</ListItemText>
        {botonIcono(`Alinear ${ambito} a la izquierda`, <FormatAlignLeftIcon fontSize="small" />, alinear(ambito, 'left'))}
        {botonIcono(`Centrar ${ambito}`, <FormatAlignCenterIcon fontSize="small" />, alinear(ambito, 'center'))}
        {botonIcono(`Alinear ${ambito} a la derecha`, <FormatAlignRightIcon fontSize="small" />, alinear(ambito, 'right'))}
      </>)),
      fila(<>
        <ListItemText inset sx={{ mr: 1 }}>Fondo</ListItemText>
        {Object.entries(COLOR_FONDO).map(([nombre, color]) => (
          <Tooltip key={nombre} title={`Fondo ${nombre}`} disableInteractive>
            <IconButton size="small" aria-label={`Fondo ${nombre}`} onClick={() => { ponerFondo(ed, nombre); despues() }}>
              <Box sx={{ width: 16, height: 16, borderRadius: 0.5, bgcolor: color, border: '1px solid', borderColor: 'divider' }} />
            </IconButton>
          </Tooltip>
        ))}
        {botonTexto('Quitar el fondo', 'Sin', () => { ponerFondo(ed, ''); despues() })}
      </>),
      fila(<Box sx={{ display: 'flex', flexWrap: 'wrap', pl: 5 }}>
        {([['mayusculas', 'MAYÚSCULAS'], ['minusculas', 'minúsculas'], ['oracion', 'Oración'], ['titulo', 'Título']] as [Mayusculas, string][]).map(([m, texto]) =>
          botonTexto(`Texto de la selección (o de la celda) en ${texto}`, texto, () => { const r = cambiarMayusculas(ed, m); if (r) avisar(r); despues() }))}
      </Box>),
    ] },
    { titulo: 'Página', items: [
      fila(<>
        <ListItemText inset sx={{ mr: 1 }}>Líneas</ListItemText>
        {botonIcono('Las de siempre: arriba, bajo el encabezado y abajo', <BorderOuterIcon fontSize="small" />, () => { ponerLineas(ed, ''); despues() }, lineas === '')}
        {botonIcono('Una línea fina entre fila y fila', <BorderHorizontalIcon fontSize="small" />, () => { ponerLineas(ed, 'filas'); despues() }, lineas === 'filas')}
        {botonIcono('Cuadrícula: todas las líneas', <BorderAllIcon fontSize="small" />, () => { ponerLineas(ed, 'cuadricula'); despues() }, lineas === 'cuadricula')}
      </>),
      { texto: 'Estilo institucional (sin fondos)', marcado: estilo === '', accion: hacer((e) => ponerAtributosTabla(e, { estilo: '' })) },
      { texto: 'Filas alternas con fondo tenue', marcado: estilo === 'cebra', accion: hacer((e) => ponerAtributosTabla(e, { estilo: 'cebra' })) },
      { texto: 'Encabezado con fondo', marcado: estilo === 'realce', accion: hacer((e) => ponerAtributosTabla(e, { estilo: 'realce' })) },
      { texto: 'Encabezado con fondo y filas alternas', marcado: estilo === 'completo', accion: hacer((e) => ponerAtributosTabla(e, { estilo: 'completo' })) },
      { texto: 'Como en Consolidados: cabecera gris y líneas finas', marcado: estilo === 'datos', accion: hacer((e) => ponerAtributosTabla(e, { estilo: 'datos' })) },
      { texto: 'Centrar el texto de arriba abajo', marcado: t.table.attrs.vertical === 'centro', accion: hacer((e) => ponerAtributosTabla(e, { vertical: t.table.attrs.vertical === 'centro' ? '' : 'centro' })) },
      // La orientación de la página del cuadro (2026-12-02): automática, horizontal o vertical. En automática se ve qué
      // decidió la medida del contenido, que es la misma del PDF (orientacionTabla.ts). Va en el menú y no en un aviso
      // sobre el texto: los controles no ocupan sitio (Edison, 2026-12-02).
      { texto: `Orientación automática: ahora sale ${orientacionEfectiva(t.table) === 'horizontal' ? 'horizontal' : 'vertical'}`,
        marcado: orientacion === '', accion: hacer((e) => ponerAtributosTabla(e, { orientacion: '', horizontal: false })) },
      { texto: 'Siempre en una página horizontal', marcado: orientacion === 'horizontal',
        accion: hacer((e) => ponerAtributosTabla(e, { orientacion: 'horizontal', horizontal: false })) },
      { texto: 'Siempre en una página vertical', marcado: orientacion === 'vertical',
        accion: hacer((e) => ponerAtributosTabla(e, { orientacion: 'vertical', horizontal: false })) },
      { texto: encabezado ? 'El encabezado se repite en cada página' : 'Con encabezado, se repite en cada página', marcado: encabezado, deshabilitado: true, accion: () => undefined },
    ] },
  ]
}

function Items({ items }: { items: Item[] }) {
  return (
    <>
      {items.map((it, k) => it.fila
        ? <MenuItem key={k} dense disableRipple sx={{ cursor: 'default', py: 0 }}>{it.fila}</MenuItem>
        : (
          <MenuItem key={k} dense disabled={it.deshabilitado} onClick={it.accion} sx={it.peligro ? { color: 'error.main' } : undefined}>
            {it.icono && <ListItemIcon>{it.icono}</ListItemIcon>}
            <ListItemText inset={!it.icono}>{it.texto}</ListItemText>
            {it.marcado && <CheckIcon fontSize="small" sx={{ ml: 2, color: 'primary.main' }} />}
          </MenuItem>
        ))}
    </>
  )
}

/** Abre un archivo CSV y lo inserta como tabla (después de la tabla del cursor, si lo hay). */
function useImportarCsv(ed: Editor | null, avisar: (t: string) => void) {
  const entrada = useRef<HTMLInputElement | null>(null)
  const elegir = () => entrada.current?.click()
  const input = (
    <input ref={entrada} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={async (e) => {
      const archivo = e.target.files?.[0]
      e.target.value = ''
      if (!archivo || !ed) return
      const filas = leerCsv(await archivo.text())
      const t = tablaDelCursor(ed)
      if (t) ed.chain().focus().setTextSelection(t.pos + t.table.nodeSize).run()
      const r = insertarTablaDeFilas(ed, filas)
      avisar(r ?? `Tabla importada: ${filas.length} filas.`)
    }} />
  )
  return { elegir, input }
}

function Aviso({ texto, alCerrar }: { texto: string; alCerrar: () => void }) {
  return (
    <Snackbar open={Boolean(texto)} autoHideDuration={5000} onClose={alCerrar} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert severity="info" onClose={alCerrar} sx={{ width: '100%' }}>{texto}</Alert>
    </Snackbar>
  )
}

/** El menú del clic derecho: todos los grupos, con su título. */
export function MenuTabla({ estado, alCerrar }: { estado: EstadoMenuTabla; alCerrar: () => void }) {
  const [dialogo, setDialogo] = useState<Dialogo | null>(null)
  const [aviso, setAviso] = useState('')
  const importar = useImportarCsv(estado?.ed ?? null, setAviso)
  const deTabla = estado ? acciones(estado.ed, setAviso, setDialogo, alCerrar, importar.elegir) : []
  const grupos = deTabla.length || !estado ? deTabla : accionesTexto(estado.ed, alCerrar)
  return (
    <>
      <Menu open={estado !== null && grupos.length > 0} onClose={alCerrar} anchorReference="anchorPosition"
        anchorPosition={estado ? { top: estado.y, left: estado.x } : undefined}
        slotProps={{ paper: { sx: { maxHeight: 'min(80dvh, 640px)', maxWidth: 'calc(100vw - 16px)' } } }}>
        {grupos.flatMap((g) => [
          <ListSubheader key={`t-${g.titulo}`} sx={{ lineHeight: '32px', bgcolor: 'background.paper' }}>{g.titulo}</ListSubheader>,
          <Items key={`i-${g.titulo}`} items={g.items} />,
        ])}
      </Menu>
      <DialogosTabla dialogo={dialogo} setDialogo={setDialogo} avisar={setAviso} />
      {importar.input}
      <Aviso texto={aviso} alCerrar={() => setAviso('')} />
    </>
  )
}

/** La celda del cursor para la barra de fórmulas (se rehace en cada cambio del editor). */
function useCeldaActiva(ed: Editor | null) {
  const [, refrescar] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (!ed) return
    ed.on('transaction', refrescar)
    return () => { ed.off('transaction', refrescar) }
  }, [ed])
  return ed && !ed.isDestroyed ? celdaActiva(ed) : null
}

/** La barra de la tabla: solo con el cursor dentro de una. Dirección, barra de fórmulas y los menús por grupo. */
export function BarraTabla({ editor }: { editor: Editor | null }) {
  const celda = useCeldaActiva(editor)
  const [dialogo, setDialogo] = useState<Dialogo | null>(null)
  const [aviso, setAviso] = useState('')
  const [abierto, setAbierto] = useState<{ ancla: HTMLElement; titulo: string } | null>(null)
  const [valor, setValor] = useState('')
  const [editando, setEditando] = useState(false)
  const importar = useImportarCsv(editor, setAviso)
  const clave = celda ? `${celda.pos}:${celda.contenido}` : ''
  useEffect(() => { if (!editando) setValor(celda?.contenido ?? '') }, [clave, editando]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!editor || !celda || !editor.isEditable) return (<><DialogosTabla dialogo={dialogo} setDialogo={setDialogo} avisar={setAviso} /><Aviso texto={aviso} alCerrar={() => setAviso('')} /></>)
  const grupos = acciones(editor, setAviso, setDialogo, () => setAbierto(null), importar.elegir)
  const vista = claveVista.getState(editor.state)
  const filtro = vista?.filtro && vista.filtro.tabla === celda.tabla ? vista.filtro : null
  const confirmar = () => {
    setEditando(false)
    if (valor !== celda.contenido) escribirEnCelda(editor, celda.pos, valor)
    editor.commands.focus()
  }
  const grupo = grupos.find((g) => g.titulo === abierto?.titulo)
  return (
    <Box sx={{ flexBasis: '100%', display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', mt: 0.5, pt: 0.5, borderTop: '1px solid', borderColor: 'divider' }}>
      <Typography variant="caption" sx={{ fontFamily: 'monospace', minWidth: 34, textAlign: 'center', color: 'text.secondary' }} title="La celda del cursor (columna y fila)">
        {letra(celda.col)}{celda.fila + 1}
      </Typography>
      <TextField size="small" value={valor} placeholder="Texto o fórmula (=SUMA(E2:E9))"
        sx={{ flex: '1 1 180px', minWidth: 140, '& input': { fontFamily: celda.formula || valor.startsWith('=') ? 'monospace' : undefined, py: 0.5 } }}
        InputProps={{ startAdornment: <InputAdornment position="start"><Typography variant="caption" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>fx</Typography></InputAdornment> }}
        onFocus={() => setEditando(true)}
        onChange={(e) => setValor(e.target.value)}
        onBlur={() => { if (editando) confirmar() }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); confirmar() }
          if (e.key === 'Escape') { setEditando(false); setValor(celda.contenido); editor.commands.focus() }
        }} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
        {grupos.map((g) => (
          <Button key={g.titulo} size="small" endIcon={<ExpandMoreIcon fontSize="small" />} onClick={(e) => setAbierto({ ancla: e.currentTarget, titulo: g.titulo })}
            sx={{ textTransform: 'none', px: 0.75, minWidth: 0, color: 'text.primary', whiteSpace: 'nowrap' }}>{g.titulo}</Button>
        ))}
      </Box>
      {filtro && (
        <Box sx={{ flexBasis: '100%', display: 'flex', alignItems: 'center', gap: 1 }}>
          <FilterListIcon fontSize="small" color="primary" />
          <Typography variant="caption" color="text.secondary">Filtro en pantalla: columna {letra(filtro.col)} contiene «{filtro.texto}». El PDF lleva todas las filas.</Typography>
          <Button size="small" onClick={() => ponerFiltro(editor, filtro.tabla, 0, '')}>Quitar</Button>
        </Box>
      )}
      <Menu anchorEl={abierto?.ancla} open={Boolean(abierto && grupo)} onClose={() => setAbierto(null)}
        slotProps={{ paper: { sx: { maxHeight: 'min(80dvh, 640px)', maxWidth: 'calc(100vw - 16px)' } } }}>
        {grupo && <Items items={grupo.items} />}
        {grupo?.titulo === 'Tabla' && <Divider />}
        {grupo?.titulo === 'Tabla' && <MenuItem dense disabled><ListItemText inset><Typography variant="caption">También: clic derecho sobre la tabla</Typography></ListItemText></MenuItem>}
      </Menu>
      <DialogosTabla dialogo={dialogo} setDialogo={setDialogo} avisar={setAviso} />
      {importar.input}
      <Aviso texto={aviso} alCerrar={() => setAviso('')} />
    </Box>
  )
}
