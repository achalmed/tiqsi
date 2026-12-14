/**
 * LO QUE UN REGISTRO DICE EN EL GRUPO DE TELEGRAM, GOBERNADO DESDE SU FICHA (2026-12-07).
 *
 * Edison, el 2026-12-07, después de que alguien del equipo quisiera borrar UN aviso del bot desde Telegram Desktop y
 * el menú del escritorio («Delete all from …») borrara TODOS los mensajes del bot en el grupo: ese menú es de Telegram
 * y no se puede cambiar, así que lo que Qillqa manda al grupo se gobierna DESDE QILLQA, en la ficha del registro, y no
 * con botones dentro de los mensajes de Telegram.
 *
 * Una línea sobria de texto tenue y dos acciones de texto, nada más: en qué tema está la copia y desde cuándo,
 * «Quitar de Telegram» (saca la copia del grupo y NO TOCA NADA en Qillqa) y «Volver a enviar» (el aviso otra vez con
 * los datos de hoy, citando el anterior, con la vista previa delante). Sin emojis, sin pastillas de color y sin
 * plegables. El tema al que va no se elige aquí: lo deciden las reglas del chat, y la ficha lo dice al terminar.
 *
 * La misma pieza sirve a las tres fichas que comparten el camino (Mesa de Partes, Gestión documental y la Agenda):
 * cada una le pasa la base de su registro en la API, que responde el mismo contrato:
 *
 *   GET  <base>/telegram               → {disponible, motivo, copias: [...], avisos: [...]}
 *   GET  <base>/telegram/vista-previa  → {disponible, texto}
 *   POST <base>/telegram/quitar        {mensaje_id} → {quitado, motivo}
 *   POST <base>/telegram/reenviar      {tema, texto, responde_a_id} → {mensaje_id, canal}
 */
