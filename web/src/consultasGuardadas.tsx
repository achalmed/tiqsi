/**
 * LAS CONSULTAS GUARDADAS del panel común de filtros (2026-11-10; fase 2 del plan que aprobó Edison). Un botón «Consultas»
 * con su menú: abrir una guardada (aplica su elección sobre los datos de ahora), guardar lo elegido con un nombre, guardar
 * los cambios en la que está abierta, compartirla o dejarla para uno, y quitarla. Lo guarda el ANFITRIÓN por sus servicios
 * `consultas.listar`, `consultas.guardar` y `consultas.quitar` (Qillqa: backend/app/api/consultas.py); sin ellos (un módulo
 * que corre solo), no se muestra.
 */
import { useCallback, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder'
import { activa, type Seleccion } from './facetas'
import { avisar, confirmar, pedirTexto, servicio } from './index'

export interface ConsultaGuardada {
  id: number
  vista: string
  nombre: string
  seleccion: Seleccion
  compartido: boolean
  propia: boolean
  puede_cambiar: boolean
  autor: string
}
type Listar = (vista: string) => Promise<{ consultas: ConsultaGuardada[] }>
type Guardar = (c: { id?: number; vista: string; nombre: string; seleccion: Seleccion; compartido: boolean }) => Promise<ConsultaGuardada>
type Quitar = (id: number) => Promise<unknown>

/** La forma canónica de una selección (claves ordenadas, sin elecciones vacías), para saber si cambió. */
export function huellaSeleccion(sel: Seleccion): string {
  const orden = (v: unknown): unknown => Array.isArray(v) ? v.map(orden)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => {
      const x = (v as Record<string, unknown>)[k]
      return x !== undefined && x !== null && x !== '' && x !== false && !(Array.isArray(x) && !x.length)
    }).map((k) => [k, orden((v as Record<string, unknown>)[k])])) : v
  return JSON.stringify(orden(Object.fromEntries(Object.entries(sel).filter(([, e]) => activa(e)))))
}

const mensaje = (e: unknown) => (e instanceof Error ? e.message : 'No se pudo.')

export function ConsultasGuardadas({ vista, seleccion, alElegir }: {
  /** El nombre corto de la pantalla («oficio_varios_cui»): las consultas son de una vista. */
  vista: string
  seleccion: Seleccion
  alElegir: (s: Seleccion) => void
}) {
  const listar = servicio<Listar>('consultas.listar')
  const guardar = servicio<Guardar>('consultas.guardar')
  const quitar = servicio<Quitar>('consultas.quitar')
  const [lista, setLista] = useState<ConsultaGuardada[]>([])
  const [actual, setActual] = useState<number | null>(null)
  const [ancla, setAncla] = useState<HTMLElement | null>(null)

  const recargar = useCallback(() => {
    if (!listar) return
    listar(vista).then((r) => setLista(r.consultas)).catch(() => setLista([]))
  }, [listar, vista])
  useEffect(recargar, [recargar])

  if (!listar || !guardar || !quitar) return null
  const cargada = lista.find((c) => c.id === actual)
  const hayFiltros = Object.values(seleccion).some(activa)
  const cambiada = Boolean(cargada && huellaSeleccion(cargada.seleccion) !== huellaSeleccion(seleccion))
  const cerrar = () => setAncla(null)

  const abrir = (c: ConsultaGuardada) => { cerrar(); setActual(c.id); alElegir(c.seleccion) }
  const comoNueva = async () => {
    cerrar()
    const nombre = await pedirTexto('El nombre de la consulta', { titulo: 'Guardar lo elegido', aceptar: 'Guardar', etiqueta: 'Nombre' })
    if (!nombre?.trim()) return
    try {
      const c = await guardar({ vista, nombre, seleccion, compartido: true })
      setActual(c.id)
      recargar()
    } catch (e) { void avisar(mensaje(e)) }
  }
  const actualizar = async (cambios: Partial<Pick<ConsultaGuardada, 'seleccion' | 'compartido' | 'nombre'>>) => {
    cerrar()
    if (!cargada) return
    try {
      await guardar({ id: cargada.id, vista, nombre: cargada.nombre, seleccion: cargada.seleccion, compartido: cargada.compartido, ...cambios })
      recargar()
    } catch (e) { void avisar(mensaje(e)) }
  }
  const borrar = async () => {
    cerrar()
    if (!cargada || !(await confirmar(`¿Quitar la consulta «${cargada.nombre}»? Los filtros puestos se quedan.`, { aceptar: 'Quitar', peligro: true }))) return
    try {
      await quitar(cargada.id)
      setActual(null)
      recargar()
    } catch (e) { void avisar(mensaje(e)) }
  }

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
      <Button size="small" color="inherit" startIcon={<BookmarkBorderIcon fontSize="small" />} onClick={(e) => setAncla(e.currentTarget)}
        aria-haspopup="menu" sx={{ textTransform: 'none', flexShrink: 0 }}>
        Consultas
      </Button>
      {cargada && (
        <Typography variant="caption" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
          {cargada.nombre}{cambiada ? ' (con cambios)' : ''}
        </Typography>
      )}
      <Menu anchorEl={ancla} open={Boolean(ancla)} onClose={cerrar} slotProps={{ paper: { sx: { maxWidth: 360 } } }}>
        {lista.length === 0 && <MenuItem disabled><ListItemText primary="Aún no hay consultas guardadas" /></MenuItem>}
        {lista.map((c) => (
          <MenuItem key={c.id} selected={c.id === actual} onClick={() => abrir(c)}>
            <ListItemText primary={c.nombre} primaryTypographyProps={{ noWrap: true }}
              secondary={[!c.propia && c.autor, !c.compartido && 'solo para mí'].filter(Boolean).join(' · ') || undefined} />
          </MenuItem>
        ))}
        <Divider />
        <MenuItem disabled={!hayFiltros} onClick={comoNueva}>Guardar lo elegido como consulta nueva…</MenuItem>
        {cargada?.puede_cambiar && cambiada && hayFiltros && <MenuItem onClick={() => actualizar({ seleccion })}>Guardar los cambios en «{cargada.nombre}»</MenuItem>}
        {cargada?.puede_cambiar && (
          <MenuItem onClick={() => actualizar({ compartido: !cargada.compartido })}>
            {cargada.compartido ? 'Dejarla solo para mí' : 'Compartirla con el despacho'}
          </MenuItem>
        )}
        {cargada?.puede_cambiar && <MenuItem onClick={borrar} sx={{ color: 'error.main' }}>Quitar «{cargada.nombre}»</MenuItem>}
      </Menu>
    </Box>
  )
}
