/**
 * LAS NOTAS ADHESIVAS, UNA SOLA PIEZA PARA TODOS LOS MÓDULOS (2026-12-13, pedido de Edison: apuntes rápidos pegados a
 * un contacto, una institución, un recibido, un documento o una hoja, sin tocar el registro).
 *
 *   <NotasAdhesivas entidad="persona:5" />                    la franja de notas de una ficha
 *   <NotasAdhesivas entidad="doc:12" variante="icono" />      un icono con su número, para una barra de acciones
 *
 * `entidad` es la clave del mapa del registro («persona:5», «inst:4», «entrada:7», «doc:12», «hoja:3», «tarea:9»,
 * «evento:8», «pl:3»). Las guarda el ANFITRIÓN por sus servicios `adhesivas.listar`, `adhesivas.guardar`,
 * `adhesivas.archivar` y `adhesivas.eliminar` (Qillqa: backend/app/api/adhesivas.py); sin ellos (un módulo que corre
 * solo) o si el anfitrión aún no las ofrece, la pieza no pinta nada y no da errores.
 *
 * Cómo se ve: papel pastel con borde fino (nunca una franja de color a un lado), el texto a 13 px y una línea tenue con
 * quién la escribió, cuándo y para quién es. Una nota nace «solo para mí»; compartirla la deja ver al despacho. Se
 * escribe en el mismo sitio (sin ventana): seis papeles para elegir, «Compartida con el despacho», «Fijada arriba» y
 * «Recordar el…». «Archivar» la quita de la vista: se devuelve o se elimina desde «Archivadas». Sin pastillas ni plegables.
 * Lo puro (tonos, fechas, la línea) está en `adhesivasPuras.ts`.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import Badge from '@mui/material/Badge'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useTheme, type SxProps, type Theme } from '@mui/material/styles'
import { ErrorApi, avisar, confirmar, servicio } from './index'
import {
  COLORES, EVENTO, MAX_TEXTO, NOMBRE_COLOR, aCampoFecha, deCampoFecha, lineaDe, ordenar, restante, tonoDe,
  type ColorNota, type NotaAdhesiva, type Tono,
} from './adhesivasPuras'

export type { ColorNota, NotaAdhesiva } from './adhesivasPuras'

interface Lista { puede_escribir: boolean; notas: NotaAdhesiva[]; archivadas: number }
type Listar = (entidad: string, archivadas?: boolean) => Promise<Lista>
type Guardar = (n: { id?: number; version?: number; entidad?: string; rotulo?: string; texto?: string; color?: string; compartida?: boolean
  fijada?: boolean; aviso_en?: string | null }) => Promise<NotaAdhesiva>
type Archivar = (id: number, devolver?: boolean) => Promise<NotaAdhesiva>
type Eliminar = (id: number) => Promise<unknown>

interface Borrador { texto: string; color: ColorNota; compartida: boolean; fijada: boolean; aviso: string }
const EN_BLANCO: Borrador = { texto: '', color: 'amarillo', compartida: false, fijada: false, aviso: '' }

// Medidas de la escala común (11, 12, 13, 14 px; rejilla de 4 px; radios 6 y 8; objetivos de 24 y 44 px). Se fijan aquí
// porque la pieza la monta también la ventana suelta de un módulo, que no trae los ajustes del tema de Qillqa.
const LETRA = { nota: 13, linea: 12 } as const
const ACCION = { fontSize: LETRA.nota, fontWeight: 400, textTransform: 'none', color: 'text.secondary', minHeight: { xs: 44, sm: 32 }, px: 1 } as const

const mensaje = (e: unknown) => (e instanceof Error ? e.message : 'No se pudo guardar la nota.')

function IconoNota() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 4h14a1 1 0 0 1 1 1v9l-6 6H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
      <path d="M20 14h-5a1 1 0 0 0-1 1v5" />
    </svg>
  )
}

function IconoMas() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
      <circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" />
    </svg>
  )
}

/** Las notas de un registro, con lo que la cuenta puede hacer. `apagada`: el anfitrión no las ofrece (o falló). */
function useNotas(entidad: string) {
  const listar = servicio<Listar>('adhesivas.listar')
  const [estado, setEstado] = useState<'cargando' | 'lista' | 'apagada'>(listar ? 'cargando' : 'apagada')
  const [datos, setDatos] = useState<Lista>({ puede_escribir: false, notas: [], archivadas: 0 })
  const [quitadas, setQuitadas] = useState<NotaAdhesiva[] | null>(null)   // null: la lista de archivadas está cerrada
  const pedido = useRef(0)

  const recargar = useCallback((conArchivadas = false) => {
    if (!listar || !entidad) return
    const turno = ++pedido.current
    listar(entidad).then((r) => {
      if (turno !== pedido.current) return
      setDatos({ puede_escribir: Boolean(r.puede_escribir), notas: r.notas || [], archivadas: r.archivadas || 0 })
      setEstado('lista')
      if (conArchivadas && r.archivadas) listar(entidad, true).then((a) => { if (turno === pedido.current) setQuitadas(a.notas || []) }).catch(() => {})
      else if (!r.archivadas) setQuitadas(null)
    }).catch(() => { if (turno === pedido.current) setEstado((e) => (e === 'lista' ? e : 'apagada')) })
  }, [listar, entidad])

  useEffect(() => {
    setEstado(listar ? 'cargando' : 'apagada')
    setDatos({ puede_escribir: false, notas: [], archivadas: 0 })
    setQuitadas(null)
    recargar()
  }, [listar, entidad, recargar])

  return { estado, datos, quitadas, setQuitadas, recargar }
}

