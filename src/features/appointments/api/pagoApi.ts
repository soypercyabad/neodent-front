import { apiRequest } from '@/shared/api/apiClient'

export interface RegistrarPagoRequest {
  monto: number
  metodoPago: string
  tipoComprobante: string
  numeroOperacion?: string
  concepto?: string
  esAdicional?: boolean
}

export interface PagoItemResponse {
  idPago: number
  citaId: number
  pacienteId: number
  pacienteNombre: string
  monto: number
  metodoPago: string
  estadoPago: string
  tipoComprobante: string
  numeroComprobante?: string
  numeroOperacion?: string
  concepto?: string
  esAdicional: boolean
  registradoPorNombre: string
  fechaPago: string
}

export interface ResumenPagoCitaResponse {
  citaId: number
  costoServicio: number
  totalPagado: number
  saldoPendiente: number
  checkInRealizado: boolean
  estadoPagoCita: 'PENDIENTE_PAGO' | 'PAGADO_TOTAL' | 'CON_SALDO_PENDIENTE'
  pagos: PagoItemResponse[]
}

export const pagoApi = {
  obtenerResumen: (token: string, citaId: number) =>
    apiRequest<ResumenPagoCitaResponse>(`/api/pagos/citas/${citaId}/resumen`, {
      accessToken: token,
    }),

  registrarPago: (token: string, citaId: number, data: RegistrarPagoRequest) =>
    apiRequest<PagoItemResponse>(`/api/pagos/citas/${citaId}`, {
      method: 'POST',
      accessToken: token,
      body: JSON.stringify(data),
    }),
}
