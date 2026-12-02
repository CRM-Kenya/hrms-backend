/** Normalized value of a single spreadsheet cell (empty cells are null) */
export type TBulkCellValue = string | number | boolean | Date | null

/** Column definition of a bulk upload file */
export type TBulkUploadColumn<K extends string = string> = {
  /** Key used to read the value from a parsed row */
  key: K
  /** Header written in the downloadable template */
  header: string
  /** Other accepted header names (matched ignoring case, spaces and symbols) */
  aliases?: string[]
  /** When true the header must be present in the uploaded file */
  required?: boolean
}

/** Uploaded file accepted by the bulk upload parser */
export type TBulkUploadFile = {
  buffer: Buffer
  originalname: string
}

export type TBulkUploadParseOptions = {
  /** Maximum number of data rows allowed (header excluded) */
  maxRows?: number
}

export type TBulkUploadRow<K extends string = string> = {
  /** Row number as shown in the spreadsheet (header row is 1) */
  rowNumber: number
  values: Record<K, TBulkCellValue>
}

export type TBulkUploadRowError = {
  row: number
  column?: string
  value?: TBulkCellValue
  message: string
}

export type TBulkUploadValidRow<T> = {
  rowNumber: number
  data: T
}

export type TBulkUploadProcessOptions<K extends string, T> = {
  rows: TBulkUploadRow<K>[]
  /** Validates and converts a raw row. Throw BulkUploadRowError to reject the row. */
  mapRow: (row: TBulkUploadRow<K>) => T | Promise<T>
  /** Persists a single valid row */
  persistRow: (row: TBulkUploadValidRow<T>) => Promise<void>
  /** Only validate, nothing is persisted */
  dryRun?: boolean
  /** Persist nothing when at least one row is invalid */
  allOrNothing?: boolean
}

export type TBulkUploadResult = {
  dry_run: boolean
  total_rows: number
  success_count: number
  failed_count: number
  errors: TBulkUploadRowError[]
}