/** Avisa a las demás piezas de la pantalla (el icono de la barra y la franja de la misma ficha) de que algo cambió. */
const difundir = (entidad: string, origen: object) => window.dispatchEvent(new CustomEvent(EVENTO, { detail: { entidad, origen } }))

function Papel({ tono, children, sx }: { tono: Tono; children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Box sx={[{ bgcolor: tono.fondo, color: tono.texto, border: `1px solid ${tono.borde}`, borderRadius: '8px', px: 1.5, py: 1, minWidth: 0 },
      ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}>
      {children}
    </Box>
  )
}

function Editor({ inicial, modo, guardando, alGuardar, alCancelar }: {
  inicial: Borrador
  modo: 'light' | 'dark'
  guardando: boolean
  alGuardar: (b: Borrador) => void
  alCancelar: () => void
}) {
  const [b, setB] = useState<Borrador>(inicial)
  const tono = tonoDe(b.color, modo)
  const sobra = b.texto.trim().length > MAX_TEXTO
  const vacia = !b.texto.trim()
  const queda = restante(b.texto.trim())
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); alCancelar() }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !vacia && !sobra && !guardando) { e.preventDefault(); alGuardar(b) }
  }
  return (
    <Box onKeyDown={teclas} sx={{ gridColumn: '1 / -1', minWidth: 0 }}>
      <Papel tono={tono}>
        <InputBase multiline fullWidth autoFocus minRows={2} maxRows={12} value={b.texto} placeholder="Escribe la nota"
          onChange={(e) => setB({ ...b, texto: e.target.value })} inputProps={{ 'aria-label': 'Texto de la nota', maxLength: MAX_TEXTO + 200 }}
          sx={{ fontSize: LETRA.nota, lineHeight: 1.45, color: 'inherit', p: 0, '& textarea::placeholder': { color: tono.tenue, opacity: 1 } }} />
        {queda && <Typography sx={{ fontSize: LETRA.linea, color: sobra ? 'error.main' : tono.tenue, mt: 0.5 }} role="status">{queda}</Typography>}
      </Papel>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, mt: 1 }}>
        <Box role="radiogroup" aria-label="Color del papel" sx={{ display: 'flex', gap: { xs: 0.5, sm: 0.25 } }}>
          {COLORES.map((c) => {
            const t = tonoDe(c, modo)
            const puesto = c === b.color
            return (
              <Box key={c} component="button" type="button" role="radio" aria-checked={puesto} aria-label={NOMBRE_COLOR[c]} title={NOMBRE_COLOR[c]}
                onClick={() => setB({ ...b, color: c })}
                sx={{ width: { xs: 44, sm: 32 }, height: { xs: 44, sm: 32 }, p: 0, border: 0, bgcolor: 'transparent', cursor: 'pointer', display: 'grid',
                      placeItems: 'center', borderRadius: '50%', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 1 } }}>
                <Box sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: t.fondo, border: `1px solid ${t.borde}`,
                           boxShadow: (th) => (puesto ? `0 0 0 2px ${th.palette.background.paper}, 0 0 0 4px ${th.palette.text.primary}` : 'none') }} />
              </Box>
            )
          })}
        </Box>
        {/* Para quién es: dos opciones a la vista (un interruptor que cambia de nombre no dice qué pasa al tocarlo). */}
        <Box role="radiogroup" aria-label="Quién ve la nota"
          sx={{ display: 'inline-flex', border: '1px solid', borderColor: 'divider', borderRadius: '8px', overflow: 'hidden' }}>
          {([[false, 'Solo para mí'], [true, 'Compartida']] as const).map(([valor, nombre]) => {
            const puesto = b.compartida === valor
            return (
              <Box key={nombre} component="button" type="button" role="radio" aria-checked={puesto} onClick={() => setB({ ...b, compartida: valor })}
                title={valor ? 'La ve todo el despacho' : 'Solo la ves tú'}
                sx={{ border: 0, cursor: 'pointer', font: 'inherit', fontSize: LETRA.nota, fontWeight: puesto ? 600 : 400, px: 1.5, minHeight: { xs: 44, sm: 32 },
                      color: puesto ? 'text.primary' : 'text.secondary', bgcolor: puesto ? 'action.selected' : 'transparent',
                      '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 } }}>
                {nombre}
              </Box>
            )
          })}
        </Box>
        <FormControlLabel sx={{ m: 0, minHeight: { xs: 44, sm: 32 } }} slotProps={{ typography: { sx: { fontSize: LETRA.nota } } }}
          control={<Switch size="small" checked={b.fijada} onChange={(e) => setB({ ...b, fijada: e.target.checked })} />} label="Fijar arriba" />
        <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: LETRA.nota, color: 'text.secondary', minHeight: { xs: 44, sm: 32 } }}>
          Recordar el
          <InputBase type="datetime-local" value={b.aviso} onChange={(e) => setB({ ...b, aviso: e.target.value })}
            inputProps={{ 'aria-label': 'Recordar el' }}
            sx={{ fontSize: LETRA.nota, border: '1px solid', borderColor: 'divider', borderRadius: '6px', px: 1, height: 32 }} />
        </Box>
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 0.5 }}>
        <Button size="small" color="inherit" onClick={alCancelar} disabled={guardando} sx={ACCION}>Cancelar</Button>
        <Button size="small" variant="outlined" color="inherit" disabled={guardando} onClick={() => {
          if (vacia) { void avisar('Escribe algo en la nota antes de guardarla.'); return }
          if (sobra) { void avisar(`La nota no puede pasar de ${MAX_TEXTO} caracteres.`); return }
          alGuardar(b)
        }} sx={{ ...ACCION, color: 'text.primary', px: 2 }}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </Button>
      </Box>
    </Box>
  )
}

