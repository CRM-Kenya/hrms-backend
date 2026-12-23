import { TMySqlExitPolicyDataRepoPort } from '@/application/port/mysql/hrms/mySqlExitPolicyDataRepoPort'
import { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import { HrExitPolicyInitiator } from '@/infrastructure/orm/sqlize/models/HrExitPolicyInitiator'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrPolicyDesignation } from '@/infrastructure/orm/sqlize/models/HrPolicyDesignation'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'

export const mySqlExitPolicyDataRepository: TMySqlExitPolicyDataRepoPort = {
  hrExitPolicyDetail: HrExitPolicyDetail,
  hrExitPolicyInitiator: HrExitPolicyInitiator,
  hrPolicy: HrPolicy,
  hrPolicyDesignation: HrPolicyDesignation,
  mSeparationMaster: MSeparationMaster,
}
