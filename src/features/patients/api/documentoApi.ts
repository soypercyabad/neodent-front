import { apiRequest } from '@/shared/api/apiClient'

export interface DocumentoClinicoResponse {
  id: number
  pacienteId: number
  pacienteNombre: string
  citaId?: number
  claveAlmacenamiento: string
  nombreOriginal: string
  tipoMime: string
  tipoDocumento: string
  tamanoBytes: number
  visiblePaciente: boolean
  urlDescarga: string
  subidoPorNombre: string
  fechaCreacion: string
}

export const documentoApi = {
  listarDocumentos: (token: string, pacienteId: number) =>
    apiRequest<DocumentoClinicoResponse[]>(
      `/api/pacientes/${pacienteId}/documentos`,
      { accessToken: token },
    ),

  listarPorCita: (token: string, pacienteId: number, citaId: number) =>
    apiRequest<DocumentoClinicoResponse[]>(
      `/api/pacientes/${pacienteId}/documentos/cita/${citaId}`,
      { accessToken: token },
    ),

  subirDocumento: (token: string, pacienteId: number, formData: FormData) =>
    apiRequest<DocumentoClinicoResponse>(
      `/api/pacientes/${pacienteId}/documentos`,
      {
        method: 'POST',
        accessToken: token,
        body: formData,
      },
    ),

  eliminarDocumento: (token: string, pacienteId: number, documentoId: number) =>
    apiRequest<void>(
      `/api/pacientes/${pacienteId}/documentos/${documentoId}`,
      {
        method: 'DELETE',
        accessToken: token,
      },
    ),
}

