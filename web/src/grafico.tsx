/**
 * Gráficos de la plataforma en SVG, sin dependencias (2026-11-08; antes `GraficoBarras` vivía en la analítica de la Mesa de
 * Partes y aquí lo comparten todos los módulos y el motor de consolidados): barras horizontales con su valor y, para una
 * serie en el tiempo, columnas por periodo. Se ven igual en el celular, se descargan como SVG o PNG y el PNG se copia al
 * portapapeles (Edison: «copiar o descargar imagen»). Nada se calcula aquí: el módulo trae los totales ya contados.
 */
import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import { PALETA } from './index'
import { marcaDeImagen, partirEtiqueta } from './rotulos'
import { CuadroCursor, LineasCuadro, resaltar, turno, useCuadro } from './cursor'

/** Una marca a la que se llega con Tab: Intro o espacio hacen lo que el clic. */
const conTeclado = (hacer?: () => void) => (e: KeyboardEvent) => { if (hacer && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); hacer() } }
const TABULAR = { fontVariantNumeric: 'tabular-nums' } as const

export interface Barra {
  valor: string
  etiqueta: string
  total: number
  /** Un segundo número que se muestra junto al total (una suma de montos). */
  detalle?: string
}

const nombreDe = (titulo: string) => `grafico-${titulo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`

/** Alto de la franja de la marca al pie de una imagen exportada. */
const PIE_MARCA = 18

/** El SVG como texto con la marca de Qillqa al pie, a la derecha, pequeña y gris (solo en lo que se copia o descarga; en
 *  pantalla el gráfico no la lleva). */
function conMarca(svg: SVGSVGElement, ancho: number, alto: number): string {
  const copia = svg.cloneNode(true) as SVGSVGElement
  copia.setAttribute('viewBox', `0 0 ${ancho} ${alto + PIE_MARCA}`)
  copia.setAttribute('width', String(ancho))
  copia.setAttribute('height', String(alto + PIE_MARCA))
  copia.style.maxWidth = ''
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'text')
  t.setAttribute('x', String(ancho - 4))
  t.setAttribute('y', String(alto + PIE_MARCA - 5))
  t.setAttribute('font-size', '9')
  t.setAttribute('text-anchor', 'end')
  t.setAttribute('fill', PALETA.textoTenue || PALETA.textoSecundario || '#888')
  t.textContent = marcaDeImagen()
  copia.appendChild(t)
  return new XMLSerializer().serializeToString(copia)
}

