/**
 * La franja de la ruta (T1 del Taller, 2026-11-28; `../qillqa/docs/plataforma/propuesta-taller-de-produccion.md`).
 *
 * La misma franja para todo lo que el despacho produce: un escrito, un post y un proyecto de ley. Vive aquí, en el
 * contrato común, porque la usan dos módulos (Yachay y Qillqasqa) y ninguno puede importar del otro. Lo que cambia
 * entre ellos es el detalle de un paso (el prompt, los botones), que el módulo inyecta con `detalle`.
 *
 * Plegada es una línea con su barra: la etapa en que va, el paso actual y un tramo por paso agrupado por etapa, con un
 * hueco entre grupos para que se vean las ocho etapas. Un toque la abre en la lista de pasos.
 *
 * Nada se calcula aquí salvo qué pintar: el estado de cada paso y las etapas los arma el servidor («rutas.v1»). Los
 * tipos y lo puro, en `rutaPura.ts`.
 */
import { type ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'

import { NOMBRE_DE_ESTADO, avanceDe, colorDeEstado, lineaDeEtapa, pasoAbiertoDe, programasPendientes,
  type PasoDeRuta, type RutaCompuesta } from './rutaPura'

export * from './rutaPura'

/** Un tramo por paso, agrupados por etapa (un hueco mayor entre grupos); el actual, más alto. Sin etapas, una tira. */
export function BarraDeRuta({ ruta, paleta, ancho = 520 }: { ruta: RutaCompuesta; paleta: Record<string, string>; ancho?: number }) {
  const tramo = (p: PasoDeRuta, k: number) => (
    <Box key={p.id} title={`${k + 1}. ${p.nombre}: ${NOMBRE_DE_ESTADO[p.estado]}`}
      sx={{ flex: 1, height: k === ruta.actual ? 8 : 5, borderRadius: 1, bgcolor: colorDeEstado(p.estado, paleta),
        opacity: p.obligatorio ? 1 : 0.55 }} />
  )
  if (!ruta.etapas?.length) {
    return (
      <Box aria-hidden sx={{ display: 'flex', gap: '3px', mt: 0.75, alignItems: 'flex-end', maxWidth: ancho }}>
        {ruta.pasos.map(tramo)}
      </Box>
    )
  }
  return (
    <Box aria-hidden sx={{ display: 'flex', gap: '10px', mt: 0.75, alignItems: 'flex-end', maxWidth: ancho }}>
      {ruta.etapas.map((e) => {
        const suyos = ruta.pasos.map((p, k) => [p, k] as const).filter(([p]) => p.etapa === e.clave)
        if (!suyos.length) return null
        return (
          <Box key={e.clave} title={`Etapa ${e.numero}: ${e.nombre}`}
            sx={{ display: 'flex', gap: '3px', alignItems: 'flex-end', flex: suyos.length, minWidth: 0 }}>
            {suyos.map(([p, k]) => tramo(p, k))}
          </Box>
        )
      })}
    </Box>
  )
}

/** El punto de un paso en la lista: lleno si está hecho, con su número si no; punteado el opcional. */
export function PuntoDePaso({ paso, n, paleta }: { paso: PasoDeRuta; n: number; paleta: Record<string, string> }) {
  const color = colorDeEstado(paso.estado, paleta)
  const lleno = paso.estado === 'hecho'
  return (
    <Box aria-label={NOMBRE_DE_ESTADO[paso.estado]}
      sx={{ width: 24, height: 24, flexShrink: 0, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700,
        border: `2px ${paso.obligatorio ? 'solid' : 'dashed'} ${color}`, bgcolor: lleno ? color : 'transparent',
        color: lleno ? paleta.sobrePrimario : color }}>{lleno ? '✓' : n}</Box>
  )
}

/** La franja entera. `detalle` lo pinta el módulo: ahí van sus botones y su prompt. */
export function FranjaDeRuta<P extends PasoDeRuta>({ ruta, titulo, paleta, abierta, alAlternar, elegido, alElegir, detalle, etiqueta }: {
  ruta: RutaCompuesta<P>
  /** «La ruta del escrito», «La ruta del proyecto de ley». */
  titulo: string
  paleta: Record<string, string>
  abierta: boolean
  alAlternar: () => void
  elegido: string | null
  alElegir: (id: string) => void
  detalle: (paso: P) => ReactNode
  /** El `aria-label` de la sección; por omisión, el título. */
  etiqueta?: string
}) {
  const i = pasoAbiertoDe(ruta, elegido)
  const etapa = lineaDeEtapa(ruta)
  const fuera = programasPendientes(ruta)
  return (
    <Box component="section" aria-label={etiqueta ?? titulo}
      sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper', overflow: 'hidden' }}>
      <ButtonBase onClick={alAlternar} aria-expanded={abierta}
        sx={{ width: '100%', minHeight: 48, px: 1.5, py: 1, display: 'flex', alignItems: 'center', gap: 1.5, textAlign: 'left', justifyContent: 'flex-start' }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{titulo}
            <Box component="span" sx={{ fontWeight: 400, color: paleta.textoTenue }}> · {avanceDe(ruta)}</Box></Typography>
          <Typography sx={{ fontSize: 12, color: paleta.textoSecundario, whiteSpace: { xs: 'normal', sm: 'nowrap' }, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {etapa && <Box component="span" sx={{ color: paleta.textoTenue }}>{etapa} — </Box>}{ruta.linea}</Typography>
          <BarraDeRuta ruta={ruta} paleta={paleta} />
        </Box>
        <Typography sx={{ fontSize: 13, color: 'text.secondary', flexShrink: 0 }}>{abierta ? 'Ocultar' : 'Ver'}</Typography>
      </ButtonBase>
      {abierta && (
        <>
          {fuera.length > 0 && (
            <Typography sx={{ fontSize: 12, color: paleta.textoTenue, px: 1.5, pb: 1 }}>
              Fuera de Qillqa: {fuera.map((p) => `${p.nombre}${p.pendientes && p.pendientes > 1 ? ` (${p.pendientes} pasos)` : ''}`).join(' · ')}.
              {fuera.every((p) => p.sincroniza) ? ' Lo que haga allá vuelve solo.' : ''}
            </Typography>
          )}
          <Box sx={{ borderTop: '1px solid', borderColor: 'divider', display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(220px, 300px) minmax(0, 1fr)' } }}>
            <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0.5, borderRight: { md: '1px solid' }, borderColor: { md: 'divider' } }}>
              {ruta.pasos.map((p, k) => (
                <li key={p.id}>
                  <ButtonBase onClick={() => alElegir(p.id)} aria-current={k === i ? 'step' : undefined}
                    sx={{ width: '100%', minHeight: 44, px: 1, py: 0.5, borderRadius: 1.5, gap: 1, justifyContent: 'flex-start', textAlign: 'left',
                      bgcolor: k === i ? paleta.velo : 'transparent' }}>
                    <PuntoDePaso paso={p} n={k + 1} paleta={paleta} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: 13, fontWeight: k === ruta.actual ? 700 : 500, color: p.obligatorio ? 'text.primary' : 'text.secondary' }}>
                        {p.nombre}{p.obligatorio ? '' : ' (opcional)'}</Typography>
                      <Typography sx={{ fontSize: 12, color: paleta.textoTenue, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.cuenta}</Typography>
                    </Box>
                  </ButtonBase>
                  {/* En el celular, el paso abierto se lee debajo de su fila. */}
                  {k === i && <Box sx={{ display: { xs: 'block', md: 'none' }, px: 1.5, pb: 1.5 }}>{detalle(p)}</Box>}
                </li>
              ))}
            </Box>
            <Box sx={{ display: { xs: 'none', md: 'block' }, p: 2 }}>{ruta.pasos[i] && detalle(ruta.pasos[i])}</Box>
          </Box>
        </>
      )}
    </Box>
  )
}
