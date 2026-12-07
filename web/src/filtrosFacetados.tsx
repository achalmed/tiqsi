/**
 * EL PANEL COMÚN DE FILTROS (2026-11-10; fase 2 del plan que aprobó Edison). Lo puro está en `facetas.ts`; aquí, cómo se
 * ve, igual en el oficio con varios CUI, el Generador de consolidados, las fichas de caso y la Mesa de Partes.
 * Rediseño del 2026-11-11 (Edison: «visualmente hay que ordenarlo mejor… más modernos, interactivos e intuitivos»).
 * Celular primero:
 *  - arriba, una TARJETA con lo que queda en grande («34 de 54 CUI»), su barra de proporción, las consultas guardadas y
 *    «Quitar todo»; contar sobre todo es un interruptor discreto;
 *  - los filtros puestos en UNA línea tenue, cada uno con su «x» (nada de nubes de pastillas);
 *  - un BUSCADOR de filtros (con el catálogo son decenas) y los GRUPOS plegables, cada uno con cuántos tiene puestos;
 *    abiertos los que tienen algo y el primero;
 *  - lo de pocas opciones (Sí / No / sin dato) se elige EN LA MISMA FILA, cada opción con su cuenta; lo demás se abre:
 *    las opciones con una barra de proporción detrás de su cuenta, buscador si son muchas, «Todos», «Ninguno» y «Solo los
 *    elegidos»; rangos con «Desde» y «Hasta», atajos en los porcentajes y la casilla de lo sin dato; fechas con su
 *    intervalo; códigos pegados en lista, con los que no están;
 *  - un filtro sin datos no se ofrece.
 * Con `vista`, el menú de las consultas guardadas (consultasGuardadas.tsx).
 * Con `registros`, cuenta en el navegador; con `conteos`, usa los del servidor (tiqsi/facetas.py `contar`).
 */
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import { alpha, type Theme } from '@mui/material/styles'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Checkbox from '@mui/material/Checkbox'
import Collapse from '@mui/material/Collapse'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import LinearProgress from '@mui/material/LinearProgress'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import SearchIcon from '@mui/icons-material/Search'
import TuneIcon from '@mui/icons-material/Tune'
import {
  SIN_DATO, activa, codigosDeTexto, codigosSinRegistro, distintos, filtrar, numeroDe, opciones as opcionesDe, plano, rangoDe, resumen, sinFaceta,
  textoNumero, valoresDe, type Eleccion, type Faceta, type Opcion, type Registro, type Seleccion,
} from './facetas'
import { ConsultasGuardadas } from './consultasGuardadas'

export interface ConteosServidor {
  total: number
  quedan: number
  facetas: Record<string, { opciones?: Opcion[]; rango?: { min: number | null; max: number | null; con_dato: number; sin_dato: number } }>
}


