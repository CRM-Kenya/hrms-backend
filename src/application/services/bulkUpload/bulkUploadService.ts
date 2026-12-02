import path from 'path'
import { Readable } from 'stream'
import ExcelJS from 'exceljs'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  TBulkCellValue,
  TBulkUploadColumn,
  TBulkUploadFile,
  TBulkUploadParseOptions,
  TBulkUploadProcessOptions,
  TBulkUploadResult,
  TBulkUploadRow,
  TBulkUploadRowError,
  TBulkUploadValidRow,
} from './bulkUploadTypes'

dayjs.extend(customParseFormat)

export const BULK_UPLOAD_EXTENSIONS = ['.csv', '.xlsx']
export const BULK_UPLOAD_DEFAULT_MAX_ROWS = 5000

// Excel stores dates as days since 1899-12-30; 25569 is the serial of 1970-01-01
const EXCEL_EPOCH_OFFSET_DAYS = 25569
const MS_PER_DAY = 86400000
const EXCEL_MAX_DATE_SERIAL = 2958465

/** Error for a single invalid row; collected in the result instead of failing the upload */
export class BulkUploadRowError extends Error {
  column?: string
  value?: TBulkCellValue

  constructor(message: string, column?: string, value?: TBulkCellValue) {
    super(message)
    Object.setPrototypeOf(this, new.target.prototype)
    this.column = column
    this.value = value
  }
}

const badRequest = (tag: string) =>
  new HttpError({ statusCode: StatusCodes.BAD_REQUEST, message: { tag }, description: tag })

