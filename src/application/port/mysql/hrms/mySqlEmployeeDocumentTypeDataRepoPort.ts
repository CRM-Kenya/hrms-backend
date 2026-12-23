import type { MEmployeeDocumentType } from '@/infrastructure/orm/sqlize/models/MEmployeeDocumentType'

/** The tables the EmployeeDocumentType use case reads and writes. */
export type TMySqlEmployeeDocumentTypeDataRepoPort = {
  mEmployeeDocumentType: typeof MEmployeeDocumentType
}
