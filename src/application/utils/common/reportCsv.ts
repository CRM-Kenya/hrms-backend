/** CSV of a report (B310): quotes and line breaks are escaped, and a cell that a spreadsheet could read as a formula starts with an apostrophe */
const cell = (value: unknown) => {
  if (value === null || value === undefined) return ''
  let text = typeof value === 'object' ? JSON.stringify(value) : String(value)
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export const buildReportCsv = (columns: { key: string; label: string }[], rows: Record<string, unknown>[]) =>
  [columns.map((c) => cell(c.label)).join(','), ...rows.map((r) => columns.map((c) => cell(r[c.key])).join(','))].join('\r\n')
