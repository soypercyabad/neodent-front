import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi } from '../api/authApi'
import type { User } from '@/domain/identity'
import { AuthContext, type AuthStore, type PendingTwoFactor, } from './AuthContext'
import type { Credentials, RegisterInput } from './auth.types'
import { restoreSession } from './sessionService'
import { setTokenRefresher, setSessionExpiredHandler, setCurrentAccessToken } from '@/shared/api/apiClient'

import { mapProfileToUser } from './auth.mappers'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)

  const [accessToken, setAccessToken] = useState<string | null>(
    null,
  )

  const [pendingTwoFactor, setPendingTwoFactor] =
    useState<PendingTwoFactor | null>(null)

  const [isLoading, setIsLoading] = useState(true)

  const limpiarSesion = useCallback(() => {
    setCurrentAccessToken(null)
    setUser(null)
    setAccessToken(null)
    setPendingTwoFactor(null)
  }, [])

  /**
   * Obtiene el perfil real antes de establecer la sesión.
   * No guarda el JWT en localStorage ni sessionStorage.
   */
  const aplicarSesion = useCallback(async (token: string) => {
    const profile = await authApi.me(token)

    const authenticatedUser = mapProfileToUser(profile)

    setCurrentAccessToken(token)
    setAccessToken(token)
    setUser(authenticatedUser)
  }, [])

  /**
   * Establece el refrescador de token y el manejador de sesión expirada.
   */
  useEffect(() => {
    setTokenRefresher(async () => {
      try {
        const response = await authApi.refresh()
        // Renovación silenciosa: actualiza el JWT en apiClient sin cambiar el estado
        // de React, evitando que todas las pantallas vuelvan a cargar y parpadeen.
        setCurrentAccessToken(response.accessToken)
        return response.accessToken
      } catch {
        return null
      }
    })

    setSessionExpiredHandler(() => {limpiarSesion()})

    return () => {
      setTokenRefresher(null)
      setSessionExpiredHandler(null)
    }
  }, [limpiarSesion])

  /**
   * Restaura la sesión al recargar la página.
   * El refresh token permanece en la cookie HttpOnly.
   */
  useEffect(() => {
    let mounted = true

    const restaurarSesion = async () => {
      try {
        const { accessToken: token, profile } = await restoreSession()

        if (!mounted) return

        setCurrentAccessToken(token)
        setAccessToken(token)
        setUser(mapProfileToUser(profile))
      } catch {
        if (!mounted) return

        setCurrentAccessToken(null)
        setAccessToken(null)
        setUser(null)
      } finally {
        if (mounted) {
          setIsLoading(false)
        }
      }
    }

    void restaurarSesion()

    return () => {
      mounted = false
    }
  }, [])

  const login = useCallback(
    async ({ correo, password }: Credentials) => {
      const normalizedEmail = correo.trim().toLowerCase()

      const response = await authApi.login(
        normalizedEmail,
        password,
      )

      if (!response.requiresTwoFactor || !response.challengeId) {
        throw new Error(
          'El servidor no devolvió un desafío de segundo factor válido.',
        )
      }

      setPendingTwoFactor({
        challengeId: response.challengeId,
        correo: normalizedEmail,
      })
    },
    [],
  )

  const verifyTwoFactor = useCallback(
    async (codigo: string) => {
      if (!pendingTwoFactor) {
        throw new Error('No hay una verificación pendiente.')
      }

      const response = await authApi.verifyTwoFactor(
        pendingTwoFactor.challengeId,
        codigo,
      )

      await aplicarSesion(response.accessToken)

      setPendingTwoFactor(null)
    },
    [pendingTwoFactor, aplicarSesion],
  )

  const resendTwoFactor = useCallback(async () => {
    if (!pendingTwoFactor) {
      throw new Error('No hay una verificación pendiente.')
    }

    const response = await authApi.resendCode(
      pendingTwoFactor.challengeId,
    )

    setPendingTwoFactor((current) =>
      current
        ? {
            ...current,
            challengeId: response.challengeId,
          }
        : null,
    )
  }, [pendingTwoFactor])

  const register = useCallback(async (_input: RegisterInput) => {
    throw new Error(
      'El registro será conectado al backend en el siguiente módulo.',
    )
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      limpiarSesion()
    }
  }, [limpiarSesion])

  const recargarPerfil = useCallback(async () => {
    if (!accessToken) return
    try {
      const profile = await authApi.me(accessToken)
      setUser(mapProfileToUser(profile))
    } catch {
      // Ignorar error temporal de recarga
    }
  }, [accessToken])

  const value = useMemo<AuthStore>(
    () => ({
      user,
      accessToken,
      pendingTwoFactor,
      isLoading,

      login,
      verifyTwoFactor,
      resendTwoFactor,
      register,
      logout,
      recargarPerfil,
    }),
    [
      user,
      accessToken,
      pendingTwoFactor,
      isLoading,
      login,
      verifyTwoFactor,
      resendTwoFactor,
      register,
      logout,
      recargarPerfil,
    ],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}