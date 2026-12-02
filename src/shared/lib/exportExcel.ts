import * as XLSX from 'xlsx'

/**
 * Exporta un arreglo de objetos planos a un archivo Excel (.xlsx).
 */
export function exportToExcel(
  rows: Record<string, string | number | null | undefined>[],
  sheetName: string,
  fileName: string,
): void {
  if (rows.length === 0) return

  const worksheet = XLSX.utils.json_to_sheet(rows)

  // Ajuste automático de ancho de columnas
  const keys = Object.keys(rows[0])
  worksheet['!cols'] = keys.map(key => {
    const maxLen = Math.max(
      key.length,
      ...rows.map(r => String(r[key] ?? '').length),
    )
    return { wch: Math.min(Math.max(maxLen + 2, 12), 48) }
  })

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31))
  XLSX.writeFile(workbook, `${fileName}.xlsx`)
}