export function FiltrosFacetados({ facetas, registros, conteos, seleccion, alCambiar, universo = false, alCambiarUniverso, abiertas: abiertasIniciales = [], vista, unidad = 'registros' }: {
  facetas: Faceta[]
  /** Los registros, para contar en el navegador (o `conteos`, los del servidor). */
  registros?: Registro[]
  conteos?: ConteosServidor
  seleccion: Seleccion
  alCambiar: (s: Seleccion) => void
  /** Contar sobre todo en vez de sobre lo elegido. */
  universo?: boolean
  alCambiarUniverso?: (u: boolean) => void
  /** Las facetas abiertas al empezar. */
  abiertas?: string[]
  /** El nombre corto de la pantalla («oficio_varios_cui»): con él (y si el anfitrión las guarda) se ofrecen las consultas
   *  guardadas (consultasGuardadas.tsx). */
  vista?: string
  /** Qué se cuenta, en plural («CUI», «fichas», «documentos»): «34 de 54 CUI». */
  unidad?: string
}) {
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set(abiertasIniciales))
  const [q, setQ] = useState('')
  const total = conteos?.total ?? distintos(registros ?? [])
  const quedan = conteos?.quedan ?? distintos(filtrar(registros ?? [], facetas, seleccion))
  const puestos = resumen(facetas, seleccion)
  // Un filtro sin datos no se ofrece (salvo que tenga algo puesto): con los conteos del servidor ya vienen así.
  const utiles = useMemo(() => (conteos ? facetas : facetas.filter((f) => activa(seleccion[f.clave]) || conDatos(f, registros ?? []))),
    [facetas, conteos, registros, seleccion])
  const buscadas = q.trim() ? utiles.filter((f) => plano(`${f.etiqueta} ${f.grupo ?? ''} ${f.seccion ?? ''}`).includes(plano(q.trim()))) : utiles
  const grupos = useMemo(() => {
    const m = new Map<string, Faceta[]>()
    for (const f of buscadas) m.set(f.grupo ?? '', [...(m.get(f.grupo ?? '') ?? []), f])
    return [...m.entries()]
  }, [buscadas])
  // Los grupos abiertos: los que tienen algo puesto y el primero; la persona abre y cierra los demás.
  const [gruposAbiertos, setGruposAbiertos] = useState<Set<string>>(() => new Set([
    facetas[0]?.grupo ?? '', ...facetas.filter((f) => activa(seleccion[f.clave])).map((f) => f.grupo ?? '')]))
  const poner = (clave: string, e: Eleccion | null) => alCambiar(e && activa(e) ? { ...seleccion, [clave]: e } : sinFaceta(seleccion, clave))
  const alternar = (clave: string) => setAbiertas((s) => { const n = new Set(s); if (n.has(clave)) n.delete(clave); else n.add(clave); return n })
  const alternarGrupo = (g: string) => setGruposAbiertos((s) => { const n = new Set(s); if (n.has(g)) n.delete(g); else n.add(g); return n })
  const proporcion = total ? Math.round((quedan / total) * 100) : 0

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      {/* La tarjeta del resultado: lo que queda en grande y su proporción; las consultas y quitar todo, a la mano. */}
      <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, flex: '1 1 auto' }}>
            <Typography component="span" sx={{ fontSize: 24, fontWeight: 700, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{quedan}</Typography>
            <Typography component="span" variant="body2" color="text.secondary">de {total} {unidad}</Typography>
          </Box>
          {/* Las consultas antes que «Quitar todo»: así no se mueven cuando este aparece. */}
          {vista && <ConsultasGuardadas vista={vista} seleccion={seleccion} alElegir={alCambiar} />}
          {puestos.length > 0 && <Button size="small" color="inherit" onClick={() => alCambiar({})} sx={{ textTransform: 'none' }}>Quitar todo</Button>}
        </Box>
        <LinearProgress variant="determinate" value={proporcion} aria-label={`Quedan ${quedan} de ${total}`}
          sx={{ height: 6, borderRadius: 3, bgcolor: 'divider', '& .MuiLinearProgress-bar': { borderRadius: 3 } }} />
        {puestos.length > 0 && (
          <Typography variant="caption" color="text.secondary" component="div" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 0.5, rowGap: 0.25, lineHeight: 1.4 }}>
            {puestos.map((p, i) => (
              <Box key={p.clave} component="span" sx={{ display: 'inline-flex', alignItems: 'center' }}>
                {i > 0 && <Box component="span" sx={{ opacity: 0.5, mr: 0.5 }}>·</Box>}
                {p.texto}
                <IconButton size="small" aria-label={`Quitar el filtro ${p.texto}`} onClick={() => poner(p.clave, null)} sx={{ ml: 0.25 }}>
                  <CloseIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Box>
            ))}
          </Typography>
        )}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {utiles.length > 8 && (
          <TextField size="small" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Buscar un filtro" sx={{ flex: 1 }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>,
              ...(q ? { endAdornment: <IconButton size="small" aria-label="Borrar la búsqueda" onClick={() => setQ('')}><CloseIcon sx={{ fontSize: 16 }} /></IconButton> } : {}) }} />
        )}
        {alCambiarUniverso && (
          <FormControlLabel sx={{ m: 0, ml: 'auto', flexShrink: 0 }} title="Las cuentas de cada opción, sobre todos y no sobre lo que dejan los demás filtros"
            control={<Switch size="small" checked={universo} onChange={(ev) => alCambiarUniverso(ev.target.checked)} />}
            label={<Typography variant="caption" color="text.secondary">Contar sobre todo</Typography>} />
        )}
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
        {grupos.map(([grupo, lista]) => {
          const nPuestos = lista.filter((f) => activa(seleccion[f.clave])).length
          const abierto = Boolean(q.trim()) || !grupo || gruposAbiertos.has(grupo)
          return (
            <Box key={grupo || 'sin-grupo'} sx={{ border: '1px solid', borderColor: nPuestos ? 'primary.main' : 'divider', borderRadius: 2, overflow: 'hidden', transition: 'border-color .2s' }}>
              {grupo && (
                <ButtonBase onClick={() => alternarGrupo(grupo)} aria-expanded={abierto} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1, px: 1.5, py: 1, bgcolor: abierto ? 'action.hover' : 'transparent' }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: 'left' }}>{grupo}</Typography>
                  <Typography variant="caption" sx={{ color: nPuestos ? 'primary.main' : 'text.secondary', fontWeight: nPuestos ? 600 : 400 }}>
                    {nPuestos ? `${nPuestos} puesto${nPuestos === 1 ? '' : 's'}` : `${lista.length} filtro${lista.length === 1 ? '' : 's'}`}
                  </Typography>
                  <ExpandMoreIcon fontSize="small" sx={{ color: 'text.secondary', transform: abierto ? 'rotate(180deg)' : 'none', transition: '.2s' }} />
                </ButtonBase>
              )}
              <Collapse in={abierto} unmountOnExit>
                {lista.map((f, i) => (
                  <Fragment key={f.clave}>
                    {/* La sección del grupo (2026-11-12): su nombre oficial, tal cual, encima de sus filtros. */}
                    {f.seccion && f.seccion !== lista[i - 1]?.seccion && (
                      <Typography variant="caption" component="div" sx={{ px: 1.5, pt: 1.25, pb: 0.5, borderTop: '1px solid', borderColor: 'divider',
                        color: 'text.secondary', fontWeight: 600, letterSpacing: 0.2, lineHeight: 1.35 }}>{f.seccion}</Typography>
                    )}
                    <FilaFaceta f={f} facetas={facetas} registros={registros} conteos={conteos} seleccion={seleccion} universo={universo}
                      abierta={abiertas.has(f.clave)} alAlternar={() => alternar(f.clave)} alPoner={(e) => poner(f.clave, e)} />
                  </Fragment>
                ))}
              </Collapse>
            </Box>
          )
        })}
        {!grupos.length && (
          <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, p: 1 }}>
            <TuneIcon fontSize="small" />{q.trim() ? `Ningún filtro con «${q.trim()}».` : 'No hay datos para filtrar.'}
          </Typography>
        )}
      </Box>
    </Box>
  )
}