import { useCallback, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { api, avisar, confirmar } from './index'

/** Una copia viva (o ya quitada) del aviso en el grupo. */
export interface CopiaEnTelegram {
  entidad: string
  mensaje_id: number
  canal_id?: number
  tema?: string
  copia_id?: number | null
  enviado_en?: string | null
  quitado_en?: string | null
}
/** Un aviso del chat sobre el registro, para elegir cuál citar. */
export interface AvisoDelChat {
  id: number
  tema?: string
  creado_en?: string | null
  resumen?: string
}
interface Estado {
  disponible: boolean
  motivo?: string
  copias: CopiaEnTelegram[]
  avisos: AvisoDelChat[]
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
// La línea es texto tenue, no una barra de botones: se fijan aquí el peso normal y las minúsculas porque esta pieza la
// monta también la ventana suelta de un módulo, que no trae los ajustes de MuiButton del tema de Qillqa.
const ACCION = { color: 'text.secondary', fontSize: 13, fontWeight: 400, textTransform: 'none',
                 minHeight: { xs: 44, sm: 32 }, px: 1 } as const

/** «vie 05/12 10:00», la misma forma con que el chat dice las fechas; "" si no hay fecha. */
export function cuando(iso?: string | null): string {
  if (!iso) return ''
  const f = new Date(iso)
  if (Number.isNaN(f.getTime())) return ''
  const dd = String(f.getDate()).padStart(2, '0')
  const mm = String(f.getMonth() + 1).padStart(2, '0')
  const hh = String(f.getHours()).padStart(2, '0')
  const mi = String(f.getMinutes()).padStart(2, '0')
  return `${DIAS[f.getDay()]} ${dd}/${mm} ${hh}:${mi}`
}

/** La línea de la ficha: qué dice este registro en el grupo y las dos acciones. */
export default function CopiaTelegram({
  base,
  que = 'el aviso',
  puedeEscribir = true,
  alCambiar,
}: {
  /** La base del registro en la API: `/api/documentos/12`, `/api/agenda/eventos/9`. */
  base: string
  /** Cómo nombrarlo en los textos: «el aviso del documento», «el aviso de la actividad». */
  que?: string
  /** Un invitado solo mira: las acciones no se ofrecen. */
  puedeEscribir?: boolean
  /** Para que la ficha refresque lo suyo cuando algo cambió en el grupo. */
  alCambiar?: () => void
}) {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [ventana, setVentana] = useState(false)
  const [texto, setTexto] = useState('')
  const [cita, setCita] = useState<number | ''>('')
  const [hecho, setHecho] = useState('')

  const leer = useCallback(() => {
    let vivo = true
    api<Estado>(`${base}/telegram`)
      .then((e) => { if (vivo) setEstado({ ...e, copias: e.copias || [], avisos: e.avisos || [] }) })
      .catch(() => { if (vivo) setEstado({ disponible: false, motivo: '', copias: [], avisos: [] }) })
    return () => { vivo = false }
  }, [base])

  useEffect(() => leer(), [leer])

  if (estado === null) return null
  // De la más nueva a la más vieja: volver a enviar NO retira el aviso anterior (es su punto), así que un registro
  // puede tener más de una copia viva en el grupo. La ficha habla de la última, que es la que se acaba de ver.
  const copias = [...estado.copias].sort((a, b) => b.mensaje_id - a.mensaje_id)
  const viva = copias.find((c) => !c.quitado_en)
  const quitada = !viva ? copias.find((c) => c.quitado_en) : undefined
  const otras = viva ? copias.filter((c) => !c.quitado_en && c.mensaje_id !== viva.mensaje_id).length : 0

  const quitar = async () => {
    if (!viva) return
    const tema = viva.tema ? `«${viva.tema}»` : 'el grupo'
    if (!(await confirmar(`Se quitará de ${tema} la copia de ${que} en Telegram. En Qillqa no cambia nada: el mensaje del chat y el registro quedan como están.`,
                          { titulo: 'Quitar de Telegram', aceptar: 'Quitar', peligro: true }))) return
    setOcupado(true)
    try {
      const r = await api<{ quitado: boolean; motivo?: string }>(`${base}/telegram/quitar`, {
        method: 'POST', body: JSON.stringify({ mensaje_id: viva.mensaje_id }),
      })
      if (!r.quitado) await avisar(r.motivo || 'No se pudo quitar la copia del grupo.')
      // El motivo viene también cuando SÍ se quitó: pasadas 48 horas Telegram no deja borrar y la copia queda
      // reducida a una línea que lo dice. Eso la secretaria tiene que saberlo, así que se repite tal cual.
      else setHecho(r.motivo ? `Se quitó del grupo. ${r.motivo}` : 'Se quitó del grupo. En Qillqa no cambió nada.')
      leer()
      alCambiar?.()
    } catch (e) {
      await avisar(e instanceof Error ? e.message : 'No se pudo quitar la copia del grupo.')
    } finally {
      setOcupado(false)
    }
  }

  const abrirReenvio = async () => {
    setHecho('')
    setCita(estado.avisos[0]?.id ?? '')
    setTexto('')
    setVentana(true)
    try {
      const v = await api<{ disponible: boolean; texto: string }>(`${base}/telegram/vista-previa`)
      setTexto(v.disponible ? v.texto : '')
    } catch {
      setTexto('')
    }
  }

  const reenviar = async () => {
    setOcupado(true)
    try {
      const r = await api<{ mensaje_id: number; canal: string }>(`${base}/telegram/reenviar`, {
        method: 'POST', body: JSON.stringify({ tema: '', texto, responde_a_id: cita === '' ? null : cita }),
      })
      setVentana(false)
      setHecho(`Se envió a «${r.canal}».`)
      leer()
      alCambiar?.()
    } catch (e) {
      await avisar(e instanceof Error ? e.message : 'No se pudo enviar el aviso.')
    } finally {
      setOcupado(false)
    }
  }

  const linea = !estado.disponible
    ? `En el grupo de Telegram: todavía no se puede gobernar desde aquí.${estado.motivo ? ` ${estado.motivo}` : ''}`
    : viva
      // El punto medio lleva delante un espacio duro: al partirse la línea queda pegado a lo anterior y el renglón
      // siguiente empieza por una palabra, no por el separador.
      ? `En el grupo de Telegram${viva.tema ? `\u00a0· ${viva.tema}` : ''}${cuando(viva.enviado_en) ? `\u00a0· desde el ${cuando(viva.enviado_en)}` : ''}${otras ? `\u00a0· y ${otras === 1 ? 'una copia anterior' : `${otras} copias anteriores`}` : ''}`
      : quitada
        ? `Se quitó del grupo de Telegram${cuando(quitada.quitado_en) ? ` el ${cuando(quitada.quitado_en)}` : ''}.`
        : 'Sin copia en el grupo de Telegram.'

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, rowGap: 0.5, py: 0.5 }}>
        <Typography variant="caption" color="text.secondary" sx={{ flex: '1 1 14rem' }}>
          {linea}
          {hecho ? ` ${hecho}` : ''}
        </Typography>
        {puedeEscribir && estado.disponible && (
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            {/* Terciarias, de texto: lo que se usa poco (la jerarquía de la ficha, 2026-11-14: 32 px y 13 px).
                Con el dedo, 44 px: en el celular la ficha es una pantalla y se toca. */}
            {viva && (
              <Button size="small" color="inherit" disabled={ocupado} onClick={quitar} sx={ACCION}>
                Quitar de Telegram
              </Button>
            )}
            <Button size="small" color="inherit" disabled={ocupado} onClick={abrirReenvio} sx={ACCION}>
              {viva || quitada ? 'Volver a enviar' : 'Enviar al grupo'}
            </Button>
          </Box>
        )}
      </Box>

      <Dialog open={ventana} onClose={ocupado ? undefined : () => setVentana(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Volver a enviar al grupo</DialogTitle>
        <DialogContent>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
            Irá al tema que le corresponde hoy, con sus archivos y los datos de ahora. El aviso anterior se queda donde está.
          </Typography>
          <TextField label="Aviso" value={texto} onChange={(e) => setTexto(e.target.value)} multiline minRows={6}
                     fullWidth size="small" />
          {estado.avisos.length > 0 && (
            <TextField select label="Citando" value={cita} onChange={(e) => setCita(e.target.value === '' ? '' : Number(e.target.value))}
                       fullWidth size="small" sx={{ mt: 2 }}>
              <MenuItem value="">Sin citar ninguno</MenuItem>
              {estado.avisos.map((a) => (
                <MenuItem key={a.id} value={a.id}>
                  {[a.resumen || `Aviso ${a.id}`, a.tema, cuando(a.creado_en)].filter(Boolean).join(' · ')}
                </MenuItem>
              ))}
            </TextField>
          )}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" disabled={ocupado} onClick={() => setVentana(false)}>Cancelar</Button>
          <Button variant="contained" disabled={ocupado || !texto.trim()} onClick={reenviar}>Enviar</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
