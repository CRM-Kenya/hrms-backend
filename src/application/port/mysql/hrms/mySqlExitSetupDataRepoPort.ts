import type { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import type { ExitActivityDependency } from '@/infrastructure/orm/sqlize/models/ExitActivityDependency'
import type { ExitActivityExitMode } from '@/infrastructure/orm/sqlize/models/ExitActivityExitMode'
import type { HrExitBenefit } from '@/infrastructure/orm/sqlize/models/HrExitBenefit'
import type { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import type { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import type { HrNotificationSetting } from '@/infrastructure/orm/sqlize/models/HrNotificationSetting'
import type { MEmployeeGroup } from '@/infrastructure/orm/sqlize/models/MEmployeeGroup'
import type { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import type { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import type { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import type { Module } from '@/infrastructure/orm/sqlize/models/Module'
import type { Survey } from '@/infrastructure/orm/sqlize/models/Survey'
import type { Template } from '@/infrastructure/orm/sqlize/models/Template'

/** The tables the ExitSetup use case reads and writes. */
export type TMySqlExitSetupDataRepoPort = {
  approvalWorkflow: typeof ApprovalWorkflow
  designation: typeof Designation
  exitActivity: typeof ExitActivity
  exitActivityDependency: typeof ExitActivityDependency
  exitActivityExitMode: typeof ExitActivityExitMode
  hrExitBenefit: typeof HrExitBenefit
  hrLetterTemplate: typeof HrLetterTemplate
  hrModuleSetting: typeof HrModuleSetting
  hrNotificationSetting: typeof HrNotificationSetting
  mEmployeeGroup: typeof MEmployeeGroup
  mExitReason: typeof MExitReason
  mHrmsRoles: typeof MHrmsRoles
  mSeparationMaster: typeof MSeparationMaster
  module: typeof Module
  survey: typeof Survey
  template: typeof Template
}
