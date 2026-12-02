import type { DetalleCita } from '../api/citaDetalleApi'
import type { ResumenPagoCitaResponse } from '../api/pagoApi'

export function imprimirComprobantePago(
  cita: DetalleCita,
  resumen: ResumenPagoCitaResponse,
) {
  const primerPago = resumen.pagos[0]
  const numeroComprobante =
    primerPago?.numeroComprobante || `B001-${String(cita.idCita).padStart(6, '0')}`
  const fechaEmision = primerPago?.fechaPago
    ? new Date(primerPago.fechaPago).toLocaleString('es-PE')
    : new Date().toLocaleString('es-PE')

  const filasPagos = resumen.pagos
    .map(
      p => `<tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${p.concepto || cita.servicioNombre}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${p.metodoPago || '-'}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">S/ ${Number(p.monto || 0).toFixed(2)}</td>
      </tr>`,
    )
    .join('')

  const total = Number(resumen.totalPagado || 0)
  const opGravada = total / 1.18
  const igv = total - opGravada

  const win = window.open('', '_blank', 'width=800,height=650')
  if (!win) return

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Comprobante ${numeroComprobante}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 32px; color: #0f172a; line-height: 1.5; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; }
    .brand { font-size: 20px; font-weight: 800; color: #0284c7; }
    .meta { font-size: 13px; color: #334155; margin-bottom: 20px; display: grid; gap: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 12px; }
    th { background: #f8fafc; text-align: left; padding: 8px 10px; border-bottom: 2px solid #cbd5e1; font-size: 11px; text-transform: uppercase; color: #475569; }
    .totales { margin-top: 18px; text-align: right; font-size: 15px; }
    .footer { margin-top: 36px; font-size: 12px; color: #64748b; text-align: center; border-top: 1px dashed #cbd5e1; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">NeoDents · Comprobante de Pago</div>
      <div style="font-size:12px;color:#475569;">Cita N.º ND-${String(cita.idCita).padStart(6, '0')} · ${cita.sedeNombre || 'Sede Principal'}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-weight:700;font-size:14px;">${numeroComprobante}</div>
      <div style="font-size:12px;color:#475569;">${fechaEmision}</div>
    </div>
  </div>
  <div class="meta">
    <div><strong>Paciente:</strong> ${cita.pacienteNombre}</div>
    <div><strong>Documento:</strong> ${cita.pacienteNumeroDocumento || '-'}</div>
    <div><strong>Servicio:</strong> ${cita.servicioNombre}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Concepto</th>
        <th>Método de pago</th>
        <th style="text-align:right;">Importe</th>
      </tr>
    </thead>
    <tbody>
      ${filasPagos}
    </tbody>
  </table>
  <div class="totales">
    <div style="font-size:13px;color:#475569;">Op. Gravada: S/ ${opGravada.toFixed(2)}</div>
    <div style="font-size:13px;color:#475569;">IGV (18%): S/ ${igv.toFixed(2)}</div>
    <div style="margin-top:4px;"><strong>Total pagado: S/ ${total.toFixed(2)}</strong></div>
    <div style="font-size:12px;color:#059669;margin-top:2px;">Estado: Pagado (Saldo S/ 0.00)</div>
  </div>
  <div class="footer">Gracias por su preferencia · Clínica Odontológica NeoDents</div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`)
  win.document.close()
}