function svgAPng(svg: SVGSVGElement, ancho: number, altoGrafico: number): Promise<Blob | null> {
  const texto = conMarca(svg, ancho, altoGrafico)
  const alto = altoGrafico + PIE_MARCA
  return new Promise((resolver) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = ancho * 2
      c.height = alto * 2
      const g = c.getContext('2d')
      if (!g) return resolver(null)
      g.fillStyle = PALETA.superficie || '#ffffff'   // el fondo del tema: el texto se lee igual en claro y en oscuro
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(img, 0, 0, c.width, c.height)
      c.toBlob((b) => resolver(b), 'image/png')
    }
    img.onerror = () => resolver(null)
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(texto)}`
  })
}

function bajar(blob: Blob, nombre: string): void {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** Los botones de todo gráfico: descargar PNG o SVG y copiar la imagen (PNG) al portapapeles. */
export function AccionesGrafico({ svg, titulo, ancho, alto, alAvisar, extra }: {
  svg: () => SVGSVGElement | null
  titulo: string
  ancho: number
  alto: number
  alAvisar?: (texto: string, error?: boolean) => void
  extra?: ReactNode
}) {
  const descargar = async (formato: 'svg' | 'png') => {
    const s = svg()
    if (!s) return
    if (formato === 'svg') return bajar(new Blob([conMarca(s, ancho, alto)], { type: 'image/svg+xml' }), `${nombreDe(titulo)}.svg`)
    const b = await svgAPng(s, ancho, alto)
    if (b) bajar(b, `${nombreDe(titulo)}.png`)
  }
  const copiar = async () => {
    const s = svg()
    if (!s) return
    try {
      const b = await svgAPng(s, ancho, alto)
      if (!b || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) throw new Error('Este navegador no copia imágenes.')
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })])
      alAvisar?.('Imagen copiada: péguela en Word, el chat o una presentación.')
    } catch (e) {
      alAvisar?.(e instanceof Error ? e.message : 'No se pudo copiar la imagen.', true)
    }
  }
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
      <Button size="small" onClick={() => void copiar()}>Copiar imagen</Button>
      <Button size="small" onClick={() => void descargar('png')}>Descargar PNG</Button>
      <Button size="small" onClick={() => void descargar('svg')}>Descargar SVG</Button>
      {extra}
    </Box>
  )
}

/** Barras horizontales: una por valor, con su total (y su detalle) a la derecha; al pulsar una, `alElegir`. */
export function GraficoBarras({ datos, titulo, alElegir, alAvisar, color }: {
  datos: Barra[]
  titulo: string
  alElegir?: (b: Barra) => void
  alAvisar?: (texto: string, error?: boolean) => void
  color?: string
}) {
  const ref = useRef<SVGSVGElement | null>(null)
  const { caja, activa, props } = useCuadro()
  const max = Math.max(1, ...datos.map((d) => d.total))
  // Cada nombre en hasta tres líneas (2026-11-16: antes se cortaba en 28 letras con «…»); la fila crece con sus líneas.
  const ancho = 640
  const etiqueta = 236
  const lineas = datos.map((d) => partirEtiqueta(d.etiqueta, 34, 3))
  const altos = lineas.map((l) => Math.max(24, l.length * 13 + 10))
  const tops = altos.map((_, i) => 26 + altos.slice(0, i).reduce((a, b) => a + b, 0))
  const h = 30 + altos.reduce((a, b) => a + b, 0)
  if (!datos.length) return <Typography variant="body2" color="text.secondary">Sin datos con estos filtros.</Typography>
  const relleno = color || PALETA.guinda || PALETA.texto || '#1D1D1F'   // la tinta (2026-12-13: neutros; el color, solo cuando dice algo)
  const tinta = PALETA.texto || '#333'
  const tenue = PALETA.textoSecundario || '#555'
  const viva = datos.find((d, i) => (d.valor || String(i)) === activa?.clave)
  return (
    <Box>
      <Box ref={caja} sx={{ position: 'relative', ...resaltar(relleno) }}>
        <Box sx={{ overflowX: 'auto' }}>
          <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${ancho} ${h}`} width="100%" style={{ maxWidth: ancho, fontFamily: 'Inter, Roboto, sans-serif' }}>
            <text x={0} y={16} fontSize={13} fontWeight={600} fill={tinta}>{titulo}</text>
            {datos.map((d, i) => {
              const y = tops[i]
              const centro = y + altos[i] / 2
              const w = ((ancho - etiqueta - 90) * d.total) / max
              const ls = lineas[i]
              // La mayor, en tinta plena; las demás, más tenues (2026-12-13): se ve quién va primero sin leer las cifras.
              const mayor = d.total === max
              return (
                <g key={d.valor || i} className="marca" tabIndex={0} role={alElegir ? 'button' : 'img'} aria-label={`${d.etiqueta}: ${d.total}${d.detalle ? `, ${d.detalle}` : ''}`}
                  style={{ cursor: alElegir ? 'pointer' : 'default' }} onClick={() => alElegir?.(d)} onKeyDown={conTeclado(alElegir && (() => alElegir(d)))} {...props(d.valor || String(i))}>
                  <rect x={0} y={y} width={ancho} height={altos[i]} fill="transparent" />
                  <text x={etiqueta - 6} y={centro - ((ls.length - 1) * 13) / 2 + 4} fontSize={11.5} textAnchor="end" fill={mayor ? tinta : tenue}>
                    {ls.map((l, k) => <tspan key={k} x={etiqueta - 6} dy={k ? 13 : 0}>{l}</tspan>)}
                  </text>
                  <rect className="relleno crece-x" style={turno(i)} x={etiqueta} y={centro - 4} width={Math.max(2, w)} height={8} rx={4} fill={relleno} opacity={mayor ? 1 : 0.5} />
                  <text x={etiqueta + Math.max(2, w) + 8} y={centro + 4} fontSize={11.5} fill={tinta} fontWeight={mayor ? 600 : 400} style={TABULAR}>{d.total}{d.detalle ? ` · ${d.detalle}` : ''}</text>
                </g>
              )
            })}
          </svg>
        </Box>
        {activa && viva && <CuadroCursor x={activa.x} y={activa.y} alto={activa.alto} ancho={activa.ancho} sobre><LineasCuadro titulo={viva.etiqueta} valor={`${viva.total.toLocaleString('es-PE')}${viva.detalle ? ` · ${viva.detalle}` : ''}`} /></CuadroCursor>}
      </Box>
      <AccionesGrafico svg={() => ref.current} titulo={titulo} ancho={ancho} alto={h} alAvisar={alAvisar} />
    </Box>
  )
}

