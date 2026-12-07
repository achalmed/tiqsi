// palabras.ts — QUÉ ES UNA PALABRA Y CÓMO SE COMPARA (2026-11-28). Lo puro del corrector: sin red, sin React, sin
// almacenamiento. Aquí porque es lo que hay que poder probar solo (`node --test`) y lo que tiene que coincidir, letra
// por letra, con `normalizar` del servidor (backend/app/servicios/palabras.py).

/** La forma comparable de una palabra: minúsculas y sin tilde aguda, conservando la eñe y la diéresis.
 *  Así «Déficit», «deficit» y «DÉFICIT» son la misma entrada; «año» y «ano» siguen siendo dos palabras. */
export function normalizar(texto: string): string {
  return texto.trim().toLowerCase().normalize('NFD').replace(/́/g, '').normalize('NFC')
}

/** Qué es una palabra para el corrector: letras, sin dígitos. «2026» y «D.S.» no son faltas de ortografía.
 *  Con `\p{L}`, no con `\w`: en JavaScript `\w` es solo [A-Za-z0-9_] AUNQUE lleve la bandera `u`, así que partía cada
 *  palabra en su primera tilde y al servidor le llegaban «numeraci» y «rrafo» (2026-11-28, visto en el editor; en
 *  Python `\w` sí conoce las tildes, y por eso el servidor acertaba con el mismo patrón escrito igual). */
export const PALABRA = /^\p{L}[\p{L}\p{M}'’-]{0,79}$/u

/** Las palabras de un texto, con dónde empieza cada una (para marcarlas donde están). */
export function palabrasDe(texto: string): { palabra: string; desde: number }[] {
  const salida: { palabra: string; desde: number }[] = []
  const buscador = /\p{L}[\p{L}\p{M}'’-]*/gu
  let m: RegExpExecArray | null
  while ((m = buscador.exec(texto)) !== null) {
    const palabra = m[0].replace(/[-'’]+$/, '')
    if (palabra.length > 1) salida.push({ palabra, desde: m.index })
  }
  return salida
}