function Tarjeta({ nota, modo, alEditar, alMenu }: {
  nota: NotaAdhesiva
  modo: 'light' | 'dark'
  alEditar?: () => void
  alMenu?: (e: MouseEvent<HTMLElement>) => void
}) {
  const tono = tonoDe(nota.color, modo)
  return (
    <Papel tono={tono} sx={{ position: 'relative', pr: alMenu ? 5 : 1.5 }}>
      <Box {...(alEditar ? { role: 'button', tabIndex: 0, 'aria-label': 'Editar la nota', onClick: alEditar,
        onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alEditar() } } } : {})}
        sx={{ fontSize: LETRA.nota, lineHeight: 1.45, minHeight: 24, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', cursor: alEditar ? 'text' : 'default',
              borderRadius: '4px', '&:focus-visible': { outline: '2px solid', outlineColor: tono.tenue, outlineOffset: 2 } }}>
        {nota.texto}
      </Box>
      <Typography component="div" sx={{ fontSize: LETRA.linea, color: tono.tenue, mt: 0.5 }}>{lineaDe(nota)}</Typography>
      {alMenu && (
        <IconButton size="small" aria-label="Más acciones de la nota" aria-haspopup="menu" onClick={alMenu}
          sx={{ position: 'absolute', top: 2, right: 2, color: tono.tenue, width: { xs: 40, sm: 28 }, height: { xs: 40, sm: 28 } }}>
          <IconoMas />
        </IconButton>
      )}
    </Papel>
  )
}

