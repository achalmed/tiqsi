/**
 * Copiar y exportar una TABLA (2026-11-07; Edison: «debe existir una opción para copiar una tabla completa… pegarse
 * correctamente en Excel, LibreOffice Calc, Word, Markdown… exportar a Excel… copiar o descargar en Markdown»).
 *
 * Un solo menú para toda tabla de la plataforma: el módulo le da la cabecera y las filas (texto o números) y el menú
 * copia la tabla en HTML + TSV (Excel, Calc y Word la reciben con sus columnas), la copia en Markdown, la descarga en
 * CSV (con BOM y «;», lo que Excel en español abre bien) o en Markdown, y pide a Qillqa el Excel
 * (`POST /api/exportar/tabla`, con el título y la fecha en una hoja «Acerca de»). Nada de esto sale de los datos que la
 * tabla ya muestra: lo que se exporta es lo que se ve, con los filtros puestos.
 */
import { useState, type MouseEvent } from 'react'
import IconButton from '@mui/material/IconButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined'
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined'
import { token } from './index'

export type Celda = string | number | boolean | null | undefined
export interface TablaExportable {
  /** El nombre del archivo, sin extensión («casos-2026-11-07»). */
  nombre: string
  /** El título que lleva el Excel y el Markdown. */
  titulo?: string
  cabecera: string[]
  filas: Celda[][]
  /** Texto de contexto (los filtros aplicados), para la hoja «Acerca de» y la cabecera del Markdown. */
  nota?: string
}

const texto = (v: Celda): string => (v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'Sí' : 'No') : String(v))

export function tablaMarkdown(t: TablaExportable): string {
  const celda = (v: Celda) => texto(v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
  const l: string[] = []
  if (t.titulo) l.push(`# ${t.titulo}`, '')
  if (t.nota) l.push(t.nota, '')
  l.push(`| ${t.cabecera.map(celda).join(' | ')} |`, `| ${t.cabecera.map(() => '---').join(' | ')} |`)
  for (const f of t.filas) l.push(`| ${t.cabecera.map((_, i) => celda(f[i])).join(' | ')} |`)
  return l.join('\n') + '\n'
}

export function tablaCsv(t: TablaExportable): string {
  const celda = (v: Celda) => { const s = texto(v); return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  return '﻿' + [t.cabecera, ...t.filas].map((f) => t.cabecera.map((_, i) => celda(f[i])).join(';')).join('\r\n') + '\r\n'
}

export function tablaHtml(t: TablaExportable): string {
  const esc = (v: Celda) => texto(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return `<table><thead><tr>${t.cabecera.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.filas
    .map((f) => `<tr>${t.cabecera.map((_, i) => `<td>${esc(f[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
}

export function tablaTsv(t: TablaExportable): string {
  return [t.cabecera, ...t.filas].map((f) => t.cabecera.map((_, i) => texto(f[i]).replace(/\t/g, ' ').replace(/\r?\n/g, ' ')).join('\t')).join('\n')
}

/** Copia la tabla para pegarla con columnas en Excel, Calc o Word (HTML) y en un editor de texto (TSV). */
export async function copiarTabla(t: TablaExportable): Promise<void> {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([tablaHtml(t)], { type: 'text/html' }),
        'text/plain': new Blob([tablaTsv(t)], { type: 'text/plain' }),
      })])
      return
    } catch {
      // sin permiso para HTML: cae al texto
    }
  }
  await navigator.clipboard.writeText(tablaTsv(t))
}

export function descargarTexto(nombre: string, contenido: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** El Excel lo arma el anfitrión (openpyxl): formato, anchos y una hoja «Acerca de» con el título, la nota y la fecha. */
export async function descargarExcel(t: TablaExportable): Promise<void> {
  const r = await fetch('/api/exportar/tabla', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: `Bearer ${token()}` } : {}) },
    body: JSON.stringify({ nombre: t.nombre, titulo: t.titulo ?? t.nombre, nota: t.nota ?? '', cabecera: t.cabecera, filas: t.filas.map((f) => f.map((v) => (v === undefined ? null : v))) }),
  })
  if (!r.ok) throw new Error(`No se pudo armar el Excel (${r.status}).`)
  const blob = await r.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${t.nombre}.xlsx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** El botón de menú que va junto a toda tabla: copiar (Excel/Word), copiar en Markdown, descargar CSV, Markdown o Excel. */
export function MenuTabla({ tabla, alAvisar, compacto = true }: {
  tabla: () => TablaExportable
  alAvisar?: (texto: string, error?: boolean) => void
  compacto?: boolean
}) {
  const [ancla, setAncla] = useState<HTMLElement | null>(null)
  const abrir = (e: MouseEvent<HTMLElement>) => setAncla(e.currentTarget)
  const cerrar = () => setAncla(null)
  const hacer = async (que: 'copiar' | 'markdown' | 'csv' | 'md' | 'xlsx') => {
    cerrar()
    try {
      const t = tabla()
      if (!t.filas.length) return alAvisar?.('La tabla está vacía.', true)
      if (que === 'copiar') { await copiarTabla(t); alAvisar?.(`Tabla copiada (${t.filas.length} filas): péguela en Excel, Calc o Word.`) }
      if (que === 'markdown') { await navigator.clipboard.writeText(tablaMarkdown(t)); alAvisar?.('Tabla copiada en Markdown.') }
      if (que === 'csv') descargarTexto(`${t.nombre}.csv`, tablaCsv(t), 'text/csv;charset=utf-8')
      if (que === 'md') descargarTexto(`${t.nombre}.md`, tablaMarkdown(t), 'text/markdown;charset=utf-8')
      if (que === 'xlsx') await descargarExcel(t)
    } catch (e) {
      alAvisar?.(e instanceof Error ? e.message : 'No se pudo.', true)
    }
  }
  return (
    <>
      <Tooltip title="Copiar o exportar la tabla">
        <IconButton size={compacto ? 'small' : 'medium'} onClick={abrir} aria-label="Copiar o exportar la tabla"><TableChartOutlinedIcon fontSize="small" /></IconButton>
      </Tooltip>
      <Menu anchorEl={ancla} open={Boolean(ancla)} onClose={cerrar}>
        <MenuItem onClick={() => void hacer('copiar')}><ListItemIcon><ContentCopyIcon fontSize="small" /></ListItemIcon><ListItemText primary="Copiar la tabla" secondary="Para Excel, Calc o Word" /></MenuItem>
        <MenuItem onClick={() => void hacer('markdown')}><ListItemIcon><ContentCopyIcon fontSize="small" /></ListItemIcon><ListItemText primary="Copiar en Markdown" secondary="Para notas y chats" /></MenuItem>
        <MenuItem onClick={() => void hacer('xlsx')}><ListItemIcon><DownloadOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText primary="Descargar Excel" /></MenuItem>
        <MenuItem onClick={() => void hacer('csv')}><ListItemIcon><DownloadOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText primary="Descargar CSV" /></MenuItem>
        <MenuItem onClick={() => void hacer('md')}><ListItemIcon><DownloadOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText primary="Descargar Markdown" /></MenuItem>
      </Menu>
    </>
  )
}
