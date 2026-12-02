import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { cn } from '@/shared/lib/cn'

export interface BreadcrumbItem {
  label: string
  to?: string
}

export interface BackLinkProps {
  /** Ruta de retorno al hacer clic en la flecha ←. Si se omite y hay `items`, usa el último segmento navegable. */
  to?: string
  /** Ruta jerárquica (migas de pan / breadcrumbs), ej.: Citas / ND-000016 / Paciente */
  items?: readonly BreadcrumbItem[]
  /** Texto simple (compatibilidad cuando no se pasa `items`). */
  children?: ReactNode
  className?: string
}

/**
 * Barra minimalista de retorno con migas de pan (Breadcrumbs):
 * `← Citas / ND-000016 / Paciente`
 */
export function BackLink({ to, items, children, className }: BackLinkProps) {
  const ultimoEnlace = items
    ? [...items].reverse().find(item => Boolean(item.to))?.to
    : undefined
  const rutaAtras = to ?? ultimoEnlace ?? '/'

  if (items && items.length > 0) {
    return (
      <nav
        aria-label="Ruta de navegación"
        className={cn(
          'mb-4 inline-flex flex-wrap items-center gap-1.5 print:hidden text-[0.9rem] text-ink-soft',
          className,
        )}
      >
        <Link
          to={rutaAtras}
          aria-label="Volver atrás"
          className="group -ml-1 inline-flex items-center justify-center rounded-md p-1 text-ink-soft transition-colors hover:bg-brand-soft/40 hover:text-brand"
        >
          <Icon
            name="arrowLeft"
            size={16}
            strokeWidth={2}
            className="transition-transform group-hover:-translate-x-0.5"
          />
        </Link>

        {items.map((item, idx) => {
          const esUltimo = idx === items.length - 1
          return (
            <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
              {idx > 0 && (
                <span className="select-none text-muted/50" aria-hidden="true">
                  /
                </span>
              )}
              {item.to && !esUltimo ? (
                <Link
                  to={item.to}
                  className="font-medium text-ink-soft transition-colors hover:text-brand"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  className="font-medium text-ink-soft"
                  aria-current={esUltimo ? 'page' : undefined}
                >
                  {item.label}
                </span>
              )}
            </span>
          )
        })}
      </nav>
    )
  }

  return (
    <Link
      to={rutaAtras}
      className={cn(
        'group mb-4 inline-flex items-center gap-1.5 print:hidden text-[0.9rem] font-medium text-ink-soft transition-colors hover:text-brand',
        className,
      )}
    >
      <Icon
        name="arrowLeft"
        size={16}
        strokeWidth={2}
        className="transition-transform group-hover:-translate-x-0.5"
      />
      <span>{children}</span>
    </Link>
  )
}
