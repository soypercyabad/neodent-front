export interface MedicamentoImpresion {
  nombre: string
  detalle?: string
  indicaciones?: string
}

export interface DatosImpresionReceta {
  codigoCita: string
  fechaTexto: string
  pacienteNombre: string
  odontologoNombre: string
  numeroColegiatura?: string | null
  medicamentos: MedicamentoImpresion[]
  indicacionesGenerales?: string
}

export function extraerMedicamentosDeIndicaciones(rawIndic: string): MedicamentoImpresion[] {
  if (!rawIndic.includes('[Receta Médica]:')) return []
  const despues = rawIndic.split('[Receta Médica]:')[1] || ''
  const sinProx = despues.split(/\[Próxima cita sugerida\]:/i)[0] || ''
  const lineas = sinProx.split(/\n+/)
  const meds: MedicamentoImpresion[] = []

  for (const linea of lineas) {
    const t = linea.trim()
    if (!t.startsWith('•')) continue
    const items = t
      .split('•')
      .map(x => x.trim())
      .filter(Boolean)
    for (const item of items) {
      const [nombre, ...resto] = item.split(' - ')
      meds.push({
        nombre: nombre?.trim() || item,
        detalle: resto.length > 0 ? resto.join(' · ').trim() : undefined,
      })
    }
  }
  return meds
}

export function imprimirRecetaMedica(datos: DatosImpresionReceta) {
  const copTexto = datos.numeroColegiatura
    ? datos.numeroColegiatura.toUpperCase().startsWith('COP')
      ? datos.numeroColegiatura
      : `COP: ${datos.numeroColegiatura}`
    : 'Odontólogo tratante'

  const medsHtml = datos.medicamentos
    .map(
      m => `<li style="margin-bottom:14px;">
        <div style="font-weight:700;font-size:16px;color:#0f172a;">${m.nombre}</div>
        ${m.detalle ? `<div style="font-size:14.5px;color:#1e293b;margin-top:3px;">${m.detalle}</div>` : ''}
        ${m.indicaciones ? `<div style="font-size:13.5px;color:#334155;margin-top:3px;"><strong style="color:#0f172a;">Indicaciones:</strong> ${m.indicaciones}</div>` : ''}
      </li>`,
    )
    .join('')

  const win = window.open('', '_blank', 'width=800,height=650')
  if (!win) return

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receta Odontológica - ${datos.codigoCita}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 32px; color: #0f172a; line-height: 1.5; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; }
    .brand { font-size: 20px; font-weight: 800; color: #0284c7; }
    .meta { font-size: 12px; color: #475569; margin-bottom: 20px; }
    h3 { font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: #334155; margin: 18px 0 8px; }
    ul { padding-left: 18px; font-size: 14px; }
    .indic { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-size: 13px; white-space: pre-line; }
    .firma { margin-top: 48px; border-top: 1px solid #94a3b8; width: 240px; padding-top: 6px; font-size: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">NeoDents · Receta Odontológica</div>
      <div style="font-size:12px;color:#475569;">Cita N.º ${datos.codigoCita}</div>
    </div>
    <div style="font-size:12px;color:#475569;">Fecha: ${datos.fechaTexto}</div>
  </div>
  <div class="meta">
    <div><strong>Paciente:</strong> ${datos.pacienteNombre}</div>
    <div><strong>Odontólogo:</strong> ${datos.odontologoNombre}${datos.numeroColegiatura ? ` · ${copTexto}` : ''}</div>
  </div>
  <h3>Medicamentos prescritos (Rp/)</h3>
  ${medsHtml ? `<ul>${medsHtml}</ul>` : '<p style="font-size:13px;color:#64748b;">No se registraron medicamentos farmacológicos en esta atención.</p>'}
  ${datos.indicacionesGenerales ? `<h3>Indicaciones adicionales</h3><div class="indic">${datos.indicacionesGenerales}</div>` : ''}
  <div class="firma">
    <strong>${datos.odontologoNombre}</strong><br/>
    ${copTexto}
  </div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`)
  win.document.close()
}
