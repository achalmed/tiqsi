/**
 * EL MOSAICO (2026-12-13, Edison, con paneles de ejemplo a la vista: «un cambio visual muy radical»; y luego: «cada módulo
 * de acuerdo a su realidad, no todos los módulos son iguales»). Nació en el Inicio de Qillqa y aquí queda lo común, para
 * que cada módulo componga SU pantalla con las mismas piezas: una bandeja no se arma como un tablero ni como una agenda,
 * pero todas hablan igual.
 *
 * El contraste no lo pone el color: lo ponen las superficies claras y las de TINTA (fondo `text.primary`, letra
 * `background.paper`; como salen del tema, en la apariencia oscura se invierten solas). Una sola pieza en tinta por
 * pantalla: la que manda. El color queda para lo que dice algo (vencido, observado) y entra por `alerta`, sin relleno.
 *
 *   · `FICHA`, `FICHA_MENOR`, `TINTA`: las superficies (radio 20 a 24, o 16 la menor; borde fino).
 *   · `aTinta`: una ficha de rejilla en la que se hace clic pasa a tinta al acercar el cursor.
 *   · `filaVelo` y `filaElegida`: la fila de una lista densa responde con un velo; la elegida va en tinta.
 *   · `FranjaTitulo`: la cabecera de un módulo (rótulo, título grande, línea de contexto con cifras, y a la derecha lo
 *     que el módulo ponga: cifras en línea, buscador, la acción principal).
 *   · `CifraEnLinea`: una cifra con su rótulo en dos líneas, para la derecha de la franja.
 *   · `TarjetaTinta`: LA cifra del módulo con su desglose en barras finas que filtran.
 *   · `Tesela`: una cifra en su ficha pequeña; en fila, resumen que filtra (una de ellas, la que manda, en tinta).
 *   · `CapsulaCifra`: cápsula de tinta con cifra y rótulo, que se toca y se marca como filtro puesto.
 *   · `Anillo`: avance de 0 a 1 que se dibuja al entrar.
 *   · `BotonRedondo`: la acción secundaria, redonda y con su `title`.
 *   · `VacioFicha`: el estado vacío o de carga con la misma presencia (ícono en ficha, una línea, una acción).
 *
 * Solo usa Box, ButtonBase y Typography (el anfitrión no preempaqueta lo que importa Tiqsi web; ver `estilo.tsx`), y no
 * lee `PALETA`: todo sale de los tokens del tema, así vale también dentro de `SiempreOscuro`.
 */
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { CURVA, Cuenta, entrada } from './movimiento'
import { parteDe, partesVisibles, rotuloDe, type ParteContexto } from './mosaicoPuro'

export { caben, parteDe, partesVisibles } from './mosaicoPuro'
export type { ParteContexto } from './mosaicoPuro'

const QUIETO = '@media (prefers-reduced-motion: reduce)'
const DEDO = '@media (pointer: coarse)'
/** La sombra suave de una franja o de una ficha que flota apenas. */
export const SOMBRA = '0 1px 2px rgba(0, 0, 0, .04), 0 4px 16px rgba(0, 0, 0, .06)'
const SOMBRA_FLOTANTE = '0 2px 6px rgba(0, 0, 0, .08), 0 12px 32px rgba(0, 0, 0, .14)'
/** Un velo que se ve igual sobre papel y sobre tinta. */
const VELO = 'rgba(127, 127, 127, .22)'
const RIEL = 'rgba(127, 127, 127, .35)'