/** ¿El filtro tiene algún dato en los registros? (una categoría solo con «sin dato» o un rango vacío no sirven). */
function conDatos(f: Faceta, registros: Registro[]): boolean {
  if (f.tipo === 'rango') return registros.some((r) => numeroDe(r[f.clave]) !== null)
  return registros.some((r) => valoresDe(r, f.clave).some((v) => v !== ''))
}

/** Las opciones de una categoría con su cuenta: las del servidor o las contadas aquí. */
function opcionesDeFaceta(f: Faceta, facetas: Faceta[], registros: Registro[] | undefined, conteos: ConteosServidor | undefined, seleccion: Seleccion, universo: boolean): Opcion[] {
  return conteos?.facetas[f.clave]?.opciones ?? opcionesDe(registros ?? [], facetas, seleccion, f, universo)
}

/** Las opciones POCAS (Sí / No / sin dato…) se eligen en la misma fila. */
const MAX_EN_FILA = 4

// Un filtro PUESTO se distingue a la vista sin gritar (2026-11-12, Edison: «no sé cuáles están marcados como filtro; un
// indicativo, sutil»): un punto del color de acento antes del nombre, el nombre en ese color y la fila apenas teñida. Sin
// barras laterales ni pastillas (la casa: decisiones §Nada de nubes de pastillas).
const tinte = (puesto: boolean) => (puesto ? { bgcolor: (t: Theme) => alpha(t.palette.primary.main, 0.06) } : {})
const rotuloPuesto = (puesto: boolean) => (puesto ? { color: 'primary.main', display: 'flex', alignItems: 'center' } : {})
function Punto({ puesto }: { puesto: boolean }) {
  if (!puesto) return null
  return <Box component="span" aria-label="filtro puesto" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main', mr: 0.75, flexShrink: 0 }} />
}

