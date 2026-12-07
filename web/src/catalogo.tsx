/**
 * Una LISTA DE CATÁLOGO (2026-11-08; Edison, ante una nube de pastillas: «es muy abrumador… debe tener otra forma de
 * presentar… intuitivos y fáciles de manejar»): la forma común de ofrecer muchas cosas entre las que elegir (fuentes,
 * paquetes, variables, prompts) en toda la plataforma. Una lista ordenada por grupos, con buscador cuando hay más de ocho,
 * cada fila con su nombre, su descripción en una línea y su dato a la derecha; se pulsa la fila. Nunca una nube de pastillas:
 * las pastillas quedan para un estado o un filtro puesto, que se quita de un toque.
 */
import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Collapse from '@mui/material/Collapse'
import InputAdornment from '@mui/material/InputAdornment'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import SearchIcon from '@mui/icons-material/Search'
import ButtonBase from '@mui/material/ButtonBase'
import { plano } from './facetas'

export interface ItemCatalogo {
  clave: string
  titulo: string
  descripcion?: string
  /** El grupo en que se lista (un módulo, una categoría); sin grupo, una sola lista. */
  grupo?: string
  /** Lo que va a la derecha («37 campos», «2024»). */
  meta?: string
  /** Marcada como la elegida. */
  activo?: boolean
  deshabilitado?: boolean
}


export function ListaCatalogo({ items, alElegir, buscar, placeholder = 'Buscar', compacto = false, gruposCerrados = false, vacio = 'Nada que mostrar.' }: {
  items: ItemCatalogo[]
  alElegir: (item: ItemCatalogo) => void
  /** Mostrar el buscador; por omisión, cuando hay más de ocho. */
  buscar?: boolean
  placeholder?: string
  compacto?: boolean
  /** Los grupos empiezan plegados (una lista larga). */
  gruposCerrados?: boolean
  vacio?: string
}) {
  const [q, setQ] = useState('')
  const [cerrados, setCerrados] = useState<Set<string>>(new Set())
  const conBuscador = buscar ?? items.length > 8
  const filtrados = useMemo(() => {
    const qq = plano(q.trim())
    return qq ? items.filter((i) => plano(`${i.titulo} ${i.descripcion ?? ''} ${i.meta ?? ''} ${i.grupo ?? ''}`).includes(qq)) : items
  }, [items, q])
  const grupos = useMemo(() => {
    const m = new Map<string, ItemCatalogo[]>()
    for (const i of filtrados) m.set(i.grupo ?? '', [...(m.get(i.grupo ?? '') ?? []), i])
    return [...m.entries()]
  }, [filtrados])
  const cerrado = (g: string) => (q.trim() ? false : gruposCerrados ? !cerrados.has(`abierto:${g}`) : cerrados.has(g))
  const alternar = (g: string) => setCerrados((s) => {
    const n = new Set(s)
    const k = gruposCerrados ? `abierto:${g}` : g
    if (n.has(k)) n.delete(k); else n.add(k)
    return n
  })
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      {conBuscador && (
        <TextField size="small" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} fullWidth
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
      )}
      {!grupos.length && <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>{vacio}</Typography>}
      {grupos.map(([g, lista]) => (
        <Box key={g}>
          {g && (
            // Un botón de verdad (2026-11-13): se alcanza con el teclado y el lector lo anuncia plegado o abierto.
            <ButtonBase onClick={() => alternar(g)} aria-expanded={!cerrado(g)} focusRipple
              sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 0.75, py: 0.5, px: 0.25, borderRadius: 1, userSelect: 'none' }}>
              {/* Sin `subtitle2`: el tema del anfitrión puede ponerlo en mayúsculas sostenidas (2026-11-08). */}
              <Typography sx={{ fontSize: 13, fontWeight: 600, textTransform: 'none' }}>{g}</Typography>
              <Typography variant="caption" color="text.secondary">{lista.length}</Typography>
              <ExpandMoreIcon fontSize="small" sx={{ ml: 'auto', color: 'text.secondary', transform: cerrado(g) ? 'rotate(-90deg)' : 'none', transition: '.2s' }} />
            </ButtonBase>
          )}
          <Collapse in={!cerrado(g)}>
            <List dense disablePadding sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden', bgcolor: 'background.paper' }}>
              {lista.map((i, k) => (
                <ListItemButton key={i.clave} selected={Boolean(i.activo)} disabled={i.deshabilitado} onClick={() => alElegir(i)}
                  sx={{ borderTop: k ? '1px solid' : 'none', borderColor: 'divider', py: compacto ? 0.5 : 0.75, gap: 1, alignItems: 'center' }}>
                  <ListItemText primary={i.titulo} secondary={compacto ? undefined : i.descripcion}
                    primaryTypographyProps={{ fontSize: compacto ? 13 : 14, fontWeight: 400, noWrap: compacto }}
                    secondaryTypographyProps={{ fontSize: 13, sx: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }} />
                  {i.meta && <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{i.meta}</Typography>}
                  <ChevronRightIcon fontSize="small" sx={{ color: 'text.disabled', flexShrink: 0 }} />
                </ListItemButton>
              ))}
            </List>
          </Collapse>
        </Box>
      ))}
    </Box>
  )
}
