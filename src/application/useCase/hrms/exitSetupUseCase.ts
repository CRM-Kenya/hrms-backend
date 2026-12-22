import { col, fn, Op, Transaction, where } from 'sequelize'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitActivityExitMode } from '@/infrastructure/orm/sqlize/models/ExitActivityExitMode'
import { ExitActivityDependency } from '@/infrastructure/orm/sqlize/models/ExitActivityDependency'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import { HrExitBenefit } from '@/infrastructure/orm/sqlize/models/HrExitBenefit'
import { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import { HrNotificationSetting } from '@/infrastructure/orm/sqlize/models/HrNotificationSetting'
import { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import { Template } from '@/infrastructure/orm/sqlize/models/Template'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import { MEmployeeGroup } from '@/infrastructure/orm/sqlize/models/MEmployeeGroup'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Survey } from '@/infrastructure/orm/sqlize/models/Survey'
import { loadTargets, loadTargetsOfMany, removeTargets, saveTargets, TRecipients } from './exitTargets'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { badRequestError, notFoundError } from './employeeCommon'

const ACTIVITY_OWNER = 'exit_activities'
const NOTIFICATION_OWNER = 'hr_notification_settings'
const ACTIVITY_PURPOSES = ['assignee', 'confirm_admin', 'reminder', 'reminder_assignee', 'escalation'] as const

type TPaging = { page: number; pageSize: number; search?: string }
const pageOf = ({ page, pageSize }: TPaging) => ({ offset: (page - 1) * pageSize, limit: pageSize })

export const exitModuleId = async (transaction: Transaction) => {
  const module = await Module.findOne({ where: { code: 'hrms.exit' }, attributes: ['id'], transaction })
  if (!module) throw badRequestError('The Exit Management module is not registered')
  return module.id
}

const sameName = (name: string) => where(fn('LOWER', col('name')), name.trim().toLowerCase())

/* ------------------------------- setup options ------------------------------ */

/** Every dropdown of the exit setup screens in one call */
export const exitSetupOptionsUseCase = async (transaction: Transaction) => {
  const attributes = ['id', 'name']
  const order: [string, string][] = [['name', 'ASC']]
  const [modes, adminRoles, employeeGroups, workflows, designations, surveys, templates] = await Promise.all([
    MSeparationMaster.findAll({ where: { is_active: 1 }, attributes, order: [['id', 'ASC']], transaction }),
    MHrmsRoles.findAll({ where: { is_active: 1 }, attributes, order, transaction }),
    MEmployeeGroup.findAll({ where: { is_active: 1 }, attributes, order, transaction }),
    ApprovalWorkflow.findAll({ where: { is_active: 1 }, attributes, order, transaction }),
    Designation.findAll({ attributes, order, transaction }),
    Survey.findAll({ attributes: ['id', 'title'], order: [['title', 'ASC']], transaction }),
    HrLetterTemplate.findAll({
      where: { letter_type: 'certificate_of_service', is_active: 1 },
      attributes: ['id', 'template_id'],
      include: [{ model: Template, as: 'template', attributes }],
      transaction,
    }),
  ])
  return {
    exit_modes: modes,
    admin_roles: adminRoles,
    employee_groups: employeeGroups,
    workflows,
    designations,
    surveys: surveys.map((s) => ({ id: s.id, name: s.title })),
    certificate_templates: templates.map((t) => ({ id: t.template_id, name: t.template?.name })),
  }
}

/* -------------------------------- exit modes -------------------------------- */

export const exitModeListUseCase = (transaction: Transaction) =>
  MSeparationMaster.findAll({ attributes: ['id', 'name', 'is_active'], order: [['id', 'ASC']], transaction })

export const exitModeSaveUseCase = async (id: number | null, input: { name: string; is_active?: number }, transaction: Transaction) => {
  const duplicate = await MSeparationMaster.findOne({
    where: { [Op.and]: [sameName(input.name), ...(id ? [{ id: { [Op.ne]: id } }] : [])] },
    transaction,
  })
  if (duplicate) throw badRequestError('An exit mode with this name already exists')
  const data = { name: input.name.trim(), is_active: input.is_active ?? 1 }
  if (!id) return MSeparationMaster.create(data, { transaction })
  const mode = await MSeparationMaster.findByPk(id, { transaction })
  if (!mode) throw notFoundError('Exit mode', id)
  return mode.update(data, { transaction })
}

/** The "applicable to your organisation" checklist */
export const exitModeSelectionUseCase = async (input: { active_ids: number[] }, transaction: Transaction) => {
  if (!input.active_ids.length) throw badRequestError('Select at least one exit mode')
  await MSeparationMaster.update({ is_active: 1 }, { where: { id: { [Op.in]: input.active_ids } }, transaction })
  await MSeparationMaster.update({ is_active: 0 }, { where: { id: { [Op.notIn]: input.active_ids } }, transaction })
  return { active: input.active_ids.length }
}

/* ------------------------------- exit reasons ------------------------------- */

export const exitReasonListUseCase = async (query: TPaging, transaction: Transaction) =>
  MExitReason.findAndCountAll({
    where: { is_active: 1, ...(query.search ? { name: { [Op.like]: `%${query.search}%` } } : {}) },
    attributes: ['id', 'name'],
    order: [['id', 'ASC']],
    ...pageOf(query),
    transaction,
  })

export const exitReasonSaveUseCase = async (id: number | null, input: { name: string; organization_id?: number | null }, actorId: number, transaction: Transaction) => {
  const name = input.name.trim()
  const reason = id ? await MExitReason.findByPk(id, { transaction }) : null
  if (id && !reason) throw notFoundError('Exit reason', id)
  // a name only clashes inside its organization
  const organizationId = reason ? reason.organization_id ?? null : chooseOrganization(input.organization_id)
  const existing = await MExitReason.findOne({ where: { [Op.and]: [sameName(name), { organization_id: organizationId }, ...(id ? [{ id: { [Op.ne]: id } }] : [])] }, transaction })
  if (existing?.is_active) throw badRequestError('This exit reason already exists')
  if (!id) {
    if (existing) return existing.update({ name, is_active: 1, updated_by: actorId }, { transaction })
    return MExitReason.create({ name, organization_id: organizationId, is_system: 1, is_active: 1, created_by: actorId }, { transaction })
  }
  return reason!.update({ name, updated_by: actorId }, { transaction })
}

export const exitReasonDeleteUseCase = async (ids: number[], actorId: number, transaction: Transaction) => {
  const [deleted] = await MExitReason.update({ is_active: 0, updated_by: actorId }, { where: { id: { [Op.in]: ids } }, transaction })
  return { deleted }
}

export const exitReasonBulkUseCase = async (input: { names: string[]; organization_id?: number | null }, actorId: number, transaction: Transaction) => {
  const organizationId = chooseOrganization(input.organization_id)
  let created = 0
  const skipped: string[] = []
  for (const name of [...new Set(input.names.map((n) => n.trim()).filter(Boolean))]) {
    const existing = await MExitReason.findOne({ where: { [Op.and]: [sameName(name), { organization_id: organizationId }] }, transaction })
    if (existing?.is_active) {
      skipped.push(name)
      continue
    }
    if (existing) await existing.update({ is_active: 1, updated_by: actorId }, { transaction })
    else await MExitReason.create({ name, organization_id: organizationId, is_system: 1, is_active: 1, created_by: actorId }, { transaction })
    created += 1
  }
  return { created, skipped }
}

/* ------------------------------- exit benefits ------------------------------ */

export type TBenefitInput = {
  category: HrExitBenefit['category']
  benefit_type?: string | null
  title: string
  description?: string | null
  basis: HrExitBenefit['basis']
  value: number
  combine_mode?: HrExitBenefit['combine_mode']
}

export const exitBenefitListUseCase = async (query: TPaging & { category: string }, transaction: Transaction) =>
  HrExitBenefit.findAndCountAll({
    where: { is_active: 1, category: query.category, ...(query.search ? { title: { [Op.like]: `%${query.search}%` } } : {}) },
    order: [['id', 'DESC']],
    ...pageOf(query),
    transaction,
  })

export const exitBenefitSaveUseCase = async (id: number | null, input: TBenefitInput, actorId: number, transaction: Transaction) => {
  if (input.category === 'other' && !input.benefit_type) throw badRequestError('Select a benefit type')
  if (input.basis.startsWith('percent') && input.value > 100) throw badRequestError('A percentage cannot be above 100')
  const data = {
    category: input.category,
    benefit_type: input.category === 'other' ? input.benefit_type : null,
    title: input.title.trim(),
    description: input.description?.trim() || null,
    basis: input.basis,
    value: input.value,
    combine_mode: input.combine_mode ?? 'combine',
  }
  if (!id) return HrExitBenefit.create({ ...data, is_active: 1, created_by: actorId }, { transaction })
  const benefit = await HrExitBenefit.findByPk(id, { transaction })
  if (!benefit) throw notFoundError('Exit benefit', id)
  return benefit.update({ ...data, updated_by: actorId }, { transaction })
}

export const exitBenefitDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const [deleted] = await HrExitBenefit.update({ is_active: 0, updated_by: actorId }, { where: { id, is_active: 1 }, transaction })
  if (!deleted) throw notFoundError('Exit benefit', id)
  return { id }
}