function FilaFaceta({ f, facetas, registros, conteos, seleccion, universo, abierta, alAlternar, alPoner }: {
  f: Faceta; facetas: Faceta[]; registros?: Registro[]; conteos?: ConteosServidor; seleccion: Seleccion; universo: boolean
  abierta: boolean; alAlternar: () => void; alPoner: (e: Eleccion | null) => void
}) {
  const e = seleccion[f.clave]
  const puesto = activa(e)
  const texto = puesto ? resumen([f], seleccion)[0]?.texto.slice(f.etiqueta.length + 2) : ''
  const opciones = f.tipo === 'categoria' ? opcionesDeFaceta(f, facetas, registros, conteos, seleccion, universo) : []
  const enFila = f.tipo === 'categoria' && opciones.length > 0 && opciones.length <= MAX_EN_FILA
  if (enFila) {
    const elegidos = e?.valores ?? []
    const alternarValor = (v: string) => alPoner({ valores: elegidos.includes(v) ? elegidos.filter((x) => x !== v) : [...elegidos, v] })
    return (
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider', px: 1.5, py: 1, ...tinte(puesto) }} title={f.fuente ? `Fuente: ${f.fuente}` : undefined}>
        <Typography variant="body2" sx={{ fontWeight: puesto ? 600 : 400, mb: 0.75, ...rotuloPuesto(puesto) }}><Punto puesto={puesto} />{f.etiqueta}</Typography>
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }} role="group" aria-label={f.etiqueta}>
          {opciones.map((o) => {
            const si = elegidos.includes(o.valor)
            return (
              <ButtonBase key={o.valor || '∅'} onClick={() => alternarValor(o.valor)} aria-pressed={si} focusRipple
                sx={{ px: 1.25, py: 0.5, gap: 0.75, borderRadius: 1.5, border: '1px solid', minHeight: 32,
                  borderColor: si ? 'primary.main' : 'divider', bgcolor: si ? 'primary.main' : 'background.paper', color: si ? 'primary.contrastText' : 'text.primary',
                  opacity: o.cuenta || si ? 1 : 0.5, transition: 'all .15s', '&:hover': { borderColor: 'primary.main' } }}>
                <Typography variant="body2" component="span" sx={{ fontStyle: o.valor ? 'normal' : 'italic', fontWeight: si ? 600 : 400 }}>{o.valor || SIN_DATO}</Typography>
                <Typography variant="caption" component="span" sx={{ fontVariantNumeric: 'tabular-nums', opacity: 0.8, fontWeight: 600 }}>{o.cuenta}</Typography>
              </ButtonBase>
            )
          })}
        </Box>
      </Box>
    )
  }
  return (
    <Box sx={{ borderTop: '1px solid', borderColor: 'divider', ...tinte(puesto) }}>
      <ButtonBase onClick={alAlternar} aria-expanded={abierta} sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', px: 1.5, py: 1, gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: puesto ? 600 : 400, ...rotuloPuesto(puesto) }}><Punto puesto={puesto} />{f.etiqueta}</Typography>
          {puesto
            ? <Typography variant="caption" color="primary" noWrap component="div">{texto}</Typography>
            : <Typography variant="caption" color="text.secondary" noWrap component="div">{pista(f, opciones)}</Typography>}
        </Box>
        <ExpandMoreIcon fontSize="small" sx={{ color: 'text.secondary', transform: abierta ? 'rotate(180deg)' : 'none', transition: '.2s' }} />
      </ButtonBase>
      <Collapse in={abierta} unmountOnExit>
        <Box sx={{ px: 1.5, pb: 1.25 }}>
          {f.tipo === 'categoria' && <Categoria f={f} todas={opciones} seleccion={seleccion} alPoner={alPoner} />}
          {f.tipo === 'rango' && <Rango f={f} facetas={facetas} registros={registros} conteos={conteos} seleccion={seleccion} universo={universo} alPoner={alPoner} />}
          {f.tipo === 'fecha' && <Fechas f={f} e={e} alPoner={alPoner} />}
          {f.tipo === 'codigos' && <Codigos f={f} e={e} registros={registros} alPoner={alPoner} />}
          {f.fuente && <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>Fuente: {f.fuente}</Typography>}
        </Box>
      </Collapse>
    </Box>
  )
}

/** Lo que dice la fila cerrada de un filtro sin nada puesto: cuántas opciones, o qué se escribe. */
function pista(f: Faceta, opciones: Opcion[]): ReactNode {
  if (f.tipo === 'categoria') return `${opciones.filter((o) => o.valor).length} opciones`
  if (f.tipo === 'rango') return f.formato === 'porcentaje' ? 'Elegir un rango de porcentaje' : f.formato === 'monto' ? 'Elegir un rango de montos' : 'Elegir un rango'
  if (f.tipo === 'fecha') return 'Elegir un intervalo de fechas'
  return 'Pegar una lista de códigos'
}

