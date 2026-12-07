/**
 * LA SESIÓN LEÍDA DEL PROPIO TOKEN (2026-11-28).
 *
 * El JWT que guarda el navegador trae quién eres (`sub`), tu nombre y cuándo caduca (`exp`). Leerlo de aquí evita
 * preguntárselo al servidor para cosas que no lo necesitan: si ofrecerte una acción sobre tu propia cuenta, si un
 * comentario es tuyo, si la sesión ya venció. Esto NO verifica la firma —de eso se encarga el servidor en cada
 * petición—, así que su respuesta sirve para decidir qué mostrar, nunca para dar permiso.
 *
 * Vive en Tiqsi porque la escribieron por separado seis veces (Qillqa, Qillqasqa y Rimay), y tres de esas copias
 * se saltaban la conversión de base64url. Aquí está una vez, con sus pruebas (pruebas/sesion.test.ts).
 *
 * El token NO se lee de aquí: cada aplicación sabe con qué clave lo guarda (Qillqa, `qillqa_token`; la cáscara
 * mínima, `tiqsi_token`), así que estas funciones reciben la cadena y no tocan el navegador. Así se prueban.
 */

/** Lo que las aplicaciones leen de la carga; el servidor puede poner más. */
export interface CargaDeSesion {
  sub?: string | number
  nombre?: string
  rol?: string
  exp?: number
}

/** La carga de un JWT, sin verificar la firma; null si no se deja leer. */
export function cargaDeJWT(jwt: string | null | undefined): CargaDeSesion | null {
  if (!jwt) return null
  const partes = jwt.split('.')
  if (partes.length < 2 || !partes[1]) return null
  try {
    // El JWT va en base64url («-» y «_» en vez de «+» y «/», sin relleno) y `atob` espera base64 con relleno.
    const b64 = partes[1].replace(/-/g, '+').replace(/_/g, '/')
    const crudo = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
    // `atob` devuelve un byte por carácter: sin decodificar UTF-8, un nombre con tilde o eñe sale partido.
    const bytes = Uint8Array.from(crudo, (c) => c.charCodeAt(0))
    const carga = JSON.parse(new TextDecoder().decode(bytes)) as unknown
    return carga && typeof carga === 'object' ? (carga as CargaDeSesion) : null
  } catch {
    return null
  }
}

/** El id de la cuenta en sesión (`sub`); null si no hay token o no se deja leer. Los ids son positivos. */
export function idDeJWT(jwt: string | null | undefined): number | null {
  const n = Number(cargaDeJWT(jwt)?.sub)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** La caducidad que declara el token, en milisegundos; null si no la trae o no se deja leer. */
export function caducidadDeJWT(jwt: string | null | undefined): number | null {
  const exp = cargaDeJWT(jwt)?.exp
  return typeof exp === 'number' ? exp * 1000 : null
}

/** El token todavía sirve. Ante la duda (sin token no, pero sin caducidad legible sí) decide el servidor. */
export function tokenVigente(token: string | null | undefined, ahora = Date.now()): boolean {
  if (!token) return false
  const vence = caducidadDeJWT(token)
  return vence === null || vence > ahora
}
