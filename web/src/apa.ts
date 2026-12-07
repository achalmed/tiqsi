// Las fuentes como referencia APA 7, para todos los módulos (2026-11-16, Edison: «estrictamente en sistema APA, en todo
// el sistema Qillqa y sus brazos»). Espejo de `tiqsi/apa.py` (las dos van juntas y prueban los mismos casos). Nació en el
// Observatorio (2026-11-14) para los conjuntos de datos; Qhawana la reexporta. Datos, normas peruanas, noticias y páginas.
// `cursiva` = [abre, cierra] marca lo que APA pone en cursiva (para HTML, el chat o quien dibuja). Puro.

export const SIGLAS: Record<string, string> = {
  BCRP: 'Banco Central de Reserva del Perú', INEI: 'Instituto Nacional de Estadística e Informática',
  MEF: 'Ministerio de Economía y Finanzas', MINEDU: 'Ministerio de Educación', MINSA: 'Ministerio de Salud',
  SUNAT: 'Superintendencia Nacional de Aduanas y de Administración Tributaria',
  MTPE: 'Ministerio de Trabajo y Promoción del Empleo', MIDIS: 'Ministerio de Desarrollo e Inclusión Social',
  MININTER: 'Ministerio del Interior', SBS: 'Superintendencia de Banca, Seguros y AFP',
  MINEM: 'Ministerio de Energía y Minas', MINAM: 'Ministerio del Ambiente',
  RENIEC: 'Registro Nacional de Identificación y Estado Civil', JNE: 'Jurado Nacional de Elecciones',
  ONPE: 'Oficina Nacional de Procesos Electorales', CEPLAN: 'Centro Nacional de Planeamiento Estratégico',
  MVCS: 'Ministerio de Vivienda, Construcción y Saneamiento', ONU: 'Organización de las Naciones Unidas',
  OIT: 'Organización Internacional del Trabajo', CEIC: 'Comité Estadístico Interinstitucional de la Criminalidad',
  PRODUCE: 'Ministerio de la Producción', SUNAFIL: 'Superintendencia Nacional de Fiscalización Laboral',
  SERVIR: 'Autoridad Nacional del Servicio Civil',
  INDECOPI: 'Instituto Nacional de Defensa de la Competencia y de la Protección de la Propiedad Intelectual',
}
const AUTORES_CON_COMA = new Set([...Object.keys(SIGLAS), 'BANCO MUNDIAL', 'CEPAL', 'FAO', 'UNICEF', 'OMS', 'OPS', 'PNUD',
  'FMI', 'CONTRALORÍA GENERAL DE LA REPÚBLICA', 'DEFENSORÍA DEL PUEBLO'])
export const DESCRIPCION = '[Conjunto de datos]'

export interface PartesApa { autor: string; anio: string; titulo: string; cola: string; descripcion: string; url: string }

const AUTOR_ANIO = /^([^()]{2,200}?)\s*\((\d{4}[a-z]?|s\.\s?f\.)\)\.?\s*(.*)$/
const RAYA = /^([^—–.]{2,80}?)\s+[—–]\s+(.+)$/
const PUNTO = /^([A-ZÁÉÍÓÚÑ][^.]{2,160}?)\.\s+(.+)$/
const COMA = /^([^,]{2,40}?),\s+(.+)$/
const SERIE_BCRP = /^BCRPData,\s+series?\s+([A-Z0-9]{6,12})(?::\s*(.+))?$/

const llano = (t: unknown) => String(t ?? '').split(/\s+/).filter(Boolean).join(' ')

function autorDe(texto: string): string {
  const a = llano(texto).replace(/^[\s,.;]+|[\s,.;]+$/g, '')
  if (SIGLAS[a.toUpperCase()]) return SIGLAS[a.toUpperCase()]
  if (a.includes('/')) return SIGLAS[a.split('/')[0].trim().toUpperCase()] ?? a
  return a
}

function tituloYCola(resto: string): [string, string] {
  const r = llano(resto)
  const m = /^(.*?[^A-Z.])\.\s+(?=[A-ZÁÉÍÓÚÑ¿])(.*)$/.exec(r)
  const quitar = (t: string) => t.replace(/[.\s]+$/, '')
  return m ? [quitar(m[1]), quitar(m[2])] : [quitar(r), '']
}

export function partesApa(fuente: string, url = '', anio?: string | number | null): PartesApa {
  const t = llano(fuente)
  let autor = ''
  let anioFuente = ''
  let resto = t
  let m: RegExpExecArray | null
  if ((m = AUTOR_ANIO.exec(t))) { autor = m[1]; anioFuente = m[2]; resto = m[3] }
  else if ((m = RAYA.exec(t))) { autor = m[1]; resto = m[2] }
  else if ((m = COMA.exec(t)) && AUTORES_CON_COMA.has(m[1].trim().toUpperCase())) { autor = m[1]; resto = m[2] }
  else if ((m = PUNTO.exec(t))) { autor = m[1]; resto = m[2] }
  const elAnio = (anioFuente || (anio ? String(anio) : '') || 's. f.').replace('s.f.', 's. f.')
  const s = SERIE_BCRP.exec(llano(resto).replace(/\.$/, ''))
  if (s) {
    return { autor: autorDe(autor), anio: elAnio, titulo: (s[2] || `Serie ${s[1]}`).replace(' - ', ': '), cola: 'BCRPData',
      descripcion: s[2] ? `(Serie ${s[1]}) ${DESCRIPCION}` : DESCRIPCION, url: llano(url) }
  }
  let [titulo, cola] = tituloYCola(resto)
  if (!autor) { titulo = t.replace(/\.$/, ''); cola = '' }
  return { autor: autorDe(autor), anio: elAnio, titulo, cola, descripcion: DESCRIPCION, url: llano(url) }
}

