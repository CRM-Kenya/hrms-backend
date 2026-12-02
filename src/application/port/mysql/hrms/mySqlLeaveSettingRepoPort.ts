import { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import { PutApiV1HrmsLeaveSettingsBodySettingsItem } from '@/domain/types/models/api.schemas'

/** One item of PUT /hrms/leave/settings plus the stored type and description of the key */
export type TLeaveSettingUpsert = Pick<PutApiV1HrmsLeaveSettingsBodySettingsItem, 'setting_key'> &
  Pick<HrModuleSetting, 'setting_value' | 'value_type' | 'approval_workflow_id' | 'description'>

export type mySqlLeaveSettingRepoPort<T> = {
  findModuleIdByCode: (code: string, transaction: T) => Promise<number | null>
  listSettings: (moduleId: number, transaction: T) => Promise<HrModuleSetting[]>
  upsertSetting: (moduleId: number, input: TLeaveSettingUpsert, userId: number | undefined, transaction: T) => Promise<void>
  isWorkflowActive: (id: number, transaction: T) => Promise<boolean>
}