function Categoria({ f, todas, seleccion, alPoner }: { f: Faceta; todas: Opcion[]; seleccion: Seleccion; alPoner: (e: Eleccion | null) => void }) {
  const [q, setQ] = useState('')
  const [soloElegidos, setSoloElegidos] = useState(false)
  const elegidos = seleccion[f.clave]?.valores ?? []
  const visibles = todas.filter((o) => (!q.trim() || plano(o.valor || SIN_DATO).includes(plano(q.trim()))) && (!soloElegidos || elegidos.includes(o.valor)))
  const mayor = Math.max(1, ...todas.map((o) => o.cuenta))
  const alternar = (v: string) => alPoner({ valores: elegidos.includes(v) ? elegidos.filter((x) => x !== v) : [...elegidos, v] })
  return (
    <Box>
      {todas.length > 8 && (
        <TextField size="small" fullWidth value={q} onChange={(ev) => setQ(ev.target.value)} placeholder={`Buscar en ${f.etiqueta.toLowerCase()}`} sx={{ mb: 0.75 }}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
      )}
      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 0.5 }}>
        <Button size="small" onClick={() => alPoner({ valores: [...new Set([...elegidos, ...visibles.map((o) => o.valor)])] })}>Todos</Button>
        <Button size="small" onClick={() => alPoner(null)} disabled={!elegidos.length}>Ninguno</Button>
        <Button size="small" onClick={() => setSoloElegidos((s) => !s)} disabled={!elegidos.length && !soloElegidos} variant={soloElegidos ? 'contained' : 'text'} disableElevation>
          Solo los elegidos
        </Button>
      </Box>
      {/* En el celular (puntero grueso), sin desplazamiento propio (2026-11-13): una lista que se desplaza dentro de otra
          atrapa el dedo; ahí la página entera baja y cada fila mide 44 px. */}
      <Box sx={{ maxHeight: 280, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 0.25,
        '@media (pointer: coarse)': { maxHeight: 'none', overflow: 'visible' } }}>
        {visibles.map((o) => {
          const si = elegidos.includes(o.valor)
          return (
            <ButtonBase key={o.valor || '∅'} onClick={() => alternar(o.valor)} aria-pressed={si}
              sx={{ position: 'relative', width: '100%', flexShrink: 0, justifyContent: 'flex-start', alignItems: 'center', gap: 0.75, py: 0.25, pr: 0.75, borderRadius: 1, overflow: 'hidden',
                '@media (pointer: coarse)': { minHeight: 44 } }}>
              {/* La barra de proporción: cuánto pesa la opción frente a la mayor (un pequeño gráfico). */}
              <Box aria-hidden sx={{ position: 'absolute', inset: 0, width: `${(o.cuenta / mayor) * 100}%`, bgcolor: si ? 'primary.main' : 'text.primary', opacity: si ? 0.14 : 0.05, transition: 'width .25s' }} />
              <Checkbox size="small" checked={si} tabIndex={-1} sx={{ p: 0.5, position: 'relative' }} />
              <Typography variant="body2" sx={{ position: 'relative', flex: 1, minWidth: 0, textAlign: 'left', lineHeight: 1.3, overflowWrap: 'anywhere', color: o.cuenta || si ? 'text.primary' : 'text.disabled', fontStyle: o.valor ? 'normal' : 'italic', fontWeight: si ? 600 : 400 }}>
                {o.valor || SIN_DATO}
              </Typography>
              <Typography variant="caption" sx={{ position: 'relative', color: o.cuenta ? 'text.secondary' : 'text.disabled', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{o.cuenta}</Typography>
            </ButtonBase>
          )
        })}
        {!visibles.length && <Typography variant="caption" color="text.secondary">Ninguna opción.</Typography>}
      </Box>
    </Box>
  )
}

