// CampoFuente: la fuente que una persona escribe a mano (el pie «Fuente:» de un cuadro, de una fotografía), guiada
// hacia APA 7 (2026-11-16, Edison: «las fuentes deben ser estrictamente en sistema APA, en todo el sistema Qillqa»). No se
// puede convertir sola: el campo muestra el ejemplo, la forma y, si el texto no tiene «(año).» entre autor y título
// (`pareceApa`), un aviso tenue que no impide guardar. Lo usan el cuadro (hoja/MenuTabla.tsx) y la fotografía de
// Qillqasqa (BotonFotografia), para que la ayuda sea una sola.
import TextField from '@mui/material/TextField'
import { EJEMPLO_APA, pareceApa } from '../apa.ts'

export type ClaseFuente = 'cuadro' | 'fotografia'

const AYUDA: Record<ClaseFuente, string> = {
  cuadro: 'En APA 7: Autor. (Año). Título [Conjunto de datos]. Editorial. URL. Un cuadro hecho con datos ajenos: «Elaboración propia con datos de <referencia APA>».',
  fotografia: 'En APA 7: Autor. (Año). Título [Fotografía]. Sitio. URL. Puede quedar vacía.',
}

/** El aviso cuando la fuente escrita no tiene la forma APA; vacío si está vacía o ya la tiene. */
export function avisoFuente(texto: string): string {
  const t = String(texto ?? '').trim()
  return t && !pareceApa(t) ? 'No parece APA 7: falta «(Año).» entre el autor y el título. Puede guardarla así y corregirla luego.' : ''
}

export function CampoFuente({ valor, alCambiar, clase = 'cuadro', autoFocus = false }: {
  valor: string
  alCambiar: (texto: string) => void
  clase?: ClaseFuente
  autoFocus?: boolean
}) {
  const aviso = avisoFuente(valor)
  return (
    <TextField fullWidth multiline minRows={2} label="Fuente (APA 7)" autoFocus={autoFocus} value={valor}
      placeholder={EJEMPLO_APA} InputLabelProps={{ shrink: true }}
      onChange={(e) => alCambiar(e.target.value)}
      helperText={aviso || AYUDA[clase]}
      FormHelperTextProps={{ sx: aviso ? { color: 'warning.dark' } : undefined }} />
  )
}