/** Tarjeta del mosaico: superficie con el radio grande. */
export const FICHA = { borderRadius: { xs: '20px', sm: '24px' }, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', minWidth: 0 } as const
/** La tarjeta pequeña (una tesela, la tarjeta de un tablero, un panel lateral). */
export const FICHA_MENOR = { ...FICHA, borderRadius: '16px' } as const
/** La que manda: fondo de tinta y letra de papel. */
export const TINTA = { ...FICHA, borderColor: 'transparent', bgcolor: 'text.primary', color: 'background.paper' } as const

/** Una ficha de rejilla en la que se hace clic: al acercar el cursor (o al enfocarla) pasa a tinta y se levanta. Dentro,
 *  `.ficha-icono` invierte su relleno, `.ficha-nota` deja su gris y `.ficha-accesos` asoma (con el dedo están siempre). */
export const aTinta = {
  transition: 'background-color .2s, color .2s, border-color .2s, box-shadow .2s, transform .2s',
  '& .ficha-icono': { transition: 'background-color .2s, color .2s' },
  '& .ficha-nota': { transition: 'color .2s' },
  '@media (hover: hover)': {
    '& .ficha-accesos': { opacity: 0, transform: 'translateY(4px)', transition: 'opacity .18s, transform .18s' },
    '&:hover, &:focus-within': { bgcolor: 'text.primary', color: 'background.paper', borderColor: 'transparent', boxShadow: SOMBRA_FLOTANTE, transform: 'translateY(-3px)' },
    '&:hover .ficha-icono, &:focus-within .ficha-icono': { bgcolor: 'background.paper', color: 'text.primary' },
    '&:hover .ficha-nota, &:focus-within .ficha-nota': { color: 'inherit', opacity: 0.72 },
    '&:hover .ficha-accesos, &:focus-within .ficha-accesos': { opacity: 1, transform: 'none' },
  },
  // Lleva también `animation: none`: esparcido DESPUÉS de `entrada()`, esta clave pisa a la suya.
  [QUIETO]: { animation: 'none', transition: 'none', '&:hover, &:focus-within': { transform: 'none' } },
} as const

/** La fila de una lista densa: un velo al pasar el cursor, nada más (la lista sigue siendo densa). */
export const filaVelo = { transition: 'background-color .15s', '&:hover': { bgcolor: 'action.hover' }, [QUIETO]: { transition: 'none' } } as const
/** La fila elegida de una lista con ficha al lado (una conversación, un documento recibido): en tinta. Lo de dentro que
 *  lleve `color: text.secondary` debe heredar: se le pone `.fila-tenue`. */
export const filaElegida = {
  bgcolor: 'text.primary', color: 'background.paper', borderColor: 'transparent',
  '&:hover': { bgcolor: 'text.primary' },
  '& .fila-tenue, & .MuiTypography-root': { color: 'inherit' },
  '& .fila-tenue': { opacity: 0.72 },
} as const

/** Anillo de avance: se dibuja al entrar. `parte` de 0 a 1. Hereda el color del texto (vale sobre tinta). */
export function Anillo({ parte, tamano = 68, grosor = 6, children }: { parte: number; tamano?: number; grosor?: number; children?: ReactNode }) {
  const tope = Math.min(1, Math.max(0, Number.isFinite(parte) ? parte : 0))
  const [p, setP] = useState(0)
  useEffect(() => { const t = requestAnimationFrame(() => setP(tope)); return () => cancelAnimationFrame(t) }, [tope])
  const r = (tamano - grosor - 2) / 2
  const largo = 2 * Math.PI * r
  return (
    <Box sx={{ position: 'relative', width: tamano, height: tamano, flexShrink: 0 }}>
      <Box component="svg" viewBox={`0 0 ${tamano} ${tamano}`} sx={{ width: tamano, height: tamano, transform: 'rotate(-90deg)', display: 'block' }} aria-hidden>
        <circle cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={grosor} />
        <Box component="circle" cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke="currentColor" strokeWidth={grosor} strokeLinecap="round"
          strokeDasharray={largo} strokeDashoffset={largo * (1 - p)} sx={{ transition: `stroke-dashoffset .9s ${CURVA}`, [QUIETO]: { transition: 'none' } }} />
      </Box>
      <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: tamano >= 60 ? 14 : 12, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
        {children ?? <span><Cuenta n={Math.round(tope * 100)} />%</span>}
      </Box>
    </Box>
  )
}

/** La acción secundaria: un botón redondo con su `title`. `relleno` lo pone en tinta (o en papel, `sobreTinta`). */
export function BotonRedondo({ titulo, alPulsar, children, relleno, sobreTinta, tamano = 40, ruta, sx }: {
  titulo: string
  /** Recibe el evento: sirve para anclar un menú al botón. */
  alPulsar?: (ev: MouseEvent<HTMLElement>) => void
  children: ReactNode; relleno?: boolean; sobreTinta?: boolean; tamano?: number
  /** `data-ruta`: lo que se arrastra a otro panel de la vista dividida. */
  ruta?: string; sx?: object
}) {
  const lleno = relleno ? (sobreTinta ? { bgcolor: 'background.paper', color: 'text.primary', borderColor: 'transparent' } : { bgcolor: 'text.primary', color: 'background.paper', borderColor: 'transparent' }) : {}
  return (
    <ButtonBase title={titulo} aria-label={titulo} data-ruta={ruta} onClick={alPulsar} focusRipple
      sx={{ width: tamano, height: tamano, borderRadius: '50%', flexShrink: 0, border: '1px solid', borderColor: sobreTinta ? 'currentColor' : 'divider', color: 'inherit',
        transition: 'background-color .15s, color .15s, transform .18s', '& svg': { fontSize: Math.round(tamano / 2) },
        [DEDO]: { minWidth: 44, minHeight: 44 },
        '&:hover': relleno ? { transform: 'translate(1px, -1px)' } : { bgcolor: VELO },
        [QUIETO]: { transition: 'none', '&:hover': { transform: 'none' } }, ...lleno, ...sx }}>
      {children}
    </ButtonBase>
  )
}

/** La línea de contexto de una franja: cifras con su rótulo, separadas por un punto medio; las que llevan a su lugar
 *  se tocan. Con todo en cero dice `vacio`. */
export function LineaContexto({ partes, vacio, antes }: { partes: (ParteContexto | false | null | undefined)[]; vacio?: string; antes?: ReactNode }) {
  const visibles = partesVisibles(partes)
  return (
    <Typography component="p" sx={{ m: 0, fontSize: 14, color: 'text.secondary', lineHeight: 1.6 }}>
      {antes}
      {visibles.length === 0 && !antes && vacio}
      {visibles.map((x, i) => (
        <Box component="span" key={x.texto}>
          {(i > 0 || antes) && ' · '}
          <Box component={x.alPulsar ? 'button' : 'span'} type={x.alPulsar ? 'button' : undefined} onClick={x.alPulsar}
            sx={{ font: 'inherit', color: 'inherit', background: 'none', border: 0, p: 0, m: 0, whiteSpace: 'nowrap', cursor: x.alPulsar ? 'pointer' : 'inherit',
              ...(x.alPulsar ? { '&:hover': { color: 'text.primary', textDecoration: 'underline' }, '&:focus-visible': { outline: '2px solid', outlineOffset: 2, borderRadius: '4px' } } : {}) }}>
            <Box component="span" sx={{ fontWeight: 600, color: x.alerta ? 'error.main' : 'text.primary' }}><Cuenta n={x.n} /></Box> {rotuloDe(x)}
          </Box>
        </Box>
      ))}
    </Typography>
  )
}

/**
 * LA FRANJA DE TÍTULO de un módulo: una cápsula ancha con el rótulo en mayúsculas (opcional), el título grande y su línea
 * de contexto con cifras reales; a la derecha, lo que el módulo ponga (cifras en línea, el buscador, la acción
 * principal). En el celular y en un panel angosto de la vista dividida se compacta y la derecha baja a su propia línea.
 * `plana`: sin caja (el título sobre el fondo de la página), para pantallas donde la caja la pone lo de abajo.
 */
export function FranjaTitulo({ rotulo, titulo, tras, contexto, vacio, nota, children, plana, portada, compacta, apilada, orden = 0, sx }: {
  rotulo?: ReactNode; titulo: ReactNode
  /** Lo que acompaña al título en su misma línea (una marca, un selector pequeño). */
  tras?: ReactNode
  /** Las cifras del contexto (o un nodo ya armado). */
  contexto?: (ParteContexto | false | null | undefined)[] | ReactNode
  /** Lo que dice la línea de contexto cuando todas las cifras valen 0. */
  vacio?: string
  /** Texto que abre la línea de contexto, antes de las cifras. */
  nota?: ReactNode
  /** La derecha de la franja. */
  children?: ReactNode
  plana?: boolean
  /** La franja de la portada (el Inicio): el título un punto más grande y más aire. */
  portada?: boolean
  /** El título un punto más chico (la cabecera de un panel o de una lista, no de toda la pantalla). */
  compacta?: boolean
  /** La derecha va siempre debajo del título, a todo el ancho. */
  apilada?: boolean
  orden?: number; sx?: object
}) {
  const caja = plana
    ? { px: { xs: 0.5, sm: 1 }, py: { xs: 0.5, sm: 1 } }
    : { ...FICHA, borderRadius: { xs: '20px', md: '28px' }, boxShadow: SOMBRA, px: portada ? { xs: 2, sm: 4 } : { xs: 2, md: 3, lg: 4 }, py: portada ? { xs: 2, sm: 3 } : { xs: 1.75, md: 2.25, lg: 2.75 } }
  return (
    <Box component="header" sx={{ ...caja, minWidth: 0, display: 'flex', alignItems: apilada ? 'stretch' : { xs: 'stretch', md: 'center' }, flexDirection: apilada ? 'column' : { xs: 'column', md: 'row' }, gap: apilada ? 1.5 : { xs: 1.5, md: 3 }, ...entrada(orden), ...sx }}>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        {rotulo && <Typography component="p" sx={{ m: 0, fontSize: 12, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: 'text.secondary' }}>{rotulo}</Typography>}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: rotulo ? 0.5 : 0, minWidth: 0 }}>
          <Typography component="h2" sx={{ m: 0, fontSize: portada ? { xs: 28, sm: 40, lg: 46 } : compacta ? { xs: 22, md: 26 } : { xs: 26, sm: 30, md: 34, lg: 40 }, fontWeight: 600, lineHeight: 1.1, letterSpacing: '-0.035em', minWidth: 0, overflowWrap: 'anywhere' }}>{titulo}</Typography>
          {tras}
        </Box>
        {(contexto != null || nota || vacio) && (
          <Box sx={{ mt: { xs: 0.5, md: 0.75 } }}>
            {Array.isArray(contexto) || contexto == null
              ? <LineaContexto partes={(contexto as (ParteContexto | false | null | undefined)[] | undefined) ?? []} vacio={vacio} antes={nota} />
              : <Typography component="div" sx={{ fontSize: 14, color: 'text.secondary', lineHeight: 1.6 }}>{contexto}</Typography>}
          </Box>
        )}
      </Box>
      {children && <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: { xs: 1, md: 1.5 }, flexShrink: 0, minWidth: 0, ...(apilada ? {} : { maxWidth: { md: '60%' }, justifyContent: { md: 'flex-end' } }) }}>{children}</Box>}
    </Box>
  )
}

