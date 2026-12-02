import { Transaction } from 'sequelize'
import { PutApiV1HrmsLeaveSettingsBody } from '@/domain/types/models/api.schemas'
import { mySqlLeaveSettingRepoPort } from '@/application/port/mysql/hrms/mySqlLeaveSettingRepoPort'
import { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import { badRequestError, LEAVE_MODULE_CODES } from './leaveCommon'

type TSettingKey = PutApiV1HrmsLeaveSettingsBody['settings'][number]['setting_key']

type TSettingDefinition = {
  value_type: HrModuleSetting['value_type']
  default: string | null
  description: string
  /** allowed values of a string setting */
  options?: string[]
  /** format of a string setting */
  pattern?: RegExp
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * PENDING CONFIRMATION: the fields of Leave Plan / Resumption / Accrual / Document Format settings were not described;
 * these keys and defaults are the documented assumption.
 */
export const LEAVE_SETTING_DEFINITIONS: Record<TSettingKey, TSettingDefinition> = {
  'leave.plan.enabled': { value_type: 'boolean', default: '1', description: 'Leave Plan Setting: employees can plan their leave' },
  'leave.plan.approval_workflow': {
    value_type: 'string',
    default: null,
    description: 'Leave Plan Setting: workflow for plan submissions (the policy workflow is used when empty)',
  },
  'leave.resumption.enabled': { value_type: 'boolean', default: '1', description: 'Resumption Setting: employees submit their resumption' },
  'leave.resumption.confirmation_required': {
    value_type: 'boolean',
    default: '1',
    description: 'Resumption Setting: an admin / line manager confirms the resumption',
  },
  'leave.resumption.approval_workflow': {
    value_type: 'string',
    default: null,
    description: 'Resumption Setting: approval workflow of resumption requests',
  },
  'leave.accrual.mode': {
    value_type: 'string',
    default: 'per_month',
    description: 'Accrual Setting: leave accrues per day or per month',
    options: ['per_day', 'per_month'],
  },
  'leave.accrual.per_hour_enabled': {
    value_type: 'boolean',
    default: '0',
    description: 'Accrual Setting (Leave Balance): leave balance accrues per hour',
  },
  'leave.working_hours.opening': {
    value_type: 'string',
    default: '09:00',
    description: 'Accrual Setting (Leave Balance): opening time of a working day (HH:mm)',
    pattern: TIME_PATTERN,
  },
  'leave.working_hours.closing': {
    value_type: 'string',
    default: '17:00',
    description: 'Accrual Setting (Leave Balance): closing time of a working day (HH:mm)',
    pattern: TIME_PATTERN,
  },
  'leave.accrual.year_start_month': {
    value_type: 'number',
    default: '1',
    description: 'Accrual Setting: first month of the leave year (stored only, the leave year is the calendar year)',
  },
  'leave.hours_per_day': { value_type: 'number', default: '8', description: 'Accrual Setting: working hours of a leave day (hour based applications)' },
  'leave.document_formats': {
    value_type: 'json',
    default: '[".pdf",".jpg",".jpeg",".png",".doc",".docx"]',
    description: 'Document Formats: file extensions accepted as leave proof',
  },
}

export type TLeaveSettings = {
  planEnabled: boolean
  planWorkflowId: number | null
  resumptionWorkflowId: number | null
  accrualMode: 'per_day' | 'per_month'
  resumptionEnabled: boolean
  resumptionConfirmationRequired: boolean
  hoursPerDay: number
  documentFormats: string[]
}

const moduleIdOf = async (repo: Pick<mySqlLeaveSettingRepoPort<Transaction>, 'findModuleIdByCode'>, transaction: Transaction) => {
  const moduleId = await repo.findModuleIdByCode(LEAVE_MODULE_CODES.settings, transaction)
  if (!moduleId) throw badRequestError(`Module ${LEAVE_MODULE_CODES.settings} is not configured`)
  return moduleId
}

const settingRows = async (repo: Pick<mySqlLeaveSettingRepoPort<Transaction>, 'findModuleIdByCode' | 'listSettings'>, transaction: Transaction) => {
  const moduleId = await repo.findModuleIdByCode(LEAVE_MODULE_CODES.settings, transaction)
  return moduleId ? repo.listSettings(moduleId, transaction) : []
}

/** Leave settings with defaults for keys that were never saved */
export const loadLeaveSettings = async (
  repo: Pick<mySqlLeaveSettingRepoPort<Transaction>, 'findModuleIdByCode' | 'listSettings'>,
  transaction: Transaction,
): Promise<TLeaveSettings> => {
  const rows = new Map((await settingRows(repo, transaction)).map((r) => [r.setting_key, r]))
  const value = (key: TSettingKey) => (rows.has(key) ? rows.get(key)!.setting_value : LEAVE_SETTING_DEFINITIONS[key].default)
  const bool = (key: TSettingKey) => value(key) === '1' || value(key) === 'true'
  let documentFormats: string[] = []
  try {
    documentFormats = JSON.parse(value('leave.document_formats') ?? '[]')
  } catch {
    documentFormats = JSON.parse(LEAVE_SETTING_DEFINITIONS['leave.document_formats'].default!)
  }
  return {
    planEnabled: bool('leave.plan.enabled'),
    planWorkflowId: rows.get('leave.plan.approval_workflow')?.approval_workflow_id ?? null,
    resumptionWorkflowId: rows.get('leave.resumption.approval_workflow')?.approval_workflow_id ?? null,
    accrualMode: value('leave.accrual.mode') === 'per_day' ? 'per_day' : 'per_month',
    resumptionEnabled: bool('leave.resumption.enabled'),
    resumptionConfirmationRequired: bool('leave.resumption.confirmation_required'),
    hoursPerDay: Number(value('leave.hours_per_day')) || 8,
    documentFormats: documentFormats.map((f) => f.toLowerCase()),
  }
}

export const leaveSettingListUseCase = async (
  repo: Pick<mySqlLeaveSettingRepoPort<Transaction>, 'findModuleIdByCode' | 'listSettings'>,
  transaction: Transaction,
) => {
  const rows = new Map((await settingRows(repo, transaction)).map((r) => [r.setting_key, r]))
  return (Object.keys(LEAVE_SETTING_DEFINITIONS) as TSettingKey[]).map((key) => {
    const row = rows.get(key)
    const definition = LEAVE_SETTING_DEFINITIONS[key]
    return {
      setting_key: key,
      setting_value: row ? row.setting_value : definition.default,
      value_type: definition.value_type,
      approval_workflow_id: row?.approval_workflow_id ?? null,
      description: definition.description,
      is_default: !row,
    }
  })
}

export const leaveSettingSaveUseCase = async (
  input: PutApiV1HrmsLeaveSettingsBody,
  repo: mySqlLeaveSettingRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const moduleId = await moduleIdOf(repo, transaction)
  for (const setting of input.settings) {
    const definition = LEAVE_SETTING_DEFINITIONS[setting.setting_key]
    const value = setting.setting_value ?? null
    if (definition.value_type === 'boolean' && value !== null && !['0', '1'].includes(value)) {
      throw badRequestError(`${setting.setting_key} must be 0 or 1`)
    }
    if (definition.value_type === 'number' && value !== null && !(Number(value) > 0)) {
      throw badRequestError(`${setting.setting_key} must be a positive number`)
    }
    if (definition.options && value !== null && !definition.options.includes(value)) {
      throw badRequestError(`${setting.setting_key} must be one of ${definition.options.join(', ')}`)
    }
    if (definition.pattern && value !== null && !definition.pattern.test(value)) {
      throw badRequestError(`${setting.setting_key} has an invalid format`)
    }
    if (definition.value_type === 'json' && value !== null) {
      let parsed: unknown
      try {
        parsed = JSON.parse(value)
      } catch {
        throw badRequestError(`${setting.setting_key} must be a JSON array`)
      }
      if (!Array.isArray(parsed) || !parsed.every((f) => typeof f === 'string' && f.startsWith('.'))) {
        throw badRequestError(`${setting.setting_key} must be a JSON array of file extensions, e.g. [".pdf"]`)
      }
    }
    const workflowId = setting.setting_key.endsWith('.approval_workflow') ? setting.approval_workflow_id ?? null : null
    if (workflowId && !(await repo.isWorkflowActive(workflowId, transaction))) throw badRequestError('Approval workflow is not active')
    await repo.upsertSetting(
      moduleId,
      {
        setting_key: setting.setting_key,
        setting_value: value,
        value_type: definition.value_type,
        approval_workflow_id: workflowId,
        description: definition.description,
      },
      input.updated_by,
      transaction,
    )
  }
  return { success: true }
}
