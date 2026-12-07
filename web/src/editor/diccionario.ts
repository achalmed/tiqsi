// diccionario.ts — EL CLIENTE DEL CORRECTOR (2026-11-28). Lo que el editor consulta mientras se escribe.
//
// El corrector es Hunspell del servidor (el mismo `es_ES` de KDE, LibreOffice y TeXstudio) más el diccionario del
// despacho. Para que eso no se note al escribir, aquí se guarda lo que ya se preguntó:
//
//   sabidas  — están bien (Hunspell o el diccionario del despacho). Se guardan en el equipo: no se vuelven a preguntar.
//   malas    — están mal, con lo que Hunspell propone.
//
// Todo va POR LENGUA (2026-11-28, al traer terminología en los dos idiomas): un documento en inglés se revisa con el
// diccionario inglés, y «Agroforestry» no se da por buena en un oficio en español. Las palabras del despacho sin
// lengua —«UGEL», un apellido, un distrito— valen en cualquiera, y el servidor ya las manda en las dos listas.
//
// Una palabra viaja UNA vez. Al servidor van palabras sueltas, nunca el documento: ni el texto ni su orden salen del
// editor. Si el servidor no responde (sin conexión), no se marca nada: el corrector calla, no inventa faltas.

// La llamada al anfitrión se trae al usarla: `../index.tsx` es React, y este archivo también lo carga la lógica pura
// (las pruebas de los módulos con `node --test`, que no leen .tsx). Importarlo arriba rompía esas pruebas.
const api = async <T,>(ruta: string, opciones?: RequestInit): Promise<T> =>
  (await import('../index.tsx')).api<T>(ruta, opciones)
import { normalizar, PALABRA, palabrasDe } from './palabras.ts'

export { normalizar, PALABRA, palabrasDe }

export type Lengua = 'es' | 'en'

const CAJON = 'qillqa.diccionario.v2'
const TOPE = 8000           // cuántas palabras buenas se recuerdan en el equipo, por lengua

interface Memoria {
  sabidas: Set<string>
  malas: Map<string, string[]>
  version: string
  cargando: Promise<void> | null
}

const memorias = new Map<Lengua, Memoria>()
let hayCorrector = true

function memoria(lengua: Lengua): Memoria {
  let mia = memorias.get(lengua)
  if (!mia) {
    mia = { sabidas: new Set(), malas: new Map(), version: '', cargando: null }
    memorias.set(lengua, mia)
  }
  return mia
}

function recordar(lengua: Lengua): void {
  const mia = memoria(lengua)
  try {
    localStorage.setItem(`${CAJON}.${lengua}`, JSON.stringify({
      version: mia.version, sabidas: [...mia.sabidas].slice(-TOPE),
    }))
  } catch { /* el equipo puede no dejar guardar: se vuelve a preguntar y ya */ }
}

function recuperar(lengua: Lengua): { version: string; sabidas: string[] } | null {
  try {
    const crudo = localStorage.getItem(`${CAJON}.${lengua}`)
    return crudo ? JSON.parse(crudo) as { version: string; sabidas: string[] } : null
  } catch { return null }
}

/** Trae el diccionario del despacho para esa lengua. Si cambió desde la última vez, lo recordado se descarta. */
export async function cargar(lengua: Lengua = 'es'): Promise<void> {
  const mia = memoria(lengua)
  if (mia.cargando) return mia.cargando
  mia.cargando = (async () => {
    const guardado = recuperar(lengua)
    try {
      const r = await api<{ palabras: string[]; version: string; corrector: boolean }>(
        `/api/palabras/aceptadas?lengua=${lengua}`)
      hayCorrector = r.corrector
      if (guardado && guardado.version === r.version) for (const p of guardado.sabidas) mia.sabidas.add(p)
      mia.version = r.version
      for (const p of r.palabras) mia.sabidas.add(normalizar(p))
      recordar(lengua)
    } catch {
      hayCorrector = false            // sin servidor no se marca nada
    }
  })()
  return mia.cargando
}

/** Si el corrector está disponible. Sin él, el editor no subraya: callar es mejor que mentir. */
export function disponible(): boolean {
  return hayCorrector
}

/** Qué sabemos de una palabra, sin preguntar a nadie. */
export function estadoDe(palabra: string, lengua: Lengua = 'es'): 'bien' | 'mal' | 'ignota' {
  const mia = memoria(lengua)
  const clave = normalizar(palabra)
  if (mia.sabidas.has(clave)) return 'bien'
  if (mia.malas.has(clave)) return 'mal'
  return 'ignota'
}

export function sugerenciasDe(palabra: string, lengua: Lengua = 'es'): string[] {
  return memoria(lengua).malas.get(normalizar(palabra)) ?? []
}

/** Pregunta por las que todavía no sabemos. Devuelve true si algo cambió (hay que repintar). */
export async function revisar(palabras: string[], lengua: Lengua = 'es'): Promise<boolean> {
  if (!hayCorrector) return false
  const mia = memoria(lengua)
  const pendientes = new Map<string, string>()
  for (const p of palabras) {
    if (!PALABRA.test(p)) continue
    const clave = normalizar(p)
    if (mia.sabidas.has(clave) || mia.malas.has(clave)) continue
    pendientes.set(clave, p)
  }
  if (!pendientes.size) return false
  try {
    const r = await api<{ desconocidas: Record<string, string[]>; corrector: boolean }>(
      '/api/palabras/revisar',
      { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ palabras: [...pendientes.values()], lengua }) },
    )
    hayCorrector = r.corrector
    const mal = new Map<string, string[]>()
    for (const [palabra, sugerencias] of Object.entries(r.desconocidas)) mal.set(normalizar(palabra), sugerencias)
    for (const [clave] of pendientes) {
      if (mal.has(clave)) mia.malas.set(clave, mal.get(clave)!)
      else mia.sabidas.add(clave)
    }
    recordar(lengua)
    return true
  } catch {
    return false            // sin servidor: no se marca nada y se volverá a intentar
  }
}

/** Enseña una palabra al despacho: deja de estar mal aquí y para todos, al instante.
 *  Sin `idioma` vale en cualquier lengua, que es lo que corresponde a una sigla o a un nombre propio. */
export async function ensenar(palabra: string, ambito = 'general', idioma = ''): Promise<void> {
  const clave = normalizar(palabra)
  for (const [lengua, mia] of memorias) {
    if (idioma && idioma !== lengua) continue
    mia.malas.delete(clave)
    mia.sabidas.add(clave)
    recordar(lengua)
  }
  await api('/api/palabras', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto: palabra.trim(), ambito, idioma }),
  })
}
