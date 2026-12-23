import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { col, fn, Op, Transaction, where } from 'sequelize'
import { mySqlDisciplinarySetupDataRepository as disciplinarySetupData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlDisciplinarySetupDataRepository'
import type { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError, notFoundError } from './employeeCommon'

/*
 * Disciplinary Management settings. The database is in another region, so reads run without a transaction
 * and in parallel; only writes use one.
 */

const sameName = (name: string) => where(fn('LOWER', col('name')), name.trim().toLowerCase())

export const DEFAULT_TERMS = [
  'Disciplinary Admin',
  'Disciplinary Committee',
  'Sanction',
  'Sanctions',
  'Query',
  'Queries',
  'Grievance',
  'Grievances',
  'Case',
  'Cases',
  'Appeal',
  'Appeals',
  'Whistle',
  'Whistleblowing',
]

const reminder = (days: number) => ({ first_enabled: true, first_days: days, repeat_enabled: true, repeat_days: 1 })

export const DEFAULT_SETTINGS = {
  id_format: { prefix: '', suffix: '', mode: 'auto' as 'auto' | 'custom', start: 1 },
  policy_submission: {
    to_supervisor: false,
    to_hod: false,
    hr_role_id: null as number | null,
    notify_hr: 'no' as 'no' | 'optional' | 'yes',
    grievance_feedback: false,
    case_notification: false,
  },
  policy_reminders: {
    grievance: reminder(1),
    case: reminder(1),
    whistle: reminder(2),
    query: reminder(2),
    meeting: reminder(1),
    send_time: '08:00',
  },
  policy_permissions: { show_reporter: false, show_comments: true, show_attachments: true },
  policy_suspension: { notify_on_start: true, notify_on_end: true, notify_supervisor: true, notify_admins: true },
  policy_appeal: { allow_appeals: true, window_days: 14 },
}
export type TSettingKey = keyof typeof DEFAULT_SETTINGS

export const getSetting = async <K extends TSettingKey>(key: K, transaction?: Transaction): Promise<(typeof DEFAULT_SETTINGS)[K]> => {
  const row = await disciplinarySetupData.dcSetting.findOne({ where: { setting_key: key }, transaction })
  return { ...DEFAULT_SETTINGS[key], ...(row?.setting_value ?? {}) }
}

export const settingsGetUseCase = async () => {
  const rows = await disciplinarySetupData.dcSetting.findAll()
  return Object.fromEntries(
    (Object.keys(DEFAULT_SETTINGS) as TSettingKey[]).map((key) => [
      key,
      { ...DEFAULT_SETTINGS[key], ...(rows.find((r) => r.setting_key === key)?.setting_value ?? {}) },
    ]),
  )
}

export const settingSaveUseCase = async (key: TSettingKey, value: object, actorId: number, transaction: Transaction) => {
  if (!(key in DEFAULT_SETTINGS)) throw badRequestError('Unknown setting')
  const row = await disciplinarySetupData.dcSetting.findOne({ where: { setting_key: key }, transaction })
  if (row) await row.update({ setting_value: value, updated_by: actorId }, { transaction })
  else await disciplinarySetupData.dcSetting.create({ setting_key: key, setting_value: value, created_by: actorId }, { transaction })
  return { key }
}

/* ---------------------------------- options --------------------------------- */

export const optionsUseCase = async () => {
  const active = { where: { is_active: 1 } }
  const [offences, categories, sanctionTypes, roles, templates, terms] = await Promise.all([
    disciplinarySetupData.dcOffence.findAll({ ...active, attributes: ['id', 'name', 'category_ids'], order: [['name', 'ASC']] }),
    disciplinarySetupData.dcOffenceCategory.findAll({ ...active, attributes: ['id', 'name'], order: [['name', 'ASC']] }),
    disciplinarySetupData.dcSanctionType.findAll({ ...active, attributes: ['id', 'name'], order: [['id', 'ASC']] }),
    disciplinarySetupData.mHrmsRoles.findAll({ ...active, attributes: ['id', 'name'], order: [['name', 'ASC']] }),
    disciplinarySetupData.dcLetterTemplate.findAll({ ...active, order: [['name', 'ASC']] }),
    disciplinarySetupData.dcSetting.findOne({ where: { setting_key: 'terms' } }),
  ])
  return {
    offences,
    categories,
    sanction_types: sanctionTypes,
    hr_roles: roles,
    query_templates: templates.filter((t) => t.letter_type === 'query'),
    terms: Object.fromEntries(DEFAULT_TERMS.map((t) => [t, terms?.setting_value?.[t]?.term || t])),
  }
}

/* ------------------------------- terminology -------------------------------- */

export const termListUseCase = async () => {
  const row = await disciplinarySetupData.dcSetting.findOne({ where: { setting_key: 'terms' } })
  return DEFAULT_TERMS.map((default_term) => ({
    default_term,
    current_term: row?.setting_value?.[default_term]?.term || default_term,
    updated_at: row?.setting_value?.[default_term]?.updated_at ?? null,
  }))
}

export const termSaveUseCase = async (input: { default_term: string; current_term: string }, actorId: number, transaction: Transaction) => {
  if (!DEFAULT_TERMS.includes(input.default_term)) throw badRequestError('Unknown term')
  const row = await disciplinarySetupData.dcSetting.findOne({ where: { setting_key: 'terms' }, transaction })
  const value = {
    ...(row?.setting_value ?? {}),
    [input.default_term]: { term: input.current_term.trim(), updated_at: new Date().toISOString() },
  }
  if (row) await row.update({ setting_value: value, updated_by: actorId }, { transaction })
  else await disciplinarySetupData.dcSetting.create({ setting_key: 'terms', setting_value: value, created_by: actorId }, { transaction })
  return input
}

/* ----------------------------- disciplinary admins --------------------------- */

export const adminListUseCase = async () => {
  const rows = await disciplinarySetupData.dcAdmin.findAll({ where: { is_active: 1 }, order: [['id', 'ASC']] })
  const people = await peopleByIds(rows.map((r) => r.employee_id))
  return rows.map((r) => ({ id: r.id, role: r.role, employee: people.get(r.employee_id) ?? null }))
}

export const adminAddUseCase = async (input: { employee_ids: number[] }, actorId: number, transaction: Transaction) => {
  const existing = await disciplinarySetupData.dcAdmin.findAll({ where: { employee_id: { [Op.in]: input.employee_ids } }, transaction })
  await Promise.all(existing.map((row) => row.update({ is_active: 1, updated_by: actorId }, { transaction })))
  const fresh = input.employee_ids.filter((id) => !existing.some((row) => row.employee_id === id))
  await disciplinarySetupData.dcAdmin.bulkCreate(
    fresh.map((employee_id) => ({ employee_id, role: 'Disciplinary', is_active: 1, created_by: actorId })),
    { transaction },
  )
  return { added: input.employee_ids.length }
}

export const adminRemoveUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const [removed] = await disciplinarySetupData.dcAdmin.update({ is_active: 0, updated_by: actorId }, { where: { id }, transaction })
  if (!removed) throw notFoundError('Disciplinary admin', id)
  return { id }
}