function Rango({ f, facetas, registros, conteos, seleccion, universo, alPoner }: {
  f: Faceta; facetas: Faceta[]; registros?: Registro[]; conteos?: ConteosServidor; seleccion: Seleccion; universo: boolean; alPoner: (e: Eleccion | null) => void
}) {
  const e = seleccion[f.clave] ?? {}
  const base = universo ? (registros ?? []) : filtrar(registros ?? [], facetas.filter((x) => x.clave !== f.clave), seleccion)
  const r0 = conteos?.facetas[f.clave]?.rango
  const r = r0 ? { min: r0.min, max: r0.max, conDato: r0.con_dato, sinDato: r0.sin_dato } : rangoDe(base, f.clave)
  const num = (t: string) => (t.trim() === '' ? null : Number(t.replace(/,/g, '')))
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        <TextField size="small" type="number" label="Desde" value={e.min ?? ''} placeholder={r.min !== null ? String(r.min) : ''}
          onChange={(ev) => alPoner({ ...e, min: num(ev.target.value) })} />
        <TextField size="small" type="number" label="Hasta" value={e.max ?? ''} placeholder={r.max !== null ? String(r.max) : ''}
          onChange={(ev) => alPoner({ ...e, max: num(ev.target.value) })} />
      </Box>
      {f.formato === 'porcentaje' && (
        // Atajos de un toque para los porcentajes (un avance bajo, medio o alto).
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
          {([['Menos de 30 %', null, 30], ['De 30 a 70 %', 30, 70], ['70 % o más', 70, null]] as const).map(([t, a, z]) => {
            const si = (e.min ?? null) === a && (e.max ?? null) === z
            return <Button key={t} size="small" variant={si ? 'contained' : 'outlined'} disableElevation onClick={() => alPoner(si ? null : { ...e, min: a, max: z })} sx={{ textTransform: 'none' }}>{t}</Button>
          })}
        </Box>
      )}
      <Typography variant="caption" color="text.secondary">
        {r.min !== null ? `Van de ${textoNumero(r.min, f.formato)} a ${textoNumero(r.max as number, f.formato)}; ${r.conDato} con dato.` : 'Ninguno tiene este dato.'}
      </Typography>
      {r.sinDato > 0 && (
        <FormControlLabel sx={{ m: 0 }} control={<Checkbox size="small" checked={Boolean(e.sinDato)} onChange={(ev) => alPoner({ ...e, sinDato: ev.target.checked })} sx={{ p: 0.5 }} />}
          label={<Typography variant="caption">Incluir también los {r.sinDato} sin dato (no es cero)</Typography>} />
      )}
    </Box>
  )
}

function Fechas({ f, e, alPoner }: { f: Faceta; e?: Eleccion; alPoner: (e: Eleccion | null) => void }) {
  const el = e ?? {}
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        <TextField size="small" type="date" label="Desde" value={el.desde ?? ''} InputLabelProps={{ shrink: true }} onChange={(ev) => alPoner({ ...el, desde: ev.target.value })} />
        <TextField size="small" type="date" label="Hasta" value={el.hasta ?? ''} InputLabelProps={{ shrink: true }} onChange={(ev) => alPoner({ ...el, hasta: ev.target.value })} />
      </Box>
      <FormControlLabel sx={{ m: 0 }} control={<Checkbox size="small" checked={Boolean(el.sinDato)} onChange={(ev) => alPoner({ ...el, sinDato: ev.target.checked })} sx={{ p: 0.5 }} />}
        label={<Typography variant="caption">Incluir también los que no tienen {f.etiqueta.toLowerCase()}</Typography>} />
    </Box>
  )
}

function Codigos({ f, e, registros, alPoner }: { f: Faceta; e?: Eleccion; registros?: Registro[]; alPoner: (e: Eleccion | null) => void }) {
  const [texto, setTexto] = useState((e?.codigos ?? []).join('\n'))
  const codigos = e?.codigos ?? []
  const faltan = registros ? codigosSinRegistro(registros, f.clave, codigos) : []
  const aplicar = () => { const c = codigosDeTexto(texto); alPoner(c.length ? { codigos: c } : null) }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <TextField size="small" multiline minRows={2} maxRows={6} value={texto} onChange={(ev) => setTexto(ev.target.value)} onBlur={aplicar}
        placeholder={`Pegue los ${f.etiqueta}: uno por línea o separados por comas`} />
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Button size="small" variant="outlined" onClick={aplicar}>Aplicar</Button>
        {codigos.length > 0 && (
          <Typography variant="caption" color={faltan.length ? 'warning.main' : 'text.secondary'}>
            {/* Con los registros a mano se dice cuáles no están; con los conteos del servidor, solo cuántos se pegaron. */}
            {registros
              ? `${codigos.length - faltan.length} de ${codigos.length} encontrados${faltan.length ? `; no están: ${faltan.slice(0, 6).join(', ')}${faltan.length > 6 ? '…' : ''}` : ''}`
              : `${codigos.length} ${codigos.length === 1 ? 'código pegado' : 'códigos pegados'}`}
          </Typography>
        )}
      </Box>
    </Box>
  )
}
