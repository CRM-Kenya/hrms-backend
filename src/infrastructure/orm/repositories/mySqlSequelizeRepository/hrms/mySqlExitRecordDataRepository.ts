import { TMySqlExitRecordDataRepoPort } from '@/application/port/mysql/hrms/mySqlExitRecordDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestChangeLog } from '@/infrastructure/orm/sqlize/models/ExitRequestChangeLog'
import { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import { Template } from '@/infrastructure/orm/sqlize/models/Template'

export const mySqlExitRecordDataRepository: TMySqlExitRecordDataRepoPort = {
  department: Department,
  designation: Designation,
  employee: Employee,
  exitRequest: ExitRequest,
  exitRequestChangeLog: ExitRequestChangeLog,
  hrExitPolicyDetail: HrExitPolicyDetail,
  hrGeneratedLetter: HrGeneratedLetter,
  hrLetterTemplate: HrLetterTemplate,
  mSeparationMaster: MSeparationMaster,
  template: Template,
}