/** El contenido: las notas del registro, el editor en su sitio y las archivadas. */
function Cuerpo({ entidad, rotulo, notas, alCambiar }: { entidad: string; rotulo?: string; notas: ReturnType<typeof useNotas>; alCambiar: () => void }) {
  const guardar = servicio<Guardar>('adhesivas.guardar')
  const archivar = servicio<Archivar>('adhesivas.archivar')
  const eliminar = servicio<Eliminar>('adhesivas.eliminar')
  const modo = useTheme().palette.mode
  const { datos, quitadas, setQuitadas, recargar } = notas
  const [editando, setEditando] = useState<number | 'nueva' | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [menu, setMenu] = useState<{ ancla: HTMLElement; nota: NotaAdhesiva } | null>(null)
  const lista = useMemo(() => ordenar(datos.notas), [datos.notas])

  const hecho = (conArchivadas = quitadas !== null) => { recargar(conArchivadas); alCambiar() }
  const fallo = async (e: unknown) => {
    if (e instanceof ErrorApi && e.estado === 409) await avisar('La nota cambió en otra pantalla. Se volvió a cargar: revise y guarde de nuevo.')
    else await avisar(mensaje(e))
    recargar(quitadas !== null)
  }
  const escribir = async (cambios: Parameters<Guardar>[0], alTerminar?: () => void) => {
    if (!guardar) return
    setGuardando(true)
    try {
      await guardar(cambios)
      alTerminar?.()
      hecho()
    } catch (e) { await fallo(e) } finally { setGuardando(false) }
  }
  const guardarBorrador = (b: Borrador, nota?: NotaAdhesiva) => void escribir({
    ...(nota ? { id: nota.id, version: nota.version } : { entidad, rotulo: rotulo ?? '' }),
    texto: b.texto.trim(), color: b.color, compartida: b.compartida, fijada: b.fijada, aviso_en: deCampoFecha(b.aviso),
  }, () => setEditando(null))
  const rapido = (nota: NotaAdhesiva, cambios: Pick<Parameters<Guardar>[0], 'fijada' | 'compartida'>) => {
    setMenu(null)
    void escribir({ id: nota.id, version: nota.version, ...cambios })
  }
  const quitar = async (nota: NotaAdhesiva) => {
    setMenu(null)
    if (!archivar) return
    try { await archivar(nota.id); hecho() } catch (e) { await fallo(e) }
  }
  const devolver = async (nota: NotaAdhesiva) => {
    if (!archivar) return
    try { await archivar(nota.id, true); hecho(true) } catch (e) { await fallo(e) }
  }
  const borrar = async (nota: NotaAdhesiva) => {
    if (!eliminar || !(await confirmar('¿Eliminar esta nota? No se podrá recuperar.', { titulo: 'Eliminar la nota', aceptar: 'Eliminar', peligro: true }))) return
    try { await eliminar(nota.id); hecho(true) } catch (e) { await fallo(e) }
  }
  const verArchivadas = () => {
    if (quitadas !== null) { setQuitadas(null); return }
    setQuitadas([])
    recargar(true)
  }

  const m = menu?.nota
  return (
    <Box sx={{ minWidth: 0 }}>
      {(lista.length > 0 || editando !== null) && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: 1, alignItems: 'start' }}>
          {editando === 'nueva' && <Editor inicial={EN_BLANCO} modo={modo} guardando={guardando} alGuardar={(b) => guardarBorrador(b)} alCancelar={() => setEditando(null)} />}
          {lista.map((n) => (editando === n.id ? (
            <Editor key={n.id} modo={modo} guardando={guardando}
              inicial={{ texto: n.texto, color: (COLORES as readonly string[]).includes(n.color) ? (n.color as ColorNota) : 'amarillo', compartida: n.compartida,
                         fijada: n.fijada, aviso: aCampoFecha(n.aviso_en) }}
              alGuardar={(b) => guardarBorrador(b, n)} alCancelar={() => setEditando(null)} />
          ) : (
            <Tarjeta key={n.id} nota={n} modo={modo} alEditar={n.puede_cambiar ? () => setEditando(n.id) : undefined}
              alMenu={n.puede_cambiar || n.puede_quitar ? (e) => setMenu({ ancla: e.currentTarget, nota: n }) : undefined} />
          )))}
        </Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, mt: lista.length || editando !== null ? 0.5 : 0, ml: -1 }}>
        {datos.puede_escribir && editando === null && (
          <Button size="small" color="inherit" onClick={() => setEditando('nueva')} sx={ACCION}>
            {lista.length ? 'Otra nota' : 'Pegar una nota'}
          </Button>
        )}
        {datos.archivadas > 0 && (
          <Button size="small" color="inherit" onClick={verArchivadas} aria-expanded={quitadas !== null} sx={ACCION}>
            {quitadas !== null ? 'Ocultar las archivadas' : `Archivadas (${datos.archivadas})`}
          </Button>
        )}
      </Box>
      {quitadas !== null && quitadas.length > 0 && (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 0.5, p: 0, display: 'grid', gap: 1 }}>
          {quitadas.map((n) => (
            <Box component="li" key={n.id} sx={{ minWidth: 0 }}>
              <Tarjeta nota={n} modo={modo} />
              {n.puede_quitar && (
                <Box sx={{ display: 'flex', gap: 1, ml: -1 }}>
                  <Button size="small" color="inherit" onClick={() => void devolver(n)} sx={ACCION}>Devolver</Button>
                  <Button size="small" color="inherit" onClick={() => void borrar(n)} sx={{ ...ACCION, color: 'error.main' }}>Eliminar</Button>
                </Box>
              )}
            </Box>
          ))}
        </Box>
      )}
      <Menu anchorEl={menu?.ancla ?? null} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {m?.puede_cambiar && <MenuItem onClick={() => { setMenu(null); setEditando(m.id) }}>Editar</MenuItem>}
        {m?.puede_cambiar && <MenuItem onClick={() => rapido(m, { fijada: !m.fijada })}>{m.fijada ? 'Soltar (ya no va arriba)' : 'Fijar arriba'}</MenuItem>}
        {m?.puede_cambiar && <MenuItem onClick={() => rapido(m, { compartida: !m.compartida })}>{m.compartida ? 'Dejarla solo para mí' : 'Compartirla con el despacho'}</MenuItem>}
        {m?.puede_quitar && <MenuItem onClick={() => void quitar(m)}>Archivar</MenuItem>}
      </Menu>
    </Box>
  )
}

