import { useState, useMemo, useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Button, Input, Icon, AnimatedSelect, Checkbox } from '@/shared/components/ui'
import type { RecetaItem, TipoAdministracionReceta } from '@/features/patients/api/clinicalApi'

interface EmitirRecetaModalProps {
  open: boolean
  onClose: () => void
  onEmitir: (receta: RecetaItem) => void
  recetaInicial?: RecetaItem | null
  alergiasPaciente?: string | null
  loading?: boolean
}

interface FormaFarmaceuticaRule {
  value: string
  label: string
  unidades: readonly string[]
  vias: readonly string[]
  placeholderConcentracion: string
}

const FORMAS_FARMACEUTICAS: readonly FormaFarmaceuticaRule[] = [
  {
    value: 'Tableta / comprimido',
    label: 'Tableta / comprimido',
    unidades: ['tableta(s)'],
    vias: ['Oral'],
    placeholderConcentracion: 'Ej. 500 mg',
  },
  {
    value: 'Cápsula',
    label: 'Cápsula',
    unidades: ['cápsula(s)'],
    vias: ['Oral'],
    placeholderConcentracion: 'Ej. 500 mg',
  },
  {
    value: 'Tableta sublingual',
    label: 'Tableta sublingual',
    unidades: ['tableta(s)'],
    vias: ['Sublingual'],
    placeholderConcentracion: 'Ej. 10 mg',
  },
  {
    value: 'Jarabe',
    label: 'Jarabe',
    unidades: ['mL', 'cucharadita(s)', 'cucharada(s)', 'vasito(s)'],
    vias: ['Oral'],
    placeholderConcentracion: 'Ej. 250 mg / 5 mL',
  },
  {
    value: 'Suspensión oral',
    label: 'Suspensión oral',
    unidades: ['mL', 'cucharadita(s)', 'cucharada(s)', 'vasito(s)'],
    vias: ['Oral'],
    placeholderConcentracion: 'Ej. 250 mg / 5 mL',
  },
  {
    value: 'Solución oral',
    label: 'Solución oral',
    unidades: ['mL', 'cucharadita(s)', 'cucharada(s)', 'gota(s)'],
    vias: ['Oral'],
    placeholderConcentracion: 'Ej. 100 mg / mL',
  },
  {
    value: 'Gotas',
    label: 'Gotas',
    unidades: ['gota(s)', 'mL'],
    vias: ['Oral', 'Sublingual'],
    placeholderConcentracion: 'Ej. 100 mg / mL',
  },
  {
    value: 'Solución inyectable',
    label: 'Solución inyectable',
    unidades: ['mL', 'ampolla(s)', 'vial(es)', 'mg'],
    vias: ['Intramuscular', 'Intravenosa', 'Subcutánea'],
    placeholderConcentracion: 'Ej. 60 mg / 2 mL',
  },
  {
    value: 'Gel',
    label: 'Gel',
    unidades: ['aplicación(es)', 'capa fina'],
    vias: ['Bucal', 'Tópica'],
    placeholderConcentracion: 'Ej. 0.2% o 2%',
  },
  {
    value: 'Crema',
    label: 'Crema',
    unidades: ['aplicación(es)', 'capa fina'],
    vias: ['Tópica', 'Bucal'],
    placeholderConcentracion: 'Ej. 2%',
  },
  {
    value: 'Colutorio',
    label: 'Colutorio',
    unidades: ['mL', 'tapa dosificadora', 'cucharada(s)'],
    vias: ['Bucal'],
    placeholderConcentracion: 'Ej. 0.12%',
  },
  {
    value: 'Spray',
    label: 'Spray',
    unidades: ['pulverización(es)'],
    vias: ['Oral', 'Bucal', 'Tópica', 'Sublingual'],
    placeholderConcentracion: 'Ej. 10 mg / dosis',
  },
  {
    value: 'Otra',
    label: 'Otra',
    unidades: ['unidad(es)', 'mL', 'mg', 'ampolla(s)', 'aplicación(es)'],
    vias: ['Oral', 'Bucal', 'Sublingual', 'Tópica', 'Intramuscular', 'Intravenosa'],
    placeholderConcentracion: 'Ej. 500 mg',
  },
]