/* -------------------------- offences and categories ------------------------- */

export const offenceListUseCase = async () => {
  const [offences, categories] = await Promise.all([
    disciplinarySetupData.dcOffence.findAll({ where: { is_active: 1 }, order: [['id', 'ASC']] }),
    disciplinarySetupData.dcOffenceCategory.findAll({ where: { is_active: 1 }, attributes: ['id', 'name'] }),
  ])
  return offences.map((o) => ({
    id: o.id,
    name: o.name,
    category_ids: (o.category_ids ?? []) as number[],
    categories: categories.filter((c) => (o.category_ids ?? []).includes(c.id)).map((c) => c.name),
    updated_at: o.updated_at,
  }))
}

export const offenceSaveUseCase = async (
  id: number | null,
  input: { name: string; category_ids: number[]; organization_id?: number | null },
  actorId: number,
  transaction: Transaction,
) => {
  const duplicate = await disciplinarySetupData.dcOffence.findOne({
    where: { [Op.and]: [sameName(input.name), { is_active: 1 }, ...(id ? [{ id: { [Op.ne]: id } }] : [])] },
    transaction,
  })
  if (duplicate) throw badRequestError('This offence already exists')
  const data = { name: input.name.trim(), category_ids: input.category_ids }
  const offence = id ? await disciplinarySetupData.dcOffence.findByPk(id, { transaction }) : null
  if (id && !offence) throw notFoundError('Offence', id)
  const organizationId = offence ? offence.organization_id ?? null : chooseOrganization(input.organization_id)
  // an offence only uses the categories of its own organization (or shared ones)
  const categories = await disciplinarySetupData.dcOffenceCategory.findAll({ where: { id: input.category_ids }, attributes: ['id', 'organization_id'], transaction })
  if (categories.length !== new Set(input.category_ids).size || categories.some((c) => c.organization_id && organizationId && Number(c.organization_id) !== Number(organizationId))) {
    throw badRequestError('Choose categories of the same organization as the offence')
  }
  if (!offence) return disciplinarySetupData.dcOffence.create({ ...data, organization_id: organizationId, is_active: 1, created_by: actorId }, { transaction })
  return offence.update({ ...data, updated_by: actorId }, { transaction })
}

export const offenceDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const [deleted] = await disciplinarySetupData.dcOffence.update({ is_active: 0, updated_by: actorId }, { where: { id }, transaction })
  if (!deleted) throw notFoundError('Offence', id)
  return { id }
}

export const categorySaveUseCase = async (id: number | null, input: { name: string; organization_id?: number | null }, actorId: number, transaction: Transaction) => {
  const duplicate = await disciplinarySetupData.dcOffenceCategory.findOne({
    where: { [Op.and]: [sameName(input.name), { is_active: 1 }, ...(id ? [{ id: { [Op.ne]: id } }] : [])] },
    transaction,
  })
  if (duplicate) throw badRequestError('This category already exists')
  if (!id) return disciplinarySetupData.dcOffenceCategory.create({ name: input.name.trim(), organization_id: chooseOrganization(input.organization_id), is_active: 1, created_by: actorId }, { transaction })
  const category = await disciplinarySetupData.dcOffenceCategory.findByPk(id, { transaction })
  if (!category) throw notFoundError('Category', id)
  return category.update({ name: input.name.trim(), updated_by: actorId }, { transaction })
}

