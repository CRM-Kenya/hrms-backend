import { TMySqlCompanyDocumentDataRepoPort } from '@/application/port/mysql/hrms/mySqlCompanyDocumentDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrCompanyDocument } from '@/infrastructure/orm/sqlize/models/HrCompanyDocument'
import { HrCompanyDocumentAck } from '@/infrastructure/orm/sqlize/models/HrCompanyDocumentAck'
import { HrCompanyFolder } from '@/infrastructure/orm/sqlize/models/HrCompanyFolder'
import { HrCompanyFolderTarget } from '@/infrastructure/orm/sqlize/models/HrCompanyFolderTarget'

export const mySqlCompanyDocumentDataRepository: TMySqlCompanyDocumentDataRepoPort = {
  employee: Employee,
  hrCompanyDocument: HrCompanyDocument,
  hrCompanyDocumentAck: HrCompanyDocumentAck,
  hrCompanyFolder: HrCompanyFolder,
  hrCompanyFolderTarget: HrCompanyFolderTarget,
}
