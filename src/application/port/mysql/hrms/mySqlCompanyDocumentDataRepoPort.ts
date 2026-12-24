import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrCompanyDocument } from '@/infrastructure/orm/sqlize/models/HrCompanyDocument'
import type { HrCompanyDocumentAck } from '@/infrastructure/orm/sqlize/models/HrCompanyDocumentAck'
import type { HrCompanyFolder } from '@/infrastructure/orm/sqlize/models/HrCompanyFolder'
import type { HrCompanyFolderTarget } from '@/infrastructure/orm/sqlize/models/HrCompanyFolderTarget'

/** The tables the CompanyDocument use case reads and writes. */
export type TMySqlCompanyDocumentDataRepoPort = {
  employee: typeof Employee
  hrCompanyDocument: typeof HrCompanyDocument
  hrCompanyDocumentAck: typeof HrCompanyDocumentAck
  hrCompanyFolder: typeof HrCompanyFolder
  hrCompanyFolderTarget: typeof HrCompanyFolderTarget
}