const OPCIONES_FRECUENCIA = [
  { value: 'Cada 4 horas', label: 'Cada 4 horas' },
  { value: 'Cada 6 horas', label: 'Cada 6 horas' },
  { value: 'Cada 8 horas', label: 'Cada 8 horas' },
  { value: 'Cada 12 horas', label: 'Cada 12 horas' },
  { value: 'Cada 24 horas', label: 'Cada 24 horas' },
]

const OPCIONES_UNIDAD_DURACION = [
  { value: 'días', label: 'días' },
  { value: 'semanas', label: 'semanas' },
  { value: 'dosis', label: 'dosis' },
]

const OPCIONES_UNIDAD_DURACION_PRN = [
  { value: 'días', label: 'días' },
  { value: 'semanas', label: 'semanas' },
]

const GRUPOS_CONTRAINDICACION: Array<{ alergiaKeys: string[]; medKeys: string[]; etiqueta: string }> = [
  {
    alergiaKeys: ['penicilina', 'amoxicilina', 'betalactam', 'ampicilina'],
    medKeys: ['amoxicilina', 'ampicilina', 'penicilina', 'clavulan', 'sultamicilina', 'oxacilina', 'dicloxacilina'],
    etiqueta: 'penicilinas',
  },
  {
    alergiaKeys: ['aine', 'ibuprofeno', 'naproxeno', 'ketorolaco', 'diclofenaco', 'aspirina', 'acido acetil'],
    medKeys: ['ibuprofeno', 'naproxeno', 'ketorolaco', 'diclofenaco', 'meloxicam', 'etoricoxib', 'celecoxib', 'aspirina', 'ketoprofeno', 'piroxicam'],
    etiqueta: 'AINEs',
  },
  {
    alergiaKeys: ['sulfonamida', 'sulfa', 'cotrimoxazol'],
    medKeys: ['sulfametoxazol', 'cotrimoxazol', 'sulfadiazina'],
    etiqueta: 'sulfonamidas',
  },
  {
    alergiaKeys: ['lidocaina', 'anestesic', 'mepivacaina', 'articaina'],
    medKeys: ['lidocaina', 'mepivacaina', 'articaina', 'bupivacaina', 'benzocaina'],
    etiqueta: 'anestésicos locales',
  },
  {
    alergiaKeys: ['macrolido', 'azitromicina', 'eritromicina', 'claritromicina'],
    medKeys: ['azitromicina', 'eritromicina', 'claritromicina'],
    etiqueta: 'macrólidos',
  },
  {
    alergiaKeys: ['clindamicina', 'lincosamida'],
    medKeys: ['clindamicina', 'lincomicina'],
    etiqueta: 'clindamicina',
  },
  {
    alergiaKeys: ['paracetamol', 'acetaminofen'],
    medKeys: ['paracetamol', 'acetaminofen'],
    etiqueta: 'paracetamol',
  },
]

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export function EmitirRecetaModal({
  open,
  onClose,
  onEmitir,
  recetaInicial,
  alergiasPaciente,
  loading,
}: EmitirRecetaModalProps) {
  const editando = Boolean(recetaInicial)
  const [nombre, setNombre] = useState('')
  const [concentracion, setConcentracion] = useState('')
  const [formaFarmaceutica, setFormaFarmaceutica] = useState('Tableta / comprimido')
  const [cantidadDosis, setCantidadDosis] = useState('')
  const [unidadDosis, setUnidadDosis] = useState('tableta(s)')
  const [via, setVia] = useState('Oral')
  const [tipoAdministracion, setTipoAdministracion] = useState<TipoAdministracionReceta>('PROGRAMADA')
  const [frecuencia, setFrecuencia] = useState('Cada 8 horas')
  const [duracionCantidad, setDuracionCantidad] = useState('')
  const [duracionUnidad, setDuracionUnidad] = useState('días')
  const [condicionPrn, setCondicionPrn] = useState('')
  const [dosisMaxima24h, setDosisMaxima24h] = useState('')
  const [mostrarAdicionales, setMostrarAdicionales] = useState(false)
  const [indicacionesAdicionales, setIndicacionesAdicionales] = useState('')
  const [alergiasRevisadas, setAlergiasRevisadas] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [error, setError] = useState('')

  // Regla dependiente según forma farmacéutica seleccionada
  const reglaForma = useMemo(
    () => FORMAS_FARMACEUTICAS.find(f => f.value === formaFarmaceutica) ?? FORMAS_FARMACEUTICAS[0],
    [formaFarmaceutica],
  )

  const opcionesVia = useMemo(
    () => reglaForma.vias.map(v => ({ value: v, label: v })),
    [reglaForma],
  )

  const opcionesUnidadDosis = useMemo(
    () => reglaForma.unidades.map(u => ({ value: u, label: u })),
    [reglaForma],
  )

  // Al cambiar forma farmacéutica, ajustar automáticamente vía y unidad si ya no son compatibles
  useEffect(() => {
    if (!reglaForma.vias.includes(via)) {
      setVia(reglaForma.vias[0])
    }
    if (!reglaForma.unidades.includes(unidadDosis)) {
      setUnidadDosis(reglaForma.unidades[0])
    }
  }, [reglaForma, via, unidadDosis])

  // Al pasar a PRN, asegurar unidad válida (días / semanas)
  useEffect(() => {
    if (tipoAdministracion === 'SEGUN_NECESIDAD' && duracionUnidad === 'dosis') {
      setDuracionUnidad('días')
    }
  }, [tipoAdministracion, duracionUnidad])

  // Hidratar campos cuando se abre en modo edición o limpiar cuando es nuevo
  useEffect(() => {
    if (!open) return
    if (recetaInicial) {
      const forma =
        FORMAS_FARMACEUTICAS.find(f => f.value === recetaInicial.formaFarmaceutica) ??
        FORMAS_FARMACEUTICAS[0]
      setNombre(recetaInicial.medicamento || '')
      setConcentracion(recetaInicial.concentracion || '')
      setFormaFarmaceutica(forma.value)

      // Parsear dosis ("1 tableta(s)" -> cantidad "1", unidad "tableta(s)")
      const dosisRaw = (recetaInicial.dosis || '').trim()
      const unidadMatch = forma.unidades.find(u => dosisRaw.endsWith(u))
      if (unidadMatch) {
        setCantidadDosis(dosisRaw.slice(0, dosisRaw.length - unidadMatch.length).trim())
        setUnidadDosis(unidadMatch)
      } else {
        const partes = dosisRaw.split(/\s+/)
        setCantidadDosis(partes[0] || '')
        setUnidadDosis(forma.unidades[0])
      }

      setVia(
        recetaInicial.viaAdministracion && forma.vias.includes(recetaInicial.viaAdministracion)
          ? recetaInicial.viaAdministracion
          : forma.vias[0],
      )
      setTipoAdministracion(recetaInicial.tipoAdministracion || 'PROGRAMADA')
      setFrecuencia(
        recetaInicial.frecuencia && OPCIONES_FRECUENCIA.some(o => o.value === recetaInicial.frecuencia)
          ? recetaInicial.frecuencia
          : 'Cada 8 horas',
      )

      // Parsear duración ("7 días" -> cantidad "7", unidad "días")
      const durRaw = (recetaInicial.duracion || '').trim()
      const durMatch = durRaw.match(/^(\d+)\s*(días|semanas|dosis)$/i)
      if (durMatch) {
        setDuracionCantidad(durMatch[1])
        setDuracionUnidad(durMatch[2].toLowerCase())
      } else {
        setDuracionCantidad(durRaw.replace(/[^\d]/g, ''))
        setDuracionUnidad('días')
      }

      setCondicionPrn(recetaInicial.condicionAdministracion || '')
      setDosisMaxima24h(recetaInicial.dosisMaxima24h || '')
      setIndicacionesAdicionales(recetaInicial.observaciones || '')
      setMostrarAdicionales(Boolean(recetaInicial.observaciones))
      setAlergiasRevisadas(true)
      setError('')
    } else {
      setNombre('')
      setConcentracion('')
      setFormaFarmaceutica('Tableta / comprimido')
      setCantidadDosis('')
      setUnidadDosis('tableta(s)')
      setVia('Oral')
      setTipoAdministracion('PROGRAMADA')
      setFrecuencia('Cada 8 horas')
      setDuracionCantidad('')
      setDuracionUnidad('días')
      setCondicionPrn('')
      setDosisMaxima24h('')
      setMostrarAdicionales(false)
      setIndicacionesAdicionales('')
      setAlergiasRevisadas(false)
      setError('')
    }
    setCopiado(false)
  }, [open, recetaInicial])

  // Evaluación clínica de seguridad del paciente (alergias y contraindicaciones)
  const estadoSeguridad = useMemo(() => {
    const raw = (alergiasPaciente || '').trim()
    const normAlergias = normalizar(raw)
    const normMed = normalizar(nombre)

    const esSinAlergiasExplicito =
      normAlergias.startsWith('no ') ||
      normAlergias === 'no' ||
      normAlergias.startsWith('ningun') ||
      normAlergias.startsWith('sin alergia') ||
      normAlergias.startsWith('niega')

    if (!raw) {
      return {
        tipo: 'NO_REGISTRADAS' as const,
        alergiaDetectada: null,
        requiereCheck: true,
      }
    }

    if (esSinAlergiasExplicito) {
      return {
        tipo: 'SIN_ALERGIAS' as const,
        alergiaDetectada: null,
        requiereCheck: false,
      }
    }

    // Buscar contraindicación cruzada o directa con el medicamento ingresado
    if (normMed.length >= 3) {
      for (const grupo of GRUPOS_CONTRAINDICACION) {
        const tieneAlergiaGrupo = grupo.alergiaKeys.some(k => normAlergias.includes(k))
        const medEnGrupo = grupo.medKeys.some(k => normMed.includes(k))
        if (tieneAlergiaGrupo && medEnGrupo) {
          return {
            tipo: 'CONTRAINDICACION' as const,
            alergiaDetectada: grupo.etiqueta,
            requiereCheck: true,
          }
        }
      }

      const tokensAlergia = normAlergias
        .split(/[,;/\n]+/)
        .map(s => s.trim())
        .filter(s => s.length >= 4)
      const coincidenciaDirecta = tokensAlergia.find(t => normMed.includes(t) || t.includes(normMed))
      if (coincidenciaDirecta) {
        return {
          tipo: 'CONTRAINDICACION' as const,
          alergiaDetectada: coincidenciaDirecta,
          requiereCheck: true,
        }
      }
    }

    return {
      tipo: 'CON_ALERGIAS' as const,
      alergiaDetectada: raw,
      requiereCheck: true,
    }
  }, [alergiasPaciente, nombre])

  // Generación en tiempo real de la vista previa de la receta
  const vistaPreviaTexto = useMemo(() => {
    if (!nombre.trim() || !concentracion.trim() || !cantidadDosis.trim()) {
      return ''
    }

    const dosisTxt = `${cantidadDosis.trim()} ${unidadDosis}`
    const medTxt = `${nombre.trim()} ${concentracion.trim()} (${formaFarmaceutica})`
    const viaTxt = `por vía ${via}`

    let esquema = ''
    if (tipoAdministracion === 'PROGRAMADA') {
      if (!frecuencia || !duracionCantidad.trim()) return ''
      esquema = `${frecuencia.toLowerCase()} durante ${duracionCantidad.trim()} ${duracionUnidad}`
    } else if (tipoAdministracion === 'SEGUN_NECESIDAD') {
      if (!frecuencia || !duracionCantidad.trim() || !condicionPrn.trim() || !dosisMaxima24h.trim()) return ''
      esquema = `según necesidad en caso de ${condicionPrn.trim()}, intervalo mínimo ${frecuencia.toLowerCase()}, máximo por ${duracionCantidad.trim()} ${duracionUnidad} (dosis máx. en 24 h: ${dosisMaxima24h.trim()})`
    } else {
      esquema = 'en dosis única'
    }

    const extra = indicacionesAdicionales.trim() ? `. ${indicacionesAdicionales.trim()}` : '.'
    return `Administrar ${dosisTxt} de ${medTxt} ${viaTxt}, ${esquema}${extra}`
  }, [
    nombre,
    concentracion,
    formaFarmaceutica,
    unidadDosis,
    cantidadDosis,
    via,
    tipoAdministracion,
    frecuencia,
    duracionCantidad,
    duracionUnidad,
    condicionPrn,
    dosisMaxima24h,
    indicacionesAdicionales,
  ])

  const formularioValido = Boolean(
    vistaPreviaTexto && (!estadoSeguridad.requiereCheck || alergiasRevisadas),
  )

  if (!open) return null

  const handleReset = () => {
    setNombre('')
    setConcentracion('')
    setFormaFarmaceutica('Tableta / comprimido')
    setCantidadDosis('')
    setUnidadDosis('tableta(s)')
    setVia('Oral')
    setTipoAdministracion('PROGRAMADA')
    setFrecuencia('Cada 8 horas')
    setDuracionCantidad('')
    setDuracionUnidad('días')
    setCondicionPrn('')
    setDosisMaxima24h('')
    setMostrarAdicionales(false)
    setIndicacionesAdicionales('')
    setAlergiasRevisadas(false)
    setCopiado(false)
    setError('')
  }

  const handleCopiar = async () => {
    if (!vistaPreviaTexto) return
    try {
      await navigator.clipboard.writeText(vistaPreviaTexto)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 2000)
    } catch {
      // ignore
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!nombre.trim()) {
      setError('El nombre del medicamento es obligatorio.')
      return
    }
    if (!concentracion.trim()) {
      setError('La concentración es obligatoria (ej. 500 mg).')
      return
    }
    if (!cantidadDosis.trim()) {
      setError('Ingresa la dosis por administración.')
      return
    }
    if (tipoAdministracion === 'PROGRAMADA' && !duracionCantidad.trim()) {
      setError('Ingresa la duración del tratamiento.')
      return
    }
    if (tipoAdministracion === 'SEGUN_NECESIDAD') {
      if (!duracionCantidad.trim() || !condicionPrn.trim() || !dosisMaxima24h.trim()) {
        setError('Completa la duración máxima, la condición (en caso de) y la dosis máxima en 24 h.')
        return
      }
    }
    if (estadoSeguridad.requiereCheck && !alergiasRevisadas) {
      setError('Confirma que has revisado las alergias y antecedentes relevantes del paciente.')
      return
    }

    const nuevaReceta: RecetaItem = {
      id: Date.now(),
      medicamento: nombre.trim(),
      concentracion: concentracion.trim(),
      formaFarmaceutica,
      dosis: `${cantidadDosis.trim()} ${unidadDosis}`,
      viaAdministracion: via,
      tipoAdministracion,
      frecuencia: tipoAdministracion === 'DOSIS_UNICA' ? 'Dosis única' : frecuencia,
      duracion:
        tipoAdministracion === 'DOSIS_UNICA'
          ? '1 dosis'
          : `${duracionCantidad.trim()} ${duracionUnidad}`,
      condicionAdministracion:
        tipoAdministracion === 'SEGUN_NECESIDAD' ? condicionPrn.trim() : undefined,
      dosisMaxima24h:
        tipoAdministracion === 'SEGUN_NECESIDAD' ? dosisMaxima24h.trim() : undefined,
      observaciones: indicacionesAdicionales.trim() || undefined,
    }

    onEmitir(nuevaReceta)
    handleReset()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={loading ? undefined : onClose}
      />

      {/* Contenedor Modal con tokens de NeoDent */}
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-line bg-surface px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
              <Icon name="pill" size={19} />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-ink leading-tight">
                {editando ? 'Editar medicamento' : 'Agregar medicamento'}
              </h2>
              <p className="text-xs text-ink-soft">
                Receta odontológica
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="cursor-pointer rounded-lg p-1.5 text-ink-soft transition-colors hover:bg-hover hover:text-ink"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-xs font-semibold text-danger">
              {error}
            </div>
          )}

          {/* ================================================================= */}
          {/* BLOQUE DE SEGURIDAD CLÍNICA DEL PACIENTE                          */}
          {/* ================================================================= */}
          {estadoSeguridad.tipo === 'SIN_ALERGIAS' && (
            <div className="flex items-start gap-3 rounded-xl border border-line bg-slate-50 px-4 py-3 text-xs">
              <Icon name="shieldCheck" size={18} className="mt-0.5 shrink-0 text-brand" />
              <div>
                <p className="font-bold text-ink">Sin alergias conocidas</p>
                <p className="text-ink-soft">Según la información clínica registrada.</p>
              </div>
            </div>
          )}

          {estadoSeguridad.tipo === 'NO_REGISTRADAS' && (
            <div className="space-y-2.5 rounded-xl border border-warn/35 bg-warn-soft/80 px-4 py-3 text-xs">
              <div className="flex items-start gap-2.5 text-warn">
                <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-bold">Alergias no registradas</p>
                  <p className="opacity-90">Verificar con el paciente antes de prescribir.</p>
                </div>
              </div>
              <div className="pt-0.5">
                <Checkbox
                  checked={alergiasRevisadas}
                  onChange={e => {
                    setAlergiasRevisadas(e.target.checked)
                    setError('')
                  }}
                  label={
                    <span className="text-xs font-semibold text-warn">
                      He revisado las alergias y antecedentes relevantes.
                    </span>
                  }
                />
              </div>
            </div>
          )}

          {estadoSeguridad.tipo === 'CON_ALERGIAS' && (
            <div className="space-y-2.5 rounded-xl border border-warn/35 bg-warn-soft/80 px-4 py-3 text-xs">
              <div className="flex items-start gap-2.5 text-warn">
                <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-bold">Seguridad del paciente</p>
                  <p className="opacity-90">
                    Alergias registradas: <strong>{estadoSeguridad.alergiaDetectada}</strong>
                  </p>
                </div>
              </div>
              <div className="pt-0.5">
                <Checkbox
                  checked={alergiasRevisadas}
                  onChange={e => {
                    setAlergiasRevisadas(e.target.checked)
                    setError('')
                  }}
                  label={
                    <span className="text-xs font-semibold text-warn">
                      He revisado las alergias y antecedentes relevantes.
                    </span>
                  }
                />
              </div>
            </div>
          )}

          {estadoSeguridad.tipo === 'CONTRAINDICACION' && (
            <div className="space-y-2.5 rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-xs">
              <div className="flex items-start gap-2.5 text-danger">
                <Icon name="warning" size={17} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-bold">Alerta de posible contraindicación</p>
                  <p>
                    El paciente tiene una alergia registrada a{' '}
                    <strong>{estadoSeguridad.alergiaDetectada}</strong> y se ha ingresado{' '}
                    <strong>{nombre.trim()}</strong>.
                  </p>
                </div>
              </div>
              <div className="pt-0.5">
                <Checkbox
                  checked={alergiasRevisadas}
                  onChange={e => {
                    setAlergiasRevisadas(e.target.checked)
                    setError('')
                  }}
                  label={
                    <span className="text-xs font-semibold text-danger">
                      Confirmo bajo criterio clínico que he evaluado esta alerta.
                    </span>
                  }
                />
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* SECCIÓN 1: MEDICAMENTO                                            */}
          {/* ================================================================= */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
              Medicamento
            </h3>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Nombre del medicamento <span className="text-danger">*</span>
              </label>
              <Input
                placeholder="Ingresar medicamento"
                value={nombre}
                onChange={e => {
                  setError('')
                  setNombre(e.target.value)
                }}
                required
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Concentración <span className="text-danger">*</span>
                </label>
                <Input
                  placeholder={reglaForma.placeholderConcentracion}
                  value={concentracion}
                  onChange={e => {
                    setError('')
                    setConcentracion(e.target.value)
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Forma farmacéutica <span className="text-danger">*</span>
                </label>
                <AnimatedSelect
                  label="Forma farmacéutica"
                  options={FORMAS_FARMACEUTICAS.map(f => ({ value: f.value, label: f.label }))}
                  value={formaFarmaceutica}
                  onChange={val => {
                    setError('')
                    setFormaFarmaceutica(val)
                  }}
                  className="w-full text-xs"
                />
              </div>
            </div>
          </div>

          {/* ================================================================= */}
          {/* SECCIÓN 2: INDICACIONES DE USO (CAMPOS DEPENDIENTES)              */}
          {/* ================================================================= */}
          <div className="space-y-3.5 border-t border-line pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
              Indicaciones de uso
            </h3>

            {/* Dosis por administración + Vía dependiente */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Dosis por administración <span className="text-danger">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Cantidad"
                    value={cantidadDosis}
                    inputMode="text"
                    onChange={e => {
                      setError('')
                      setCantidadDosis(e.target.value)
                    }}
                    className="flex-1"
                  />
                  {opcionesUnidadDosis.length > 1 ? (
                    <div className="w-42 shrink-0">
                      <AnimatedSelect
                        label="Unidad de dosis"
                        options={opcionesUnidadDosis}
                        value={unidadDosis}
                        onChange={val => setUnidadDosis(val)}
                        className="w-full text-xs"
                      />
                    </div>
                  ) : (
                    <span className="inline-flex h-10 shrink-0 items-center rounded-xl border border-line bg-alt/60 px-3 text-xs font-semibold text-ink-soft">
                      {unidadDosis}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Vía de administración <span className="text-danger">*</span>
                </label>
                <AnimatedSelect
                  label="Vía de administración"
                  options={opcionesVia}
                  value={via}
                  onChange={val => setVia(val)}
                  className="w-full text-xs"
                />
              </div>
            </div>

            {/* Tipo de administración (segmented pills) */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Tipo de administración <span className="text-danger">*</span>
              </label>
              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-alt/40 p-1">
                {(
                  [
                    { id: 'PROGRAMADA', label: 'Programada' },
                    { id: 'SEGUN_NECESIDAD', label: 'Según necesidad' },
                    { id: 'DOSIS_UNICA', label: 'Dosis única' },
                  ] as const
                ).map(opt => {
                  const activo = tipoAdministracion === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setError('')
                        setTipoAdministracion(opt.id)
                      }}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                        activo
                          ? 'bg-surface text-ink shadow-xs ring-1 ring-line'
                          : 'text-ink-soft hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Campos dinámicos según Tipo de administración */}
            <AnimatePresence mode="wait" initial={false}>
              {tipoAdministracion === 'PROGRAMADA' && (
                <motion.div
                  key="programada"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink">
                      Frecuencia <span className="text-danger">*</span>
                    </label>
                    <AnimatedSelect
                      label="Frecuencia"
                      options={OPCIONES_FRECUENCIA}
                      value={frecuencia}
                      onChange={val => setFrecuencia(val)}
                      className="w-full text-xs"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink">
                      Duración <span className="text-danger">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="Cantidad"
                        value={duracionCantidad}
                        inputMode="numeric"
                        onChange={e => {
                          setError('')
                          setDuracionCantidad(e.target.value.replace(/[^\d]/g, ''))
                        }}
                        className="flex-1"
                      />
                      <div className="w-28 shrink-0">
                        <AnimatedSelect
                          label="Unidad duración"
                          options={OPCIONES_UNIDAD_DURACION}
                          value={duracionUnidad}
                          onChange={val => setDuracionUnidad(val)}
                          className="w-full text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {tipoAdministracion === 'SEGUN_NECESIDAD' && (
                <motion.div
                  key="prn"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-ink">
                        Intervalo mínimo <span className="text-danger">*</span>
                      </label>
                      <AnimatedSelect
                        label="Intervalo mínimo"
                        options={OPCIONES_FRECUENCIA}
                        value={frecuencia}
                        onChange={val => setFrecuencia(val)}
                        className="w-full text-xs"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-ink">
                        Duración máxima <span className="text-danger">*</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <Input
                          placeholder="Cantidad"
                          value={duracionCantidad}
                          inputMode="numeric"
                          onChange={e => {
                            setError('')
                            setDuracionCantidad(e.target.value.replace(/[^\d]/g, ''))
                          }}
                          className="flex-1"
                        />
                        <div className="w-28 shrink-0">
                          <AnimatedSelect
                            label="Unidad duración máxima"
                            options={OPCIONES_UNIDAD_DURACION_PRN}
                            value={duracionUnidad}
                            onChange={val => setDuracionUnidad(val)}
                            className="w-full text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-ink">
                        Administrar en caso de <span className="text-danger">*</span>
                      </label>
                      <Input
                        placeholder="Ej. Dolor"
                        value={condicionPrn}
                        onChange={e => {
                          setError('')
                          setCondicionPrn(e.target.value)
                        }}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-ink">
                        Dosis máxima en 24 h <span className="text-danger">*</span>
                      </label>
                      <Input
                        placeholder={`Ej. 4 ${unidadDosis}`}
                        value={dosisMaxima24h}
                        onChange={e => {
                          setError('')
                          setDosisMaxima24h(e.target.value)
                        }}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Indicaciones adicionales (colapsable) */}
            <div>
              <button
                type="button"
                onClick={() => setMostrarAdicionales(prev => !prev)}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
              >
                <Icon name={mostrarAdicionales ? 'chevronDown' : 'plus'} size={14} />
                <span>Indicaciones adicionales (opcional)</span>
              </button>

              <AnimatePresence initial={false}>
                {mostrarAdicionales && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <textarea
                      className="mt-2 h-18 w-full resize-none rounded-xl border border-line bg-surface p-3 text-xs leading-relaxed text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                      maxLength={255}
                      placeholder="Ej. Tomar después de los alimentos, no consumir alcohol..."
                      value={indicacionesAdicionales}
                      onChange={e => setIndicacionesAdicionales(e.target.value)}
                    />
                    <p
                      className={`mt-1 text-right text-[11px] font-medium ${
                        indicacionesAdicionales.length >= 230 ? 'text-amber-600' : 'text-muted'
                      }`}
                    >
                      {indicacionesAdicionales.length} / 255
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ================================================================= */}
          {/* VISTA PREVIA DE LA RECETA                                         */}
          {/* ================================================================= */}
          <div className="rounded-xl border border-line bg-slate-50/90 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                <Icon name="fileText" size={14} className="text-brand" />
                Vista previa de la receta
              </span>
              {vistaPreviaTexto && (
                <button
                  type="button"
                  onClick={handleCopiar}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-ink-soft hover:bg-hover hover:text-brand transition-colors"
                >
                  <Icon name={copiado ? 'check' : 'clipboard'} size={12} />
                  <span>{copiado ? 'Copiado' : 'Copiar'}</span>
                </button>
              )}
            </div>
            <p className="text-xs leading-relaxed text-ink-soft">
              {vistaPreviaTexto || 'La indicación se generará al completar los campos.'}
            </p>
          </div>

          {/* Footer de acciones */}
          <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              icon="check"
              disabled={loading || !formularioValido}
            >
              {editando ? 'Guardar cambios' : 'Agregar medicamento'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