/* ------------------------------ exit activities ----------------------------- */

export type TActivityInput = {
  activity_type: ExitActivity['activity_type']
  title: string
  description?: string | null
  exit_mode_ids: number[]
  dependency_ids?: number[]
  clearance_type?: string | null
  survey_id?: number | null
  require_proof_upload?: boolean
  assignee?: TRecipients
  completion_timing: ExitActivity['completion_timing']
  completion_offset_days?: number | null
  assignee_can_confirm?: boolean
  admin_can_confirm?: boolean
  confirm_admin?: TRecipients
  employee_comment_enabled?: boolean
  employee_comment_required?: boolean
  assignee_comment_enabled?: boolean
  assignee_comment_required?: boolean
  reminder_enabled?: boolean
  reminder?: TRecipients
  remind_assignee?: boolean
  reminder_days_before?: number | null
  reminder_frequency?: ExitActivity['reminder_frequency']
  escalate?: boolean
  reminders_before_escalation?: number | null
  escalation?: TRecipients
}

const activityInclude = [
  { model: ExitActivityExitMode, as: 'exit_activity_exit_modes', include: [{ model: MSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] }] },
  { model: ExitActivityDependency, as: 'exit_activity_dependencies_by_exit_activity' },
]

export const exitActivityListUseCase = async (query: TPaging & { exit_mode_id?: number; activity_type?: string }, transaction: Transaction) => {
  const and = []
  if (query.search) and.push({ title: { [Op.like]: `%${query.search}%` } })
  if (query.activity_type) and.push({ activity_type: query.activity_type })
  if (query.exit_mode_id) {
    const links = await ExitActivityExitMode.findAll({ where: { exit_mode_id: query.exit_mode_id }, transaction })
    and.push({ id: { [Op.in]: links.map((l) => l.exit_activity_id) } })
  }
  return ExitActivity.findAndCountAll({
    where: { [Op.and]: [{ is_active: 1 }, ...and] },
    include: activityInclude,
    order: [['id', 'ASC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
}

const findActivity = async (id: number, transaction: Transaction) => {
  const activity = await ExitActivity.findOne({ where: { id, is_active: 1 }, include: activityInclude, transaction })
  if (!activity) throw notFoundError('Exit activity', id)
  return activity
}

export const exitActivityGetUseCase = async (id: number, transaction: Transaction) => {
  const activity = await findActivity(id, transaction)
  const targets = await loadTargets(ACTIVITY_OWNER, id, [...ACTIVITY_PURPOSES], transaction)
  const plain = activity.get({ plain: true }) as ExitActivity & {
    exit_activity_exit_modes: ExitActivityExitMode[]
    exit_activity_dependencies_by_exit_activity: ExitActivityDependency[]
  }
  return {
    ...plain,
    exit_mode_ids: plain.exit_activity_exit_modes.map((m) => m.exit_mode_id),
    dependency_ids: plain.exit_activity_dependencies_by_exit_activity.map((d) => d.depends_on_activity_id),
    assignee: targets.assignee,
    confirm_admin: targets.confirm_admin,
    reminder: targets.reminder,
    remind_assignee: targets.reminder_assignee.self,
    escalation: targets.escalation,
  }
}

/** A dependency chain must never lead back to the activity itself */
export const assertNoCycle = (activityId: number, dependencyIds: number[], links: { exit_activity_id: number; depends_on_activity_id: number }[]) => {
  const queue = [...dependencyIds]
  const seen = new Set<number>()
  while (queue.length) {
    const next = queue.shift()!
    if (next === activityId) throw badRequestError('These dependencies would make the activity wait for itself')
    if (seen.has(next)) continue
    seen.add(next)
    queue.push(...links.filter((l) => l.exit_activity_id === next).map((l) => l.depends_on_activity_id))
  }
}

export const exitActivitySaveUseCase = async (id: number | null, input: TActivityInput, actorId: number, transaction: Transaction) => {
  if (id) {
    await findActivity(id, transaction)
    assertNoCycle(id, input.dependency_ids ?? [], await ExitActivityDependency.findAll({ raw: true, transaction }))
  }
  if (input.completion_timing === 'days_before_last_working_day' && !input.completion_offset_days) {
    throw badRequestError('Enter the number of days before the last working day')
  }
  if (input.activity_type === 'exit_survey' && !input.survey_id) throw badRequestError('Select the exit survey')
  const flag = (value?: boolean) => (value ? 1 : 0)
  const reminderOn = Boolean(input.reminder_enabled)
  const escalate = reminderOn && Boolean(input.escalate)
  const data = {
    activity_type: input.activity_type,
    title: input.title.trim(),
    description: input.description?.trim() || null,
    clearance_type: input.activity_type === 'clearance' ? input.clearance_type ?? null : null,
    survey_id: input.activity_type === 'exit_survey' ? input.survey_id ?? null : null,
    require_proof_upload: flag(input.require_proof_upload),
    completion_timing: input.completion_timing,
    completion_offset_days: input.completion_timing === 'days_before_last_working_day' ? input.completion_offset_days ?? null : null,
    assignee_can_confirm: flag(input.assignee_can_confirm),
    admin_can_confirm: flag(input.admin_can_confirm),
    employee_comment_enabled: flag(input.employee_comment_enabled),
    employee_comment_required: flag(input.employee_comment_enabled && input.employee_comment_required),
    assignee_comment_enabled: flag(input.assignee_comment_enabled),
    assignee_comment_required: flag(input.assignee_comment_enabled && input.assignee_comment_required),
    reminder_enabled: flag(reminderOn),
    reminder_days_before: reminderOn ? input.reminder_days_before ?? null : null,
    reminder_frequency: reminderOn ? input.reminder_frequency ?? 'daily' : null,
    escalate: flag(escalate),
    reminders_before_escalation: escalate ? input.reminders_before_escalation ?? 1 : null,
  }
  let activityId = id
  if (activityId) await ExitActivity.update({ ...data, updated_by: actorId }, { where: { id: activityId }, transaction })
  else activityId = (await ExitActivity.create({ ...data, is_active: 1, created_by: actorId }, { transaction })).id
  const exit_activity_id = activityId
  await ExitActivityExitMode.destroy({ where: { exit_activity_id }, transaction })
  await ExitActivityExitMode.bulkCreate(input.exit_mode_ids.map((exit_mode_id) => ({ exit_activity_id, exit_mode_id })), { transaction })
  await ExitActivityDependency.destroy({ where: { exit_activity_id }, transaction })
  await ExitActivityDependency.bulkCreate(
    (input.dependency_ids ?? []).map((depends_on_activity_id) => ({ exit_activity_id, depends_on_activity_id })),
    { transaction },
  )
  await saveTargets(
    ACTIVITY_OWNER,
    exit_activity_id,
    {
      assignee: input.assignee,
      confirm_admin: input.admin_can_confirm ? input.confirm_admin : {},
      reminder: reminderOn ? input.reminder : {},
      reminder_assignee: { self: reminderOn && Boolean(input.remind_assignee) },
      escalation: escalate ? input.escalation : {},
    },
    actorId,
    transaction,
  )
  return { id: exit_activity_id }
}

export const exitActivityDuplicateUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const source = await exitActivityGetUseCase(id, transaction)
  return exitActivitySaveUseCase(
    null,
    {
      ...source,
      title: `${source.title} (copy)`.slice(0, 120),
      require_proof_upload: Boolean(source.require_proof_upload),
      assignee_can_confirm: Boolean(source.assignee_can_confirm),
      admin_can_confirm: Boolean(source.admin_can_confirm),
      employee_comment_enabled: Boolean(source.employee_comment_enabled),
      employee_comment_required: Boolean(source.employee_comment_required),
      assignee_comment_enabled: Boolean(source.assignee_comment_enabled),
      assignee_comment_required: Boolean(source.assignee_comment_required),
      reminder_enabled: Boolean(source.reminder_enabled),
      escalate: Boolean(source.escalate),
    },
    actorId,
    transaction,
  )
}

export const exitActivityDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const activity = await findActivity(id, transaction)
  if (await ExitActivityDependency.count({ where: { depends_on_activity_id: id }, transaction })) {
    throw badRequestError('Other activities depend on this one. Remove the dependency first')
  }
  await activity.update({ is_active: 0, updated_by: actorId }, { transaction })
  await removeTargets(ACTIVITY_OWNER, [id], transaction)
  return { id }
}

/* ---------------------------------- settings -------------------------------- */

export const EXIT_SETTING_DEFAULTS = {
  'exit.exit_on_last_day': false,
  'exit.include_request_date_in_notice': false,
  'exit.admin_mark_all_activities': true,
  'exit.auto_send_certificate': false,
  'exit.start_activities_on_approval': true,
  'exit.start_activities_on_request': false,
  'exit.employee_can_cancel_approved': true,
  'exit.reinstate_requires_approval': false,
  'exit.last_day_update_requires_approval': false,
  'exit.hide_financial_statement': false,
  'exit.single_reason_only': false,
  'exit.disallow_custom_reason': false,
  'exit.letter_text_input': true,
  'exit.letter_document_upload': true,
}
export type TExitSettingKey = keyof typeof EXIT_SETTING_DEFAULTS
const REINSTATE_KEY = 'exit.reinstate_requires_approval'

export const exitSettingsGetUseCase = async (transaction: Transaction) => {
  const module_id = await exitModuleId(transaction)
  const rows = await HrModuleSetting.findAll({ where: { module_id }, transaction })
  const settings = Object.fromEntries(
    Object.entries(EXIT_SETTING_DEFAULTS).map(([key, fallback]) => {
      const row = rows.find((r) => r.setting_key === key)
      return [key, row ? row.setting_value === '1' : fallback]
    }),
  ) as Record<TExitSettingKey, boolean>
  return { settings, reinstate_workflow_id: rows.find((r) => r.setting_key === REINSTATE_KEY)?.approval_workflow_id ?? null }
}

export const exitSettingsSaveUseCase = async (
  input: { settings: Partial<Record<TExitSettingKey, boolean>>; reinstate_workflow_id?: number | null },
  actorId: number,
  transaction: Transaction,
) => {
  if (input.settings[REINSTATE_KEY] && !input.reinstate_workflow_id) throw badRequestError('Select the approval workflow for re-instatement')
  const module_id = await exitModuleId(transaction)
  for (const [setting_key, value] of Object.entries(input.settings)) {
    const data = {
      setting_value: value ? '1' : '0',
      approval_workflow_id: setting_key === REINSTATE_KEY && value ? input.reinstate_workflow_id ?? null : null,
    }
    const row = await HrModuleSetting.findOne({ where: { module_id, setting_key }, transaction })
    if (row) await row.update({ ...data, updated_by: actorId }, { transaction })
    else await HrModuleSetting.create({ ...data, module_id, setting_key, value_type: 'boolean', created_by: actorId }, { transaction })
  }
  return exitSettingsGetUseCase(transaction)
}

export const EXIT_NOTIFICATION_EVENTS = ['exit.application', 'exit.approval', 'exit.activity_completed', 'exit.last_pay_day', 'exit.admin_exit']

export const exitNotificationGetUseCase = async (transaction: Transaction) => {
  const module_id = await exitModuleId(transaction)
  const rows = await HrNotificationSetting.findAll({ where: { module_id, policy_id: null }, transaction })
  const targets = await loadTargetsOfMany(NOTIFICATION_OWNER, rows.map((r) => r.id), ['recipient'], transaction)
  return EXIT_NOTIFICATION_EVENTS.map((event_key) => {
    const row = rows.find((r) => r.event_key === event_key)
    return { event_key, recipients: (row && targets.get(row.id)?.recipient) || {} }
  })
}

export const exitNotificationSaveUseCase = async (
  input: { events: { event_key: string; recipients: TRecipients }[] },
  actorId: number,
  transaction: Transaction,
) => {
  const module_id = await exitModuleId(transaction)
  for (const { event_key, recipients } of input.events) {
    let row = await HrNotificationSetting.findOne({ where: { module_id, event_key, policy_id: null }, transaction })
    if (!row) {
      row = await HrNotificationSetting.create(
        { module_id, event_key, is_enabled: 1, notify_via_email: 1, notify_in_app: 1, is_active: 1, created_by: actorId },
        { transaction },
      )
    }
    await saveTargets(NOTIFICATION_OWNER, row.id, { recipient: recipients }, actorId, transaction)
  }
  return exitNotificationGetUseCase(transaction)
}
