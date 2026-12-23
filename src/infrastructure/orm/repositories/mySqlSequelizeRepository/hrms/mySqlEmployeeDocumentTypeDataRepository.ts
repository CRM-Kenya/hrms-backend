import { TMySqlEmployeeDocumentTypeDataRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentTypeDataRepoPort'
import { MEmployeeDocumentType } from '@/infrastructure/orm/sqlize/models/MEmployeeDocumentType'

export const mySqlEmployeeDocumentTypeDataRepository: TMySqlEmployeeDocumentTypeDataRepoPort = {
  mEmployeeDocumentType: MEmployeeDocumentType,
}