/** Una cifra en la derecha de la franja: el número y, al lado, su rótulo en una o dos líneas. Se toca si lleva a algo. */
export function CifraEnLinea({ n, valor, rotulo, alPulsar, activa, alerta, titulo, formato }: {
  n?: number; valor?: string; rotulo: string; alPulsar?: () => void; activa?: boolean; alerta?: boolean; titulo?: string; formato?: (v: number) => string
}) {
  return (
    <ButtonBase onClick={alPulsar} disabled={!alPulsar} title={titulo} aria-pressed={alPulsar ? Boolean(activa) : undefined} focusRipple={Boolean(alPulsar)}
      sx={{ display: 'flex', alignItems: 'center', gap: 1, textAlign: 'left', borderRadius: '14px', px: 1.25, py: 0.5, minHeight: 44, color: 'inherit', flexShrink: 0,
        border: '1px solid', borderColor: activa ? 'text.primary' : 'transparent', '&.Mui-disabled': { color: 'inherit' },
        ...(alPulsar ? { '&:hover': { bgcolor: 'action.hover' } } : {}) }}>
      <Box component="span" sx={{ fontSize: { xs: 20, md: 22 }, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: alerta ? 'error.main' : 'inherit' }}>
        {n != null ? <Cuenta n={n} formato={formato} /> : valor}
      </Box>
      <Box component="span" sx={{ fontSize: 12, lineHeight: 1.25, color: 'text.secondary', maxWidth: 92 }}>{rotulo}</Box>
    </ButtonBase>
  )
}

