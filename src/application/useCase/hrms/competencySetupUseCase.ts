import { col, fn, Op, Transaction, where } from 'sequelize'
import { mySqlCompetencySetupDataRepository as competencySetupData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlCompetencySetupDataRepository'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { csvResult, getSettings, logBulk, TCsvError } from './competencyShared'

/* Competency > Categories, Library, Settings and Bulk Activity */

const sameText = (column: string, value: string) => where(fn('LOWER', col(column)), value.trim().toLowerCase())

/* -------------------------------- categories -------------------------------- */

export const categoryListUseCase = async () => {
  const [rows, counts] = await Promise.all([
    competencySetupData.cpCategory.findAll({ order: [['title', 'ASC']] }),
    competencySetupData.cpCompetency.findAll({ attributes: ['category_id', [fn('COUNT', col('id')), 'total']], group: ['category_id'], raw: true }),
  ])
  const total = new Map((counts as unknown as { category_id: number; total: number }[]).map((c) => [c.category_id, Number(c.total)]))
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    is_active: r.is_active,
    competency_count: total.get(r.id) ?? 0,
    created_at: r.created_at,
  }))
}

const ensureCategoryFree = async (title: string, ignoreId: number | null) => {
  const taken = await competencySetupData.cpCategory.findOne({ where: { [Op.and]: [sameText('title', title), ...(ignoreId ? [{ id: { [Op.ne]: ignoreId } }] : [])] } })
  if (taken) throw conflictError('A category with this name already exists')
}

export const categorySaveUseCase = async (id: number | null, input: { title: string; description: string }, actorId: number, transaction: Transaction) => {
  await ensureCategoryFree(input.title, id)
  if (!id) return competencySetupData.cpCategory.create({ ...input, title: input.title.trim(), created_by: actorId }, { transaction })
  const row = await competencySetupData.cpCategory.findByPk(id, { transaction })
  if (!row) throw notFoundError('Category', id)
  return row.update({ ...input, title: input.title.trim(), updated_by: actorId }, { transaction })
}

export const categoryStatusUseCase = async (input: { ids: number[]; is_active: 0 | 1 }, actorId: number, transaction: Transaction) => {
  const [changed] = await competencySetupData.cpCategory.update({ is_active: input.is_active, updated_by: actorId }, { where: { id: { [Op.in]: input.ids } }, transaction })
  if (input.ids.length > 1) await logBulk(`${input.is_active ? 'Activated' : 'Deactivated'} categories`, input.ids.length, actorId, transaction)
  return { changed }
}

export const categoryDeleteUseCase = async (id: number, transaction: Transaction) => {
  const row = await competencySetupData.cpCategory.findByPk(id, { transaction })
  if (!row) throw notFoundError('Category', id)
  if (await competencySetupData.cpCompetency.count({ where: { category_id: id }, transaction })) throw conflictError('This category has competencies. Deactivate it instead of deleting it.')
  await row.destroy({ transaction })
  return { id }
}

/* -------------------------------- competencies ------------------------------- */

export const competencyListUseCase = async () => {
  const rows = await competencySetupData.cpCompetency.findAll({ order: [['name', 'ASC']] })
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category_id: r.category_id,
    description: r.description ?? null,
    weight: r.weight === null || r.weight === undefined ? null : Number(r.weight),
    is_active: r.is_active,
    created_at: r.created_at,
  }))
}

const ensureCompetencyFree = async (name: string, ignoreId: number | null) => {
  const taken = await competencySetupData.cpCompetency.findOne({ where: { [Op.and]: [sameText('name', name), ...(ignoreId ? [{ id: { [Op.ne]: ignoreId } }] : [])] } })
  if (taken) throw conflictError('This competency already exists')
}

type TCompetencyInput = { name: string; category_id: number; description?: string | null; weight?: number | null }

export const competencySaveUseCase = async (id: number | null, input: TCompetencyInput, actorId: number, transaction: Transaction) => {
  await ensureCompetencyFree(input.name, id)
  const category = await competencySetupData.cpCategory.findByPk(input.category_id, { transaction })
  if (!category) throw notFoundError('Category', input.category_id)
  const values = { name: input.name.trim(), category_id: input.category_id, description: input.description?.trim() || null, weight: input.weight ?? null }
  if (!id) return competencySetupData.cpCompetency.create({ ...values, created_by: actorId }, { transaction })
  const row = await competencySetupData.cpCompetency.findByPk(id, { transaction })
  if (!row) throw notFoundError('Competency', id)
  return row.update({ ...values, updated_by: actorId }, { transaction })
}

