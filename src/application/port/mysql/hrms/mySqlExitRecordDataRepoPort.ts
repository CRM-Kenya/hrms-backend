import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import type { ExitRequestChangeLog } from '@/infrastructure/orm/sqlize/models/ExitRequestChangeLog'
import type { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import type { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import type { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import type { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import type { Template } from '@/infrastructure/orm/sqlize/models/Template'

/** The tables the ExitRecord use case reads and writes. */
export type TMySqlExitRecordDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
  employee: typeof Employee
  exitRequest: typeof ExitRequest
  exitRequestChangeLog: typeof ExitRequestChangeLog
  hrExitPolicyDetail: typeof HrExitPolicyDetail
  hrGeneratedLetter: typeof HrGeneratedLetter
  hrLetterTemplate: typeof HrLetterTemplate
  mSeparationMaster: typeof MSeparationMaster
  template: typeof Template
}