export interface FilaTinta {
  texto: string
  n: number
  alPulsar?: () => void
  /** El filtro de esta fila está puesto. */
  activa?: boolean
  titulo?: string
  /** `data-ruta` (vista dividida). */
  ruta?: string
  formato?: (v: number) => string
}

/**
 * LA TARJETA EN TINTA: la cifra que manda en la pantalla, con su título, su nota, y debajo (o al costado, `horizontal`)
 * su desglose en filas con una barra fina; cada fila lleva a su filtro. La barra mide contra `total` (por omisión, la
 * cifra): una fila mayor que el total llena su barra, no la desborda. Una sola por pantalla.
 */
export function TarjetaTinta({ titulo, nota, cifra, valor, unidad, formato, filas = [], total, alAbrir, etiquetaAbrir, rutaAbrir, icono, horizontal, children, orden = 0, sx }: {
  titulo: ReactNode; nota?: ReactNode
  cifra?: number
  /** En vez de `cifra`, un texto ya armado (una fecha, «S/ 1 200.00» sin contar). */
  valor?: ReactNode
  unidad?: ReactNode; formato?: (v: number) => string
  filas?: (FilaTinta | false | null | undefined)[]
  total?: number
  alAbrir?: () => void; etiquetaAbrir?: string; rutaAbrir?: string
  /** El ícono del botón redondo de abrir (por omisión, una flecha hacia afuera). */
  icono?: ReactNode
  /** La cifra a la izquierda y las filas a la derecha (cuando la tarjeta es ancha y baja). */
  horizontal?: boolean
  children?: ReactNode; orden?: number; sx?: object
}) {
  const lista = filas.filter(Boolean) as FilaTinta[]
  const base = total ?? cifra ?? 0
  return (
    <Box component="section" aria-label={typeof titulo === 'string' ? titulo : undefined}
      sx={{ ...TINTA, p: { xs: 2, md: 2.5, lg: 3 }, display: 'flex', flexDirection: 'column', gap: { xs: 1.5, md: 2 }, ...entrada(orden), ...sx }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h3" sx={{ m: 0, fontSize: 16, fontWeight: 600, lineHeight: 1.3 }}>{titulo}</Typography>
          {nota && <Typography sx={{ fontSize: 13, opacity: 0.72, lineHeight: 1.4 }}>{nota}</Typography>}
        </Box>
        {alAbrir && (
          <BotonRedondo titulo={etiquetaAbrir ?? 'Abrir'} alPulsar={alAbrir} ruta={rutaAbrir} relleno sobreTinta>
            {icono ?? <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={{ width: 20, height: 20, fill: 'currentColor' }}><path d="M6 6v2h8.59L5 17.59 6.41 19 16 9.41V18h2V6z" /></Box>}
          </BotonRedondo>
        )}
      </Box>
      <Box sx={{ display: 'grid', gap: { xs: 1.5, md: 2 }, alignItems: 'end', flex: 1,
        gridTemplateColumns: horizontal && lista.length ? { xs: 'minmax(0, 1fr)', sm: 'auto minmax(0, 1fr)' } : 'minmax(0, 1fr)' }}>
        {(cifra != null || valor != null) && (
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap', minWidth: 0 }}>
            <Box sx={{ fontSize: horizontal ? { xs: 40, md: 48, lg: 56 } : { xs: 44, md: 52, lg: 64 }, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
              {cifra != null ? <Cuenta n={cifra} formato={formato} /> : valor}
            </Box>
            {unidad && <Box sx={{ fontSize: 14, opacity: 0.72 }}>{unidad}</Box>}
          </Box>
        )}
        {lista.length > 0 && (
          <Box sx={{ display: 'grid', gap: 0.25, minWidth: 0, mt: horizontal ? 0 : 'auto' }}>
            {lista.map((f) => (
              <ButtonBase key={f.texto} data-ruta={f.ruta} onClick={f.alPulsar} disabled={!f.alPulsar} title={f.titulo} aria-pressed={f.alPulsar ? Boolean(f.activa) : undefined}
                sx={{ display: 'grid', gridTemplateColumns: 'minmax(72px, 104px) minmax(24px, 1fr) auto', alignItems: 'center', gap: 1.5, minHeight: 30, borderRadius: '8px', px: 0.75, mx: -0.75, textAlign: 'left', color: 'inherit', fontSize: 13,
                  bgcolor: f.activa ? RIEL : 'transparent', fontWeight: f.activa ? 600 : 400, '&.Mui-disabled': { color: 'inherit' },
                  [DEDO]: { minHeight: 44 }, ...(f.alPulsar ? { '&:hover': { bgcolor: f.activa ? RIEL : VELO } } : {}) }}>
                <Box component="span" sx={{ opacity: f.activa ? 1 : 0.8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.texto}</Box>
                <Box component="span" sx={{ height: 4, borderRadius: 2, bgcolor: RIEL, overflow: 'hidden' }}>
                  <Box component="span" sx={{ display: 'block', height: '100%', borderRadius: 2, bgcolor: 'currentColor', width: `${parteDe(f.n, base) * 100}%`, transition: `width .8s ${CURVA}`, [QUIETO]: { transition: 'none' } }} />
                </Box>
                <Box component="span" sx={{ textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums', minWidth: 28, whiteSpace: 'nowrap' }}>{f.formato ? f.formato(f.n) : f.n.toLocaleString('es-PE')}</Box>
              </ButtonBase>
            ))}
          </Box>
        )}
      </Box>
      {children}
    </Box>
  )
}

/**
 * UNA TESELA: una cifra en su ficha pequeña (rótulo arriba, número grande, una nota y, si mide algo, una barra fina).
 * En fila hacen el resumen de una lista, y cada una filtra: la que manda va en `tinta`; la del filtro puesto lleva un
 * anillo. Sin `alPulsar` es solo una cifra.
 */
export function Tesela({ etiqueta, n, valor, formato, nota, tinta, activa, alerta, aviso, alPulsar, parte, titulo, icono, orden, sx }: {
  etiqueta: string; n?: number; valor?: ReactNode; formato?: (v: number) => string; nota?: ReactNode
  tinta?: boolean; activa?: boolean
  /** La cifra urge (vencido, observado): el número va en el color de error del tema. */
  alerta?: boolean
  /** La cifra pide atención sin ser un error (por revisar): el número va en el color de aviso del tema. */
  aviso?: boolean
  alPulsar?: () => void
  /** De 0 a 1: la barra fina del pie. */
  parte?: number
  titulo?: string; icono?: ReactNode; orden?: number; sx?: object
}) {
  return (
    <ButtonBase onClick={alPulsar} disabled={!alPulsar} title={titulo} aria-pressed={alPulsar ? Boolean(activa) : undefined} focusRipple={Boolean(alPulsar)}
      sx={{ ...(tinta ? TINTA : FICHA), borderRadius: '16px', display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'space-between', textAlign: 'left', gap: 0.75,
        px: { xs: 1.5, md: 2 }, py: { xs: 1.25, md: 1.5 }, minHeight: { xs: 76, md: 88 }, '&.Mui-disabled': { color: tinta ? 'background.paper' : 'inherit' },
        outline: activa ? '2px solid' : 'none', outlineColor: 'text.primary', outlineOffset: 2,
        transition: 'transform .18s, box-shadow .18s, border-color .18s',
        ...(alPulsar ? { '&:hover': { transform: 'translateY(-2px)', boxShadow: SOMBRA_FLOTANTE, borderColor: tinta ? 'transparent' : 'text.secondary' } } : {}),
        [QUIETO]: { transition: 'none', '&:hover': { transform: 'none' } }, ...(orden != null ? entrada(orden) : {}), ...sx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 12, lineHeight: 1.3, color: tinta ? 'inherit' : 'text.secondary', opacity: tinta ? 0.72 : 1, minWidth: 0 }}>
        {icono && <Box component="span" sx={{ display: 'flex', '& svg': { fontSize: 16 } }}>{icono}</Box>}
        <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{etiqueta}</Box>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, flexWrap: 'wrap', minWidth: 0 }}>
        <Box component="span" sx={{ fontSize: { xs: 22, md: 26 }, fontWeight: 600, lineHeight: 1.1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: tinta ? 'inherit' : alerta ? 'error.main' : aviso ? 'warning.main' : 'inherit' }}>
          {n != null ? <Cuenta n={n} formato={formato} /> : valor}
        </Box>
        {nota && <Box component="span" sx={{ fontSize: 12, lineHeight: 1.3, color: tinta ? 'inherit' : 'text.secondary', opacity: tinta ? 0.72 : 1, minWidth: 0 }}>{nota}</Box>}
      </Box>
      {parte != null && (
        <Box component="span" sx={{ display: 'block', height: 4, borderRadius: 2, bgcolor: RIEL, overflow: 'hidden' }}>
          <Box component="span" sx={{ display: 'block', height: '100%', borderRadius: 2, bgcolor: 'currentColor', width: `${Math.min(1, Math.max(0, parte)) * 100}%`, transition: `width .8s ${CURVA}`, [QUIETO]: { transition: 'none' } }} />
        </Box>
      )}
    </ButtonBase>
  )
}

/** La fila de teselas: en pantalla ancha se reparten el ancho; en el celular se deslizan de lado (ninguna se parte). */
export function FilaTeselas({ children, etiqueta, minimo = 148, sx }: { children: ReactNode; etiqueta?: string; minimo?: number; sx?: object }) {
  return (
    <Box role="group" aria-label={etiqueta}
      sx={{ display: 'grid', gap: { xs: 1, md: 1.5 }, gridAutoFlow: { xs: 'column', md: 'row' }, gridAutoColumns: { xs: `minmax(${minimo}px, 1fr)` },
        gridTemplateColumns: { md: `repeat(auto-fit, minmax(${minimo}px, 1fr))` }, overflowX: { xs: 'auto', md: 'visible' }, scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' },
        // El anillo del filtro puesto y la sombra al levantarse no se recortan al deslizar.
        p: { xs: '4px', md: 0 }, m: { xs: '-4px', md: 0 }, ...sx }}>
      {children}
    </Box>
  )
}

/** Cápsula de tinta con su cifra y su rótulo: se toca para ir a su lugar o para filtrar; con el filtro puesto lleva
 *  un anillo. `clara` la deja en papel (cuando la tinta ya la tiene otra pieza de la pantalla). */
export function CapsulaCifra({ n, valor, rotulo, alPulsar, activa, titulo, formato, clara, ruta, sx }: {
  n?: number; valor?: ReactNode; rotulo: string; alPulsar?: () => void; activa?: boolean; titulo?: string; formato?: (v: number) => string; clara?: boolean; ruta?: string; sx?: object
}) {
  return (
    <ButtonBase data-ruta={ruta} onClick={alPulsar} disabled={!alPulsar} title={titulo} aria-pressed={alPulsar ? Boolean(activa) : undefined} focusRipple={Boolean(alPulsar)}
      sx={{ ...(clara ? FICHA : TINTA), borderRadius: '16px', display: 'block', textAlign: 'left', px: 1.75, py: 1.5, '&.Mui-disabled': { color: clara ? 'inherit' : 'background.paper' },
        outline: activa ? '2px solid' : 'none', outlineColor: 'text.primary', outlineOffset: 2, transition: 'transform .18s, box-shadow .18s',
        ...(alPulsar ? { '&:hover': { transform: 'translateY(-2px)', boxShadow: SOMBRA_FLOTANTE } } : {}), [QUIETO]: { transition: 'none', '&:hover': { transform: 'none' } }, ...sx }}>
      <Box sx={{ fontSize: { xs: 22, sm: 26 }, fontWeight: 600, lineHeight: 1.1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{n != null ? <Cuenta n={n} formato={formato} /> : valor}</Box>
      <Box sx={{ fontSize: 12, opacity: clara ? 1 : 0.72, color: clara ? 'text.secondary' : 'inherit', mt: 0.25, lineHeight: 1.3 }}>{rotulo}</Box>
    </ButtonBase>
  )
}

/** El estado vacío o de carga con la presencia del mosaico: el ícono en su ficha, una línea (y otra tenue), una acción. */
export function VacioFicha({ icono, titulo, texto, accion, sx }: { icono?: ReactNode; titulo: string; texto?: ReactNode; accion?: ReactNode; sx?: object }) {
  return (
    <Box sx={{ py: { xs: 5, md: 7 }, px: 3, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, ...entrada(0), ...sx }}>
      {icono && <Box sx={{ width: 56, height: 56, borderRadius: '18px', display: 'grid', placeItems: 'center', border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', color: 'text.secondary', mb: 0.5, '& svg': { fontSize: 26 } }}>{icono}</Box>}
      <Typography sx={{ fontWeight: 600, fontSize: 16, letterSpacing: '-0.01em' }}>{titulo}</Typography>
      {texto && <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 380 }}>{texto}</Typography>}
      {accion && <Box sx={{ mt: 1 }}>{accion}</Box>}
    </Box>
  )
}
