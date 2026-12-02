import { apiRequest } from '@/shared/api/apiClient'

export interface ItemTratamientoDto {
  id?: number
  servicioId?: number
  numeroPieza?: number
  superficie?: string
  diagnostico?: string
  procedimientoSugerido: string
  precio: number
  prioridad?: 'ALTA' | 'MEDIA' | 'BAJA'
  origen?: 'ODONTOGRAMA' | 'MANUAL'
  estado?: string
  citaId?: number
  observaciones?: string
}

export interface ItemTratamientoResponse {
  id: number
  planTratamientoId: number
  servicioId?: number
  servicioNombre?: string
  numeroPieza?: number
  superficie?: string
  diagnostico?: string
  procedimientoSugerido: string
  precio: number
  prioridad?: 'ALTA' | 'MEDIA' | 'BAJA'
  origen?: 'ODONTOGRAMA' | 'MANUAL'
  estado: 'PRESUPUESTADO' | 'PENDIENTE' | 'EN_PROCESO' | 'REALIZADO' | 'CANCELADO'
  citaId?: number
  observaciones?: string
  fechaRealizacion?: string
}

export interface PlanTratamientoResponse {
  id: number
  pacienteId: number
  pacienteNombre: string
  odontogramaId?: number
  odontologoId?: number
  odontologoNombre: string
  nombre: string
  estado: 'PROPUESTO' | 'ACEPTADO' | 'EN_PROCESO' | 'FINALIZADO' | 'CANCELADO'
  costoTotal: number
  observaciones?: string
  fechaCreacion: string
  fechaAceptacion?: string
  items: ItemTratamientoResponse[]
}

export interface CrearPlanTratamientoRequest {
  nombre: string
  odontogramaId?: number
  estado?: string
  observaciones?: string
  items: ItemTratamientoDto[]
}

export interface ActualizarEstadoItemRequest {
  estado: string
  citaId?: number
}

export const tratamientoApi = {
  obtenerPlanes: (token: string, pacienteId: number) =>
    apiRequest<PlanTratamientoResponse[]>(
      `/api/pacientes/${pacienteId}/tratamientos`,
      { accessToken: token },
    ),

  obtenerPlan: (token: string, pacienteId: number, planId: number) =>
    apiRequest<PlanTratamientoResponse>(
      `/api/pacientes/${pacienteId}/tratamientos/${planId}`,
      { accessToken: token },
    ),

  crearPlan: (
    token: string,
    pacienteId: number,
    data: CrearPlanTratamientoRequest,
  ) =>
    apiRequest<PlanTratamientoResponse>(
      `/api/pacientes/${pacienteId}/tratamientos`,
      {
        method: 'POST',
        accessToken: token,
        body: JSON.stringify(data),
      },
    ),

  generarDesdeOdontograma: (
    token: string,
    pacienteId: number,
    odontogramaId: number,
  ) =>
    apiRequest<PlanTratamientoResponse>(
      `/api/pacientes/${pacienteId}/tratamientos/desde-odontograma/${odontogramaId}`,
      {
        method: 'POST',
        accessToken: token,
      },
    ),

  actualizarEstadoItem: (
    token: string,
    pacienteId: number,
    itemId: number,
    data: ActualizarEstadoItemRequest,
  ) =>
    apiRequest<ItemTratamientoResponse>(
      `/api/pacientes/${pacienteId}/tratamientos/items/${itemId}/estado`,
      {
        method: 'PUT',
        accessToken: token,
        body: JSON.stringify(data),
      },
    ),
}