export const competencyStatusUseCase = async (input: { ids: number[]; is_active: 0 | 1 }, actorId: number, transaction: Transaction) => {
  const [changed] = await competencySetupData.cpCompetency.update({ is_active: input.is_active, updated_by: actorId }, { where: { id: { [Op.in]: input.ids } }, transaction })
  if (input.ids.length > 1) await logBulk(`${input.is_active ? 'Activated' : 'Deactivated'} competencies`, input.ids.length, actorId, transaction)
  return { changed }
}

export const competencyDeleteUseCase = async (id: number, transaction: Transaction) => {
  const row = await competencySetupData.cpCompetency.findByPk(id, { transaction })
  if (!row) throw notFoundError('Competency', id)
  // a competency that was assessed or set up for a role is history: it can only be deactivated
  const [inRoles, inAssessments] = await Promise.all([
    competencySetupData.cpRoleCompetency.count({ where: { competency_id: id }, transaction }),
    competencySetupData.cpAssessmentItem.count({ where: { competency_id: id }, transaction }),
  ])
  if (inRoles || inAssessments) throw conflictError('This competency is in use. Deactivate it instead of deleting it.')
  await row.destroy({ transaction })
  return { id }
}

type TLibraryRow = { competency?: string; category?: string; description?: string }

/** Checks a library file (rows already read from the CSV); a real upload adds the valid rows */
export const competencyBulkUploadUseCase = async (rows: TLibraryRow[], dryRun: boolean, actorId: number, transaction: Transaction) => {
  const [categories, existing] = await Promise.all([competencySetupData.cpCategory.findAll({ where: { is_active: 1 }, transaction }), competencySetupData.cpCompetency.findAll({ attributes: ['name'], transaction })])
  const taken = new Set(existing.map((c) => c.name.toLowerCase()))
  const errors: TCsvError[] = []
  const valid: { name: string; category_id: number; description: string | null }[] = []
  rows.forEach((raw, index) => {
    const row = index + 2
    const name = (raw.competency ?? '').trim()
    const category = (raw.category ?? '').trim()
    const match = categories.find((c) => c.title.toLowerCase() === category.toLowerCase())
    if (!name) errors.push({ row, column: 'Competency', value: name, message: 'Competency name is required' })
    else if (name.length > 120) errors.push({ row, column: 'Competency', value: name, message: 'Use at most 120 characters' })
    else if (taken.has(name.toLowerCase())) errors.push({ row, column: 'Competency', value: name, message: 'This competency already exists' })
    else if (!match) errors.push({ row, column: 'Category', value: category, message: 'No active category with this name' })
    else valid.push({ name, category_id: match.id, description: (raw.description ?? '').trim().slice(0, 1000) || null })
    if (name) taken.add(name.toLowerCase())
  })
  if (!dryRun && valid.length) {
    await competencySetupData.cpCompetency.bulkCreate(valid.map((v) => ({ ...v, created_by: actorId })), { transaction })
    await logBulk('Uploaded competencies', valid.length, actorId, transaction)
  }
  return csvResult(rows.length, errors)
}

/* --------------------------------- settings --------------------------------- */

export const settingsGetUseCase = () => getSettings()

export const settingsSaveUseCase = async (input: { weighted: boolean; manager_share: number; decimals: number }, actorId: number, transaction: Transaction) => {
  if (input.manager_share < 0 || input.manager_share > 100) throw badRequestError('Manager share must be between 0 and 100')
  const values = { weighted: input.weighted ? 1 : 0, manager_share: input.manager_share, decimals: input.decimals }
  const row = await competencySetupData.cpSetting.findByPk(1, { transaction })
  if (row) await row.update({ ...values, updated_by: actorId }, { transaction })
  else await competencySetupData.cpSetting.create({ id: 1, ...values, created_by: actorId }, { transaction })
  return getSettings(transaction)
}

/* ------------------------------- bulk activity ------------------------------ */

export const bulkActionListUseCase = async (paging: { page: number; pageSize: number }) => {
  const { rows, count } = await competencySetupData.cpBulkAction.findAndCountAll({ order: [['id', 'DESC']], limit: paging.pageSize, offset: (paging.page - 1) * paging.pageSize })
  const [people, totals] = await Promise.all([
    peopleByIds(rows.map((r) => r.created_by)),
    competencySetupData.cpBulkAction.findOne({ attributes: [[fn('COALESCE', fn('SUM', col('records')), 0), 'records']], raw: true }),
  ])
  return {
    count,
    total_records: Number((totals as unknown as { records: number } | null)?.records ?? 0),
    rows: rows.map((r) => ({ id: r.id, action: r.action, records: r.records, done_by: people.get(r.created_by)?.employee_name ?? null, done_at: r.created_at })),
  }
}
