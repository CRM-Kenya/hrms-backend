import { TMySqlExitSetupDataRepoPort } from '@/application/port/mysql/hrms/mySqlExitSetupDataRepoPort'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitActivityDependency } from '@/infrastructure/orm/sqlize/models/ExitActivityDependency'
import { ExitActivityExitMode } from '@/infrastructure/orm/sqlize/models/ExitActivityExitMode'
import { HrExitBenefit } from '@/infrastructure/orm/sqlize/models/HrExitBenefit'
import { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import { HrNotificationSetting } from '@/infrastructure/orm/sqlize/models/HrNotificationSetting'
import { MEmployeeGroup } from '@/infrastructure/orm/sqlize/models/MEmployeeGroup'
import { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { Survey } from '@/infrastructure/orm/sqlize/models/Survey'
import { Template } from '@/infrastructure/orm/sqlize/models/Template'

export const mySqlExitSetupDataRepository: TMySqlExitSetupDataRepoPort = {
  approvalWorkflow: ApprovalWorkflow,
  designation: Designation,
  exitActivity: ExitActivity,
  exitActivityDependency: ExitActivityDependency,
  exitActivityExitMode: ExitActivityExitMode,
  hrExitBenefit: HrExitBenefit,
  hrLetterTemplate: HrLetterTemplate,
  hrModuleSetting: HrModuleSetting,
  hrNotificationSetting: HrNotificationSetting,
  mEmployeeGroup: MEmployeeGroup,
  mExitReason: MExitReason,
  mHrmsRoles: MHrmsRoles,
  mSeparationMaster: MSeparationMaster,
  module: Module,
  survey: Survey,
  template: Template,
}
