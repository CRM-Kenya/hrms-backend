import type { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import type { HrExitBenefit } from '@/infrastructure/orm/sqlize/models/HrExitBenefit'
import type { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import type { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import type { HrNotificationSetting } from '@/infrastructure/orm/sqlize/models/HrNotificationSetting'
import type { MEmployeeGroup } from '@/infrastructure/orm/sqlize/models/MEmployeeGroup'
import type { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import type { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import type { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import type { Survey } from '@/infrastructure/orm/sqlize/models/Survey'

type TPage = { offset: number; limit: number; search?: string }

/** Exit setup: exit modes, reasons, benefits, activities, settings and notification settings */
export type mySqlExitSetupRepoPort<T> = {
  /** Every dropdown of the exit setup screens */
  findSetupOptions: (transaction: T) => Promise<{
    modes: MSeparationMaster[]
    adminRoles: MHrmsRoles[]
    employeeGroups: MEmployeeGroup[]
    workflows: ApprovalWorkflow[]
    designations: Designation[]
    surveys: Survey[]
    templates: HrLetterTemplate[]
  }>
  findModuleIdByCode: (code: string, transaction: T) => Promise<number | null>

  listExitModes: (transaction: T) => Promise<MSeparationMaster[]>
  /** Another exit mode with the same name (case ignored), leaving out the one being saved */
  findExitModeByName: (name: string, exceptId: number | null, transaction: T) => Promise<MSeparationMaster | null>
  createExitMode: (data: Record<string, unknown>, transaction: T) => Promise<MSeparationMaster>
  findExitMode: (id: number, transaction: T) => Promise<MSeparationMaster | null>
  setExitModeSelection: (activeIds: number[], transaction: T) => Promise<void>

  listExitReasons: (page: TPage, transaction: T) => Promise<{ rows: MExitReason[]; count: number }>
  findExitReason: (id: number, transaction: T) => Promise<MExitReason | null>
  /** A reason with the same name in the organization (case ignored), leaving out the one being saved */
  findExitReasonByName: (name: string, organizationId: number | null, exceptId: number | null, transaction: T) => Promise<MExitReason | null>
  createExitReason: (data: Record<string, unknown>, transaction: T) => Promise<MExitReason>
  deactivateExitReasons: (ids: number[], actorId: number, transaction: T) => Promise<number>

  listExitBenefits: (category: string, page: TPage, transaction: T) => Promise<{ rows: HrExitBenefit[]; count: number }>
  createExitBenefit: (data: Record<string, unknown>, transaction: T) => Promise<HrExitBenefit>
  findExitBenefit: (id: number, transaction: T) => Promise<HrExitBenefit | null>
  deactivateExitBenefit: (id: number, actorId: number, transaction: T) => Promise<number>

  findActivityIdsOfExitMode: (exitModeId: number, transaction: T) => Promise<number[]>
  listActivities: (
    filter: { search?: string; activityType?: string; activityIds?: number[] },
    page: { offset: number; limit: number },
    transaction: T,
  ) => Promise<{ rows: ExitActivity[]; count: number }>
  /** An active activity with its exit modes and dependencies */
  findActivity: (id: number, transaction: T) => Promise<ExitActivity | null>
  findAllActivityLinks: (transaction: T) => Promise<{ exit_activity_id: number; depends_on_activity_id: number }[]>
  createActivity: (data: Record<string, unknown>, transaction: T) => Promise<ExitActivity>
  updateActivity: (id: number, data: Record<string, unknown>, transaction: T) => Promise<void>
  replaceActivityExitModes: (activityId: number, exitModeIds: number[], transaction: T) => Promise<void>
  replaceActivityDependencies: (activityId: number, dependencyIds: number[], transaction: T) => Promise<void>
  countActivitiesDependingOn: (activityId: number, transaction: T) => Promise<number>

  listModuleSettings: (moduleId: number, transaction: T) => Promise<HrModuleSetting[]>
  findModuleSetting: (moduleId: number, settingKey: string, transaction: T) => Promise<HrModuleSetting | null>
  createModuleSetting: (data: Record<string, unknown>, transaction: T) => Promise<HrModuleSetting>
  listNotificationSettings: (moduleId: number, transaction: T) => Promise<HrNotificationSetting[]>
  findNotificationSetting: (moduleId: number, eventKey: string, transaction: T) => Promise<HrNotificationSetting | null>
  createNotificationSetting: (data: Record<string, unknown>, transaction: T) => Promise<HrNotificationSetting>
}