export default function NotasAdhesivas({ entidad, variante = 'ficha', rotulo, sx }: {
  /** La clave del mapa del registro: «persona:5», «inst:4», «entrada:7», «doc:12», «hoja:3». */
  entidad: string
  /** `ficha`: la franja de notas dentro de la ficha. `icono`: un botón con el número, que abre las notas en una ventana. */
  variante?: 'ficha' | 'icono'
  /** Cómo se llama el registro en esta pantalla: título de la ventana y respaldo del nombre en «mis notas». */
  rotulo?: string
  sx?: SxProps<Theme>
}) {
  const notas = useNotas(entidad)
  const yo = useRef({}).current
  const [abierta, setAbierta] = useState(false)
  const { recargar } = notas

  // Otra pieza de la misma pantalla cambió las notas de este registro: se vuelven a leer.
  useEffect(() => {
    const oir = (e: Event) => {
      const d = (e as CustomEvent<{ entidad: string; origen: object }>).detail
      if (d?.entidad === entidad && d.origen !== yo) recargar()
    }
    window.addEventListener(EVENTO, oir)
    return () => window.removeEventListener(EVENTO, oir)
  }, [entidad, recargar, yo])

  if (notas.estado !== 'lista') return null
  const { datos } = notas
  // Quien no escribe notas (la cuenta de invitado) y no tiene ninguna a la vista no ve nada.
  if (!datos.puede_escribir && !datos.notas.length) return null
  const cuerpo = <Cuerpo entidad={entidad} rotulo={rotulo} notas={notas} alCambiar={() => difundir(entidad, yo)} />

  if (variante === 'ficha') {
    return (
      <Box sx={sx} data-notas-adhesivas={entidad}>
        {datos.notas.length > 0 && (
          <Typography component="div" sx={{ fontSize: LETRA.linea, color: 'text.secondary', mb: 0.5 }}>Notas adhesivas</Typography>
        )}
        {cuerpo}
      </Box>
    )
  }

  const n = datos.notas.length
  return (
    <>
      <Tooltip title={n ? `Notas adhesivas (${n})` : 'Notas adhesivas'}>
        <IconButton size="small" color="inherit" aria-label={n ? `Notas adhesivas, ${n}` : 'Notas adhesivas'} onClick={() => setAbierta(true)}
          sx={[{ width: { xs: 44, sm: 32 }, height: { xs: 44, sm: 32 } }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}>
          <Badge badgeContent={n} max={99} color="default" overlap="circular"
            sx={{ '& .MuiBadge-badge': { fontSize: 11, minWidth: 16, height: 16, px: 0.5, bgcolor: 'text.primary', color: 'background.paper' } }}>
            <IconoNota />
          </Badge>
        </IconButton>
      </Tooltip>
      <Dialog open={abierta} onClose={() => setAbierta(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{rotulo ? `Notas adhesivas: ${rotulo}` : 'Notas adhesivas'}</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>{cuerpo}</DialogContent>
      </Dialog>
    </>
  )
}