const normalizeHeader = (header: string) => header.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Converts an exceljs cell value (rich text, formula, hyperlink, ...) to a plain value */
const normalizeCellValue = (value: ExcelJS.CellValue): TBulkCellValue => {
  if (value === null || value === undefined) return null
  if (value instanceof Date) return value
  if (typeof value === 'string') {
    const text = value.trim()
    return text === '' ? null : text
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if ('richText' in value) return normalizeCellValue(value.richText.map((part) => part.text).join(''))
  if ('hyperlink' in value) return normalizeCellValue(value.text as ExcelJS.CellValue)
  if ('result' in value) return normalizeCellValue(value.result as ExcelJS.CellValue)
  return null
}

const loadWorksheet = async (file: TBulkUploadFile): Promise<ExcelJS.Worksheet> => {
  const extension = path.extname(file.originalname || '').toLowerCase()
  const workbook = new ExcelJS.Workbook()

  try {
    if (extension === '.csv') {
      // Keep every value as raw text; dates and numbers are parsed by the column parsers
      return await workbook.csv.read(Readable.from(file.buffer), { map: (value: string) => value })
    }
    if (extension === '.xlsx') {
      await workbook.xlsx.load(file.buffer as unknown as ExcelJS.Buffer)
      const worksheet = workbook.worksheets[0]
      if (!worksheet) throw badRequest('Uploaded file does not contain any sheet')
      return worksheet
    }
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw badRequest('Unable to read the uploaded file, please upload a valid CSV or Excel file')
  }

  throw badRequest(`Unsupported file type, allowed types: ${BULK_UPLOAD_EXTENSIONS.join(', ')}`)
}

const rowValues = (row: ExcelJS.Row, columnCount: number): TBulkCellValue[] => {
  const values: TBulkCellValue[] = []
  for (let col = 1; col <= columnCount; col++) {
    values.push(normalizeCellValue(row.getCell(col).value))
  }
  return values
}

/**
 * Reads the first sheet of a CSV / XLSX file and maps every data row to the given columns.
 * The first non-empty row is treated as the header row. Fully empty rows are skipped.
 */
export const parseBulkUploadFile = async <K extends string>(
  file: TBulkUploadFile | undefined,
  columns: TBulkUploadColumn<K>[],
  options: TBulkUploadParseOptions = {},
): Promise<TBulkUploadRow<K>[]> => {
  if (!file?.buffer?.length) throw badRequest('Please upload a CSV or Excel file')

  const maxRows = options.maxRows ?? BULK_UPLOAD_DEFAULT_MAX_ROWS
  const worksheet = await loadWorksheet(file)
  const columnCount = worksheet.columnCount

  let headerIndexes: Map<K, number> | null = null
  const rows: TBulkUploadRow<K>[] = []

  for (let rowNumber = 1; rowNumber <= worksheet.rowCount; rowNumber++) {
    const values = rowValues(worksheet.getRow(rowNumber), columnCount)
    if (values.every((value) => value === null)) continue

    if (!headerIndexes) {
      headerIndexes = resolveHeaders(values, columns)
      continue
    }

    if (rows.length >= maxRows) {
      throw badRequest(`Uploaded file exceeds the maximum of ${maxRows} rows`)
    }

    const mapped = {} as Record<K, TBulkCellValue>
    for (const column of columns) {
      const index = headerIndexes.get(column.key)
      mapped[column.key] = index === undefined ? null : values[index] ?? null
    }
    rows.push({ rowNumber, values: mapped })
  }

  if (!headerIndexes) throw badRequest('Uploaded file is empty')
  if (!rows.length) throw badRequest('Uploaded file does not contain any data rows')

  return rows
}

const resolveHeaders = <K extends string>(
  headerValues: TBulkCellValue[],
  columns: TBulkUploadColumn<K>[],
): Map<K, number> => {
  // Strip a UTF-8 BOM that Excel adds to CSV exports
  const headers = headerValues.map((value) => normalizeHeader(String(value ?? '').replace(/^\uFEFF/, '')))
  const indexes = new Map<K, number>()

  for (const column of columns) {
    const names = [column.header, column.key, ...(column.aliases ?? [])].map(normalizeHeader)
    const index = headers.findIndex((header) => header !== '' && names.includes(header))
    if (index !== -1) indexes.set(column.key, index)
  }

  const missing = columns.filter((column) => column.required && !indexes.has(column.key))
  if (missing.length) {
    throw badRequest(`Missing required column(s): ${missing.map((column) => column.header).join(', ')}`)
  }

  return indexes
}

/**
 * Runs row level validation / mapping and persists the valid rows.
 * Rows rejected with BulkUploadRowError are reported in the result; any other error aborts the upload.
 */
export const processBulkUpload = async <K extends string, T>({
  rows,
  mapRow,
  persistRow,
  dryRun = false,
  allOrNothing = false,
}: TBulkUploadProcessOptions<K, T>): Promise<TBulkUploadResult> => {
  const errors: TBulkUploadRowError[] = []
  const validRows: TBulkUploadValidRow<T>[] = []

  for (const row of rows) {
    try {
      validRows.push({ rowNumber: row.rowNumber, data: await mapRow(row) })
    } catch (error) {
      if (!(error instanceof BulkUploadRowError)) throw error
      errors.push({ row: row.rowNumber, column: error.column, value: error.value, message: error.message })
    }
  }

  const skipPersist = dryRun || (allOrNothing && errors.length > 0)
  if (!skipPersist) {
    for (const validRow of validRows) {
      await persistRow(validRow)
    }
  }

  return {
    dry_run: dryRun,
    total_rows: rows.length,
    success_count: skipPersist && !dryRun ? 0 : validRows.length,
    failed_count: errors.length,
    errors,
  }
}

/** Builds a CSV template containing only the header row */
export const buildBulkUploadTemplateCsv = (columns: TBulkUploadColumn[]) =>
  columns.map((column) => `"${column.header.replace(/"/g, '""')}"`).join(',') + '\n'

/* ---------------------------------- Cell parsers ---------------------------------- */

const isEmpty = (value: TBulkCellValue) => value === null || (typeof value === 'string' && value.trim() === '')

export const bulkCell = {
  /** Returns the trimmed text value, or null when empty */
  text: (value: TBulkCellValue, column: string, required = false): string | null => {
    if (isEmpty(value)) {
      if (required) throw new BulkUploadRowError(`${column} is required`, column, value)
      return null
    }
    if (value instanceof Date) return value.toISOString().slice(0, 10)
    return String(value).trim()
  },

  /**
   * Parses a date cell to 'YYYY-MM-DD'.
   * Accepts real Excel dates, Excel date serial numbers and text in one of the given formats.
   */
  date: (
    value: TBulkCellValue,
    column: string,
    formats: string[],
    required = false,
  ): string | null => {
    if (isEmpty(value)) {
      if (required) throw new BulkUploadRowError(`${column} is required`, column, value)
      return null
    }
    // Excel dates are stored as UTC midnight of the displayed date
    if (value instanceof Date) return value.toISOString().slice(0, 10)
    if (typeof value === 'number' && value > 0 && value <= EXCEL_MAX_DATE_SERIAL) {
      return new Date(Math.round((value - EXCEL_EPOCH_OFFSET_DAYS) * MS_PER_DAY)).toISOString().slice(0, 10)
    }
    const parsed = dayjs(String(value).trim(), formats, true)
    if (!parsed.isValid()) {
      throw new BulkUploadRowError(`${column} must be a valid date in ${formats[0]} format`, column, value)
    }
    return parsed.format('YYYY-MM-DD')
  },

  /** Matches the value (ignoring case) against the allowed values and returns the allowed value */
  enum: <E extends string>(
    value: TBulkCellValue,
    column: string,
    allowed: readonly E[],
    required = false,
  ): E | null => {
    const text = bulkCell.text(value, column, required)
    if (text === null) return null
    const match = allowed.find((option) => option.toLowerCase() === text.toLowerCase())
    if (!match) {
      throw new BulkUploadRowError(`${column} must be one of: ${allowed.join(', ')}`, column, value)
    }
    return match
  },

  number: (value: TBulkCellValue, column: string, required = false): number | null => {
    const text = bulkCell.text(value, column, required)
    if (text === null) return null
    const parsed = Number(text.replace(/,/g, ''))
    if (!Number.isFinite(parsed)) throw new BulkUploadRowError(`${column} must be a number`, column, value)
    return parsed
  },
}