/** La referencia en texto llano (para copiar). */
export function textoApa(p: PartesApa): string {
  return textoApaCon(p)
}

/** El autor institucional con su nombre: «MEF» → «Ministerio de Economía y Finanzas». */
export const autorInstitucional = (texto: string): string => autorDe(texto)

export const referenciaApa = (fuente: string, url = '', anio?: string | number | null) => textoApa(partesApa(fuente, url, anio))


export const CURSIVA: [string, string] = ['\u0001', '\u0002']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const DIARIO = 'Diario Oficial El Peruano'

/** La referencia de unas partes con el título marcado (`cursiva`). */
export function textoApaCon(p: PartesApa, cursiva: [string, string] = ['', '']): string {
  if (!p.titulo) return ''
  const cuerpo = `${cursiva[0]}${p.titulo}${cursiva[1]} ${p.descripcion}.`
  const resto = `${p.cola ? ` ${p.cola}.` : ''}${p.url ? ` ${p.url}` : ''}`
  // Sin autor (APA 7, 9.12): el título va primero y la fecha después (2026-11-16).
  return p.autor ? `${p.autor}. (${p.anio}). ${cuerpo}${resto}` : `${cuerpo} (${p.anio || 's. f.'}).${resto}`
}

/** «2026-11-16» → «16 de noviembre de 2026»; lo que no es una fecha, vacío. */
export function fechaLarga(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''))
  if (!m || +m[2] < 1 || +m[2] > 12) return ''
  return `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}`
}

function fechaApa(iso: string, anio?: string | number | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''))
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${m[1]}, ${+m[3]} de ${MESES[+m[2] - 1]}`
  const a = String(anio ?? String(iso ?? '').slice(0, 4) ?? '').trim()
  return /^\d{4}[a-z]?$/.test(a) ? a : 's. f.'
}

const fin = (t: string) => { const x = llano(t); return !x || /[.?!]$/.test(x) ? x : `${x}.` }

/** Una norma peruana: «Ley N.° 27506, Ley de Canon. (2001). *Diario Oficial El Peruano*, 10 de julio de 2001.» y la URL. */
export function referenciaNorma(nombre: string, denominacion = '', anio?: string | number | null, publicada = '', url = '',
  cursiva: [string, string] = ['', '']): string {
  const n = llano(nombre).replace(/[.,]+$/, '')
  const d = llano(denominacion).replace(/\.+$/, '')
  const a = String(anio || String(publicada || '').slice(0, 4) || 's. f.')
  const dia = fechaLarga(publicada)
  const cabeza = d && !n.toLowerCase().includes(d.toLowerCase()) ? `${n}, ${d}` : n
  const pub = `${cursiva[0]}${DIARIO}${cursiva[1]}${dia && !String(publicada).endsWith('-01-01') ? `, ${dia}` : ''}`
  return `${cabeza}. (${a}). ${pub}.${url && url.trim() ? ` ${url.trim()}` : ''}`
}

/** Una nota de prensa: «Autor. (2026, 16 de noviembre). Titular. *Medio*. URL»; sin autor, el titular primero. */
export function referenciaNoticia(titular: string, medio: string, fecha = '', autor = '', url = '',
  cursiva: [string, string] = ['', '']): string {
  const t = fin(titular)
  const cuando = `(${fechaApa(fecha)}).`
  const m = medio ? `${cursiva[0]}${llano(medio).replace(/\.+$/, '')}${cursiva[1]}.` : ''
  const u = url && url.trim() ? ` ${url.trim()}` : ''
  const salida = autor && autor.trim() ? `${fin(autor).replace(/\.$/, '')}. ${cuando} ${t} ${m}${u}` : `${t} ${cuando} ${m}${u}`
  return salida.replace(/ {2,}/g, ' ').trim()
}

/** Una página o consulta en línea: «Autor. (Año). *Título*. Sitio. URL». */
export function referenciaPagina(titulo: string, autor = '', fecha = '', sitio = '', url = '', anio?: string | number | null,
  cursiva: [string, string] = ['', '']): string {
  const a = autor ? autorDe(autor) : ''
  const cuando = `(${fechaApa(fecha, anio)}).`
  const t = `${cursiva[0]}${llano(titulo).replace(/\.+$/, '')}${cursiva[1]}.`
  const s = sitio && sitio.trim() && sitio.trim() !== a ? ` ${fin(sitio)}` : ''
  const u = url && url.trim() ? ` ${url.trim()}` : ''
  return (a ? `${a}. ${cuando} ${t}${s}${u}` : `${t} ${cuando}${s}${u}`).trim()
}

// Lo mínimo de una referencia APA escrita a mano: «(2025).» o «(2026, 16 de noviembre).» después del autor y antes del
// título. «Elaboración propia con datos de <referencia>» también pasa. Para avisar, no para bloquear.
const PROPIA = /^(?:elaboraci[oó]n|fotograf[ií]a|imagen|gr[aá]fico)\s+propi[ao]\.?$/i
const FECHA_APA = /\((?:\d{4}[a-z]?|s\.\s?f\.)(?:,\s*[^)]{3,40})?\)\./
export const EJEMPLO_APA = 'Instituto Nacional de Estadística e Informática. (2025). Encuesta Nacional de Hogares (ENAHO) [Conjunto de datos]. https://proyectos.inei.gob.pe/microdatos/'
export function pareceApa(texto: string): boolean {
  const t = llano(texto)
  if (PROPIA.test(t)) return true   // una figura o foto del propio autor no se cita (APA 7, 7.36)
  const m = FECHA_APA.exec(t)
  return Boolean(m && m.index >= 3 && t.length - (m.index + m[0].length) >= 3)
}
