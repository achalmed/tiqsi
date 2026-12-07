// Pruebas de la sesión leída del propio token (2026-11-28, src/sesion.ts). Dos reglas que no se tocan:
//  - `tokenVigente` solo niega con una caducidad legible y PASADA; un fallo aquí deja a todos en el ingreso.
//  - `idDeJWT` devuelve null, nunca un id ajeno: con él se decide si un comentario o una cuenta son tuyos.
// Correr desde web/:  node --test pruebas/*.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cargaDeJWT, caducidadDeJWT, idDeJWT, tokenVigente } from '../src/sesion.ts'

/** Un token como el que firma el servidor: carga en base64url, sin relleno. */
function jwt(carga: Record<string, unknown>): string {
  const b64 = Buffer.from(JSON.stringify(carga)).toString('base64url')
  return `cabecera.${b64}.firma`
}

const AHORA = Date.UTC(2026, 10, 28, 12, 0, 0)
const seg = (ms: number) => Math.floor(ms / 1000)

test('sin token no hay sesión', () => {
  assert.equal(tokenVigente(null, AHORA), false)
  assert.equal(tokenVigente('', AHORA), false)
  assert.equal(idDeJWT(null), null)
  assert.equal(cargaDeJWT(undefined), null)
})

test('un token que vence mañana sirve; uno que venció ayer, no', () => {
  assert.equal(tokenVigente(jwt({ sub: '1', exp: seg(AHORA) + 86_400 }), AHORA), true)
  assert.equal(tokenVigente(jwt({ sub: '1', exp: seg(AHORA) - 86_400 }), AHORA), false)
})

test('la caducidad se lee en milisegundos', () => {
  assert.equal(caducidadDeJWT(jwt({ exp: 1_800_000_000 })), 1_800_000_000_000)
})

test('el id sale del sub, ya como número', () => {
  assert.equal(idDeJWT(jwt({ sub: '7', exp: seg(AHORA) + 60 })), 7)
  assert.equal(idDeJWT(jwt({ sub: 7 })), 7)
})

test('un sub que no es un id devuelve null, nunca 0 ni NaN', () => {
  // Quien compara `comentario.usuario_id === miId` no debe empatar por accidente con un id que no existe.
  for (const sub of [undefined, null, '', '0', 0, -3, 'abc', {}]) {
    assert.equal(idDeJWT(jwt({ sub })), null, `sub: ${JSON.stringify(sub)}`)
  }
  assert.equal(idDeJWT('sinpuntos'), null)
  assert.equal(idDeJWT('ni.siquiera.es-un-jwt'), null)
})

test('un nombre con tilde o eñe se lee entero', () => {
  // `atob` entrega un byte por carácter: sin decodificar UTF-8, «Muñoz» sale «MuÃ±oz».
  assert.equal(cargaDeJWT(jwt({ sub: '1', nombre: 'Ana Muñoz Cáceres' }))?.nombre, 'Ana Muñoz Cáceres')
})

test('base64url: una carga con «-» o «_» se decodifica igual', () => {
  // La carga que emite hoy el servidor (ASCII y acentos) no llega a producirlos, así que estas dos están
  // elegidas para forzarlos: la conversión es la lectura correcta de un JWT y no debe depender de la suerte.
  for (const sub of ['ñ?>', 'ÿÿÿ']) {
    const t = jwt({ sub, exp: seg(AHORA) + 60 })
    assert.match(t.split('.')[1], /[-_]/)
    assert.equal(tokenVigente(t, AHORA), true)
    assert.equal(cargaDeJWT(t)?.sub, sub)
  }
})

test('ante la duda decide el servidor: sin exp, ilegible o roto, se da por vigente', () => {
  assert.equal(caducidadDeJWT('ni.siquiera.es-un-jwt'), null)
  assert.equal(tokenVigente('ni.siquiera.es-un-jwt', AHORA), true)
  assert.equal(tokenVigente('sinpuntos', AHORA), true)
  assert.equal(tokenVigente(jwt({ sub: '1' }), AHORA), true)
  assert.equal(tokenVigente(jwt({ exp: 'mañana' }), AHORA), true)
})