/** Columnas por periodo (una serie en el tiempo: por mes, trimestre o año), en el orden en que llegan. */
export function GraficoTemporal({ datos, titulo, alElegir, alAvisar, color }: {
  datos: Barra[]
  titulo: string
  alElegir?: (b: Barra) => void
  alAvisar?: (texto: string, error?: boolean) => void
  color?: string
}) {
  const ref = useRef<SVGSVGElement | null>(null)
  const { caja, activa, props } = useCuadro()
  if (!datos.length) return <Typography variant="body2" color="text.secondary">Sin datos con estos filtros.</Typography>
  const max = Math.max(1, ...datos.map((d) => d.total))
  const ancho = 640
  // El periodo entero (2026-11-16: antes se cortaba en 8 letras); si son muchos o largos, girados, con el margen que piden.
  const girar = datos.length > 8 || datos.some((d) => d.etiqueta.length > 9)
  const largo = Math.max(...datos.map((d) => d.etiqueta.length))
  const margen = { izq: 36, der: 10, arriba: 28, abajo: girar ? Math.min(120, 22 + largo * 4.6) : 42 }
  const h = 178 + margen.abajo
  const paso = (ancho - margen.izq - margen.der) / datos.length
  const relleno = color || PALETA.guinda || PALETA.texto || '#1D1D1F'   // la tinta (2026-12-13: neutros; el color, solo cuando dice algo)
  const tinta = PALETA.texto || '#333'
  const tenue = PALETA.textoSecundario || '#555'
  const viva = datos.find((d, i) => (d.valor || String(i)) === activa?.clave)
  return (
    <Box>
      <Box ref={caja} sx={{ position: 'relative', ...resaltar(relleno) }}>
      <Box sx={{ overflowX: 'auto' }}>
        <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${ancho} ${h}`} width="100%" style={{ maxWidth: ancho, fontFamily: 'Inter, Roboto, sans-serif' }}>
          <text x={0} y={16} fontSize={13} fontWeight={600} fill={tinta}>{titulo}</text>
          <line x1={margen.izq} y1={h - margen.abajo} x2={ancho - margen.der} y2={h - margen.abajo} stroke={PALETA.bordeFuerte || '#999'} strokeWidth={1} />
          {datos.map((d, i) => {
            const alto = ((h - margen.arriba - margen.abajo) * d.total) / max
            // Una columna nunca más ancha que 56: con tres periodos eran bloques (2026-12-13).
            const col = Math.min(paso * 0.7, 56)
            const x = margen.izq + i * paso + (paso - col) / 2
            const y = h - margen.abajo - alto
            return (
              <g key={d.valor || i} className="marca" tabIndex={0} role={alElegir ? 'button' : 'img'} aria-label={`${d.etiqueta}: ${d.total}${d.detalle ? `, ${d.detalle}` : ''}`}
                style={{ cursor: alElegir ? 'pointer' : 'default' }} onClick={() => alElegir?.(d)} onKeyDown={conTeclado(alElegir && (() => alElegir(d)))} {...props(d.valor || String(i))}>
                <rect x={margen.izq + i * paso} y={margen.arriba - 12} width={paso} height={h - margen.arriba + 12} fill="transparent" />
                <rect className="relleno crece-y" style={turno(i)} x={x} y={y} width={col} height={Math.max(1, alto)} rx={2} fill={relleno} opacity={0.85} />
                <text x={x + col / 2} y={y - 4} fontSize={10.5} textAnchor="middle" fill={tinta} style={TABULAR}>{d.total}</text>
                <text x={x + col / 2} y={h - margen.abajo + 14} fontSize={10} textAnchor={girar ? 'end' : 'middle'} fill={tenue}
                  transform={girar ? `rotate(-35 ${x + col / 2} ${h - margen.abajo + 14})` : undefined}>{d.etiqueta}</text>
              </g>
            )
          })}
        </svg>
      </Box>
      {activa && viva && <CuadroCursor x={activa.x} y={activa.y} alto={activa.alto} ancho={activa.ancho} sobre><LineasCuadro titulo={viva.etiqueta} valor={`${viva.total.toLocaleString('es-PE')}${viva.detalle ? ` · ${viva.detalle}` : ''}`} /></CuadroCursor>}
      </Box>
      <AccionesGrafico svg={() => ref.current} titulo={titulo} ancho={ancho} alto={h} alAvisar={alAvisar} />
    </Box>
  )
}

/** Un ranking como lista (2026-12-13): el nombre a la izquierda, una barra fina proporcional que crece al entrar y el
 *  valor a la derecha, con cifras tabulares. La primera va en tinta y las demás más tenues; con `color` (una leyenda: cada
 *  fila es una categoría con su color), todas llevan el suyo. Es HTML, no una imagen: para copiar los datos, la tabla. */
export function ListaBarras({ items, alElegir, etiqueta }: {
  items: { clave: string; nombre: string; valor: number; texto: string; nota?: string; color?: string }[]
  alElegir?: (clave: string) => void
  etiqueta?: string
}) {
  const max = Math.max(...items.map((i) => Math.abs(i.valor)), 0) || 1
  const mayor = Math.max(...items.map((i) => i.valor))
  return (
    <Box role="list" aria-label={etiqueta} sx={{ display: 'flex', flexDirection: 'column', containerType: 'inline-size', ...resaltar() }}>
      {items.map((it, i) => (
        <Box key={it.clave} role="listitem" className="marca" tabIndex={alElegir ? 0 : undefined} onClick={alElegir ? () => alElegir(it.clave) : undefined}
          onKeyDown={conTeclado(alElegir && (() => alElegir(it.clave)))}
          sx={{ display: 'grid', columnGap: 1.25, alignItems: 'center', minHeight: 32, px: 0.5, borderRadius: 1,
            // Angosto (el celular, un panel de la vista dividida): nombre y valor arriba, la barra debajo a todo el ancho.
            gridTemplateColumns: 'minmax(0, 1fr) auto', gridTemplateAreas: '"nombre valor" "barra barra"', rowGap: 0.5, py: 0.75,
            '& > :nth-of-type(1)': { gridArea: 'nombre' }, '& > :nth-of-type(2)': { gridArea: 'barra' }, '& > :nth-of-type(3)': { gridArea: 'valor' },
            '@container (min-width: 440px)': { gridTemplateColumns: 'minmax(96px, 36%) minmax(40px, 1fr) auto', gridTemplateAreas: '"nombre barra valor"', py: 0 },
            cursor: alElegir ? 'pointer' : 'default', '&:focus-visible': { bgcolor: 'action.hover' } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0, fontSize: 13, color: it.color || it.valor === mayor ? 'text.primary' : 'text.secondary' }}>
            {it.color && <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: it.color, flexShrink: 0 }} />}
            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={it.nombre}>{it.nombre}</Box>
          </Box>
          <Box aria-hidden sx={{ height: 6, borderRadius: 3, bgcolor: 'action.hover', overflow: 'hidden' }}>
            <Box className="relleno crece-x" style={turno(i)} sx={{ height: '100%', borderRadius: 3, width: `${Math.max(1.5, (100 * Math.abs(it.valor)) / max)}%`,
              bgcolor: it.color ?? 'text.primary', opacity: it.color || it.valor === mayor ? 1 : 0.45 }} />
          </Box>
          <Box sx={{ textAlign: 'right', fontSize: 13, whiteSpace: 'nowrap', ...TABULAR, fontWeight: it.valor === mayor ? 600 : 400 }}>
            {it.texto}{it.nota && <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400, ml: 1, display: 'inline-block', minWidth: 52 }}>{it.nota}</Box>}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