export const categoryDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const offences = await disciplinarySetupData.dcOffence.findAll({ where: { is_active: 1 }, attributes: ['category_ids'], transaction })
  if (offences.some((o) => (o.category_ids ?? []).includes(id))) {
    throw badRequestError('Offences still use this category')
  }
  await disciplinarySetupData.dcOffenceCategory.update({ is_active: 0, updated_by: actorId }, { where: { id }, transaction })
  return { id }
}

/* ------------------------------- sanction types ------------------------------ */

export const sanctionTypeListUseCase = () => disciplinarySetupData.dcSanctionType.findAll({ where: { is_active: 1 }, order: [['id', 'ASC']] })

export const sanctionTypeSaveUseCase = async (
  id: number | null,
  input: { name: string; description?: string | null; affected_modules: string[]; organization_id?: number | null },
  actorId: number,
  transaction: Transaction,
) => {
  const duplicate = await disciplinarySetupData.dcSanctionType.findOne({
    where: { [Op.and]: [sameName(input.name), { is_active: 1 }, ...(id ? [{ id: { [Op.ne]: id } }] : [])] },
    transaction,
  })
  if (duplicate) throw badRequestError('This sanction type already exists')
  const data = { name: input.name.trim(), description: input.description?.trim() || null, affected_modules: input.affected_modules }
  if (!id) return disciplinarySetupData.dcSanctionType.create({ ...data, organization_id: chooseOrganization(input.organization_id), is_active: 1, created_by: actorId }, { transaction })
  const type = await disciplinarySetupData.dcSanctionType.findByPk(id, { transaction })
  if (!type) throw notFoundError('Sanction type', id)
  return type.update({ ...data, updated_by: actorId }, { transaction })
}

export const sanctionTypeDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  if (await disciplinarySetupData.dcSanction.count({ where: { sanction_type_id: id }, transaction })) {
    throw badRequestError('This sanction type is already on an employee record')
  }
  await disciplinarySetupData.dcSanctionType.update({ is_active: 0, updated_by: actorId }, { where: { id }, transaction })
  return { id }
}

/* ------------------------------ letter templates ----------------------------- */

export const templateListUseCase = (search?: string) =>
  disciplinarySetupData.dcLetterTemplate.findAll({
    where: { is_active: 1, ...(search ? { name: { [Op.like]: `%${search}%` } } : {}) },
    order: [['id', 'DESC']],
  })

export const templateGetUseCase = async (id: number) => {
  const template = await disciplinarySetupData.dcLetterTemplate.findOne({ where: { id, is_active: 1 } })
  if (!template) throw notFoundError('Letter template', id)
  return template
}

export const templateSaveUseCase = async (
  id: number | null,
  input: { letter_type?: 'query' | 'sanction'; name: string; content?: string; respond_hours?: number | null; organization_id?: number | null },
  actorId: number,
  transaction: Transaction,
) => {
  if (!id) {
    if (!input.letter_type) throw badRequestError('Choose the letter type')
    // the code counts every template of every organization, not only the ones this admin can see
    const count = Number(await disciplinarySetupData.dcLetterTemplate.count({ transaction, orgScopeOff: true } as never))
    return disciplinarySetupData.dcLetterTemplate.create(
      {
        organization_id: chooseOrganization(input.organization_id),
        letter_type: input.letter_type,
        code: `${input.letter_type === 'query' ? 'DQT' : 'DST'}${String(count + 1).padStart(5, '0')}`,
        name: input.name.trim(),
        content: input.content ?? '',
        respond_hours: input.letter_type === 'query' ? input.respond_hours ?? 48 : null,
        is_active: 1,
        created_by: actorId,
      },
      { transaction },
    )
  }
  const template = await disciplinarySetupData.dcLetterTemplate.findByPk(id, { transaction })
  if (!template) throw notFoundError('Letter template', id)
  return template.update(
    {
      name: input.name.trim(),
      content: input.content ?? template.content,
      respond_hours: template.letter_type === 'query' ? input.respond_hours ?? template.respond_hours : null,
      updated_by: actorId,
    },
    { transaction },
  )
}

export const templateDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const [deleted] = await disciplinarySetupData.dcLetterTemplate.update({ is_active: 0, updated_by: actorId }, { where: { id }, transaction })
  if (!deleted) throw notFoundError('Letter template', id)
  return { id }
}

/** DIS0004SHR: prefix + running number + suffix, as set on the ID Format tab */
export const nextCaseNumber = async (transaction: Transaction) => {
  const format = await getSetting('id_format', transaction)
  const last = await disciplinarySetupData.dcCase.max<number, DcCase>('id', { transaction })
  let number = Number(last || 0) + 1
  if (format.mode === 'custom') number += Math.max(format.start, 1) - 1
  return `${format.prefix}${String(number).padStart(4, '0')}${format.suffix}`
}
