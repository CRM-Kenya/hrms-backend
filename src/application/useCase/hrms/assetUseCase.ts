import { Op, Transaction, WhereOptions, fn, col, literal } from 'sequelize'
import dayjs from 'dayjs'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import { peopleByIds } from '@/application/useCase/hrms/disciplinaryShared'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { mySqlAssetDataRepository as assetData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlAssetDataRepository'
import { TAssetCondition, TAssetStatus } from '@/infrastructure/orm/sqlize/models/HrAsset'
import type { HrAsset } from '@/infrastructure/orm/sqlize/models/HrAsset'
import type { HrAssetAssignment } from '@/infrastructure/orm/sqlize/models/HrAssetAssignment'

const DAY = 'YYYY-MM-DD'
const STATUSES: TAssetStatus[] = ['available', 'issued', 'under_repair', 'retired']

/* ------------------------------- categories -------------------------------- */

export const assetCategoryListUseCase = async (transaction: Transaction) => {
  const [rows, counts] = await Promise.all([
    assetData.hrAssetCategory.findAll({ order: [['name', 'ASC']], transaction }),
    assetData.hrAsset.findAll({ attributes: ['category_id', [fn('COUNT', col('id')), 'total']], group: ['category_id'], raw: true, transaction }) as unknown as Promise<{ category_id: number; total: number }[]>,
  ])
  const total = new Map(counts.map((c) => [c.category_id, Number(c.total)]))
  return rows.map((c) => ({ id: c.id, name: c.name, is_active: Boolean(c.is_active), organization_id: c.organization_id ?? null, assets: total.get(c.id) ?? 0 }))
}

export const assetCategorySaveUseCase = async (id: number | null, input: { name: string; is_active?: boolean; organization_id?: number | null }, actorId: number, transaction: Transaction) => {
  const name = input.name.trim()
  const row = id ? await assetData.hrAssetCategory.findByPk(id, { transaction }) : null
  if (id && !row) throw notFoundError('Category', id)
  // a category belongs to one organization, chosen when it is made; the name is unique inside it
  const organizationId = row ? row.organization_id : chooseOrganization(input.organization_id)
  const same = await assetData.hrAssetCategory.findOne({ where: { name, organization_id: organizationId }, transaction })
  if (same && same.id !== id) throw conflictError('A category with this name already exists')
  if (row) {
    await row.update({ name, is_active: input.is_active === false ? 0 : 1, updated_by: actorId }, { transaction })
    return { id }
  }
  const created = await assetData.hrAssetCategory.create({ name, organization_id: organizationId, is_active: input.is_active === false ? 0 : 1, created_by: actorId } as never, { transaction })
  return { id: created.id }
}

export const assetCategoryDeleteUseCase = async (id: number, transaction: Transaction) => {
  const row = await assetData.hrAssetCategory.findByPk(id, { transaction })
  if (!row) throw notFoundError('Category', id)
  if (await assetData.hrAsset.count({ where: { category_id: id }, transaction })) throw conflictError('Assets use this category. Move them first or switch the category off')
  await row.destroy({ transaction })
  return { success: true }
}

/* --------------------------------- assets ---------------------------------- */

const assetView = (a: HrAsset, holder?: { employee_id: number; name: string; issued_on: string; expected_return_on: string | null; overdue: boolean } | null) => ({
  id: a.id,
  asset_tag: a.asset_tag,
  name: a.name,
  category_id: a.category_id,
  category: a.category?.name ?? null,
  organization_id: a.organization_id ?? null,
  serial_number: a.serial_number,
  purchase_date: a.purchase_date,
  purchase_cost: a.purchase_cost === null ? null : Number(a.purchase_cost),
  condition: a.condition,
  status: a.status,
  notes: a.notes,
  holder: holder ?? null,
})

const holdersOf = async (assetIds: number[], transaction: Transaction) => {
  if (!assetIds.length) return new Map<number, NonNullable<Parameters<typeof assetView>[1]>>()
  const rows = await assetData.hrAssetAssignment.findAll({ where: { asset_id: { [Op.in]: assetIds }, status: 'issued' }, transaction })
  const people = await peopleByIds(rows.map((r) => r.employee_id), transaction)
  const today = dayjs().format(DAY)
  return new Map(
    rows.map((r) => [
      r.asset_id,
      { employee_id: r.employee_id, name: people.get(r.employee_id)?.employee_name ?? '', issued_on: r.issued_on, expected_return_on: r.expected_return_on, overdue: Boolean(r.expected_return_on && r.expected_return_on < today) },
    ]),
  )
}

export const assetListUseCase = async (
  query: { q?: string; status?: string; category_id?: number; employee_id?: number; page: number; pageSize: number },
  transaction: Transaction,
) => {
  if (query.status && !STATUSES.includes(query.status as TAssetStatus)) throw badRequestError('Unknown status')
  const and: WhereOptions[] = []
  if (query.status) and.push({ status: query.status })
  if (query.category_id) and.push({ category_id: query.category_id })
  const text = query.q?.trim()
  if (text) and.push({ [Op.or]: [{ name: { [Op.like]: `%${text}%` } }, { asset_tag: { [Op.like]: `%${text}%` } }, { serial_number: { [Op.like]: `%${text}%` } }] })
  if (query.employee_id) {
    const held = await assetData.hrAssetAssignment.findAll({ where: { employee_id: query.employee_id, status: 'issued' }, attributes: ['asset_id'], transaction })
    and.push({ id: { [Op.in]: held.map((h) => h.asset_id) } })
  }
  const result = await assetData.hrAsset.findAndCountAll({
    where: { [Op.and]: and },
    include: [{ model: assetData.hrAssetCategory, as: 'category', attributes: ['id', 'name'] }],
    order: [['asset_tag', 'ASC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    transaction,
  })
  const holders = await holdersOf(result.rows.map((r) => r.id), transaction)
  return { count: result.count, rows: result.rows.map((a) => assetView(a, holders.get(a.id))) }
}

type TAssetInput = {
  asset_tag: string
  name: string
  category_id: number
  organization_id?: number | null
  serial_number?: string | null
  purchase_date?: string | null
  purchase_cost?: number | null
  condition?: TAssetCondition
  status?: TAssetStatus
  notes?: string | null
}

export const assetSaveUseCase = async (id: number | null, input: TAssetInput, actorId: number, transaction: Transaction) => {
  const tag = input.asset_tag.trim()
  const row = id ? await assetData.hrAsset.findByPk(id, { transaction }) : null
  if (id && !row) throw notFoundError('Asset', id)
  const category = await assetData.hrAssetCategory.findByPk(input.category_id, { transaction })
  if (!category) throw badRequestError('The category was not found')
  // an asset belongs to one organization (its category's, or the one chosen); the tag is unique inside it
  const organizationId = row ? row.organization_id : chooseOrganization(input.organization_id ?? category.organization_id)
  if (category.organization_id && category.organization_id !== organizationId) throw badRequestError('The category belongs to another organization')
  const same = await assetData.hrAsset.findOne({ where: { asset_tag: tag, organization_id: organizationId }, transaction })
  if (same && same.id !== id) throw conflictError('An asset with this tag already exists')
  if (input.status === 'issued') throw badRequestError('Use "Issue" to give an asset to an employee')
  const values = {
    asset_tag: tag,
    name: input.name.trim(),
    category_id: input.category_id,
    serial_number: input.serial_number?.trim() || null,
    purchase_date: input.purchase_date || null,
    purchase_cost: input.purchase_cost ?? null,
    condition: input.condition ?? 'good',
    notes: input.notes?.trim() || null,
  }
  if (row) {
    if (row.status === 'issued' && input.status) throw conflictError('This asset is with an employee. Return it first')
    await row.update({ ...values, ...(input.status && row.status !== 'issued' ? { status: input.status } : {}), updated_by: actorId }, { transaction })
    return { id }
  }
  const created = await assetData.hrAsset.create({ ...values, organization_id: organizationId, status: input.status ?? 'available', created_by: actorId } as never, { transaction })
  return { id: created.id }
}

export const assetDeleteUseCase = async (id: number, transaction: Transaction) => {
  const row = await assetData.hrAsset.findByPk(id, { transaction })
  if (!row) throw notFoundError('Asset', id)
  if (await assetData.hrAssetAssignment.count({ where: { asset_id: id }, transaction })) throw conflictError('This asset has a history. Mark it as retired instead of deleting it')
  await row.destroy({ transaction })
  return { success: true }
}

/* ----------------------------- issue and return ---------------------------- */

export const assetIssueUseCase = async (
  id: number,
  input: { employee_id: number; issued_on?: string; expected_return_on?: string | null; condition?: TAssetCondition; notes?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const asset = await assetData.hrAsset.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
  if (!asset) throw notFoundError('Asset', id)
  if (asset.status !== 'available') throw conflictError(asset.status === 'issued' ? 'This asset is already with an employee' : 'Only an available asset can be issued')
  const person = await assetData.employee.findOne({ where: { id: input.employee_id }, attributes: ['id', 'emp_doc_sponsor_id'], transaction })
  if (!person) throw badRequestError('The employee was not found')
  if (asset.organization_id && Number(person.emp_doc_sponsor_id) !== asset.organization_id) throw badRequestError('This asset belongs to another organization than the employee')
  const issuedOn = input.issued_on ?? dayjs().format(DAY)
  if (input.expected_return_on && dayjs(input.expected_return_on).isBefore(dayjs(issuedOn), 'day')) throw badRequestError('The return date is before the issue date')
  await assetData.hrAssetAssignment.create(
    {
      asset_id: id,
      employee_id: input.employee_id,
      issued_on: issuedOn,
      expected_return_on: input.expected_return_on || null,
      issue_condition: input.condition ?? asset.condition,
      issue_notes: input.notes?.trim() || null,
      status: 'issued',
      created_by: actorId,
    } as never,
    { transaction },
  )
  await asset.update({ status: 'issued', updated_by: actorId }, { transaction })
  return { success: true }
}

export const assetReturnUseCase = async (
  id: number,
  input: { returned_on?: string; condition: TAssetCondition; next_status?: 'available' | 'under_repair' | 'retired'; notes?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const asset = await assetData.hrAsset.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE })
  if (!asset) throw notFoundError('Asset', id)
  const assignment = await assetData.hrAssetAssignment.findOne({ where: { asset_id: id, status: 'issued' }, transaction })
  if (!assignment) throw conflictError('This asset is not issued to anybody')
  const returnedOn = input.returned_on ?? dayjs().format(DAY)
  if (dayjs(returnedOn).isBefore(dayjs(assignment.issued_on), 'day')) throw badRequestError('The return date is before the issue date')
  await assignment.update(
    { status: 'returned', returned_on: returnedOn, return_condition: input.condition, return_notes: input.notes?.trim() || null, returned_to: actorId, updated_by: actorId },
    { transaction },
  )
  const next = input.next_status ?? (input.condition === 'poor' ? 'under_repair' : 'available')
  await asset.update({ status: next, condition: input.condition, updated_by: actorId }, { transaction })
  return { success: true, status: next }
}

const assignmentView = (r: HrAssetAssignment, people: Awaited<ReturnType<typeof peopleByIds>>, asset?: HrAsset | null) => ({
  id: r.id,
  asset_id: r.asset_id,
  asset_tag: asset?.asset_tag ?? null,
  asset_name: asset?.name ?? null,
  employee_id: r.employee_id,
  employee_name: people.get(r.employee_id)?.employee_name ?? '',
  issued_on: r.issued_on,
  expected_return_on: r.expected_return_on,
  issue_condition: r.issue_condition,
  issue_notes: r.issue_notes,
  returned_on: r.returned_on,
  return_condition: r.return_condition,
  return_notes: r.return_notes,
  received_by: r.returned_to ? (people.get(r.returned_to)?.employee_name ?? '') : null,
  status: r.status,
  overdue: r.status === 'issued' && Boolean(r.expected_return_on && r.expected_return_on < dayjs().format(DAY)),
})

export const assetHistoryUseCase = async (id: number, transaction: Transaction) => {
  const asset = await assetData.hrAsset.findByPk(id, { include: [{ model: assetData.hrAssetCategory, as: 'category' }], transaction })
  if (!asset) throw notFoundError('Asset', id)
  const rows = await assetData.hrAssetAssignment.findAll({ where: { asset_id: id }, order: [['id', 'DESC']], transaction })
  const people = await peopleByIds(rows.flatMap((r) => [r.employee_id, r.returned_to]), transaction)
  const holders = await holdersOf([id], transaction)
  return { asset: assetView(asset, holders.get(id)), history: rows.map((r) => assignmentView(r, people, asset)) }
}

/** What an employee holds now and has held before */
export const employeeAssetsUseCase = async (employeeId: number, transaction: Transaction) => {
  const rows = await assetData.hrAssetAssignment.findAll({ where: { employee_id: employeeId }, include: [{ model: assetData.hrAsset, as: 'asset' }], order: [['id', 'DESC']], transaction })
  const people = await peopleByIds([employeeId, ...rows.map((r) => r.returned_to)], transaction)
  const view = rows.map((r) => assignmentView(r, people, r.asset))
  return { holding: view.filter((r) => r.status === 'issued'), returned: view.filter((r) => r.status === 'returned') }
}

/* -------------------------------- dashboard -------------------------------- */

export const assetSummaryUseCase = async (transaction: Transaction) => {
  const today = dayjs().format(DAY)
  const [byStatus, value, overdue, byCategory, recent, dueSoon] = await Promise.all([
    assetData.hrAsset.findAll({ attributes: ['status', [fn('COUNT', col('id')), 'total']], group: ['status'], raw: true, transaction }) as unknown as Promise<{ status: TAssetStatus; total: number }[]>,
    assetData.hrAsset.findOne({ attributes: [[fn('COALESCE', fn('SUM', col('purchase_cost')), 0), 'value']], where: { status: { [Op.ne]: 'retired' } }, raw: true, transaction }) as unknown as Promise<{ value: number }>,
    assetData.hrAssetAssignment.count({ where: { status: 'issued', expected_return_on: { [Op.lt]: today } }, transaction }),
    assetData.hrAsset.findAll({
      attributes: ['category_id', [fn('COUNT', col('HrAsset.id')), 'total'], [fn('SUM', literal("HrAsset.status = 'issued'")), 'issued']],
      include: [{ model: assetData.hrAssetCategory, as: 'category', attributes: ['name'] }],
      where: { status: { [Op.ne]: 'retired' } },
      group: ['category_id', 'category.id'],
      raw: true,
      transaction,
    }) as unknown as Promise<{ category_id: number; total: number; issued: number; 'category.name': string }[]>,
    assetData.hrAssetAssignment.findAll({ include: [{ model: assetData.hrAsset, as: 'asset' }], order: [['updated_at', 'DESC'], ['id', 'DESC']], limit: 8, transaction }),
    assetData.hrAssetAssignment.count({ where: { status: 'issued', expected_return_on: { [Op.between]: [today, dayjs().add(14, 'day').format(DAY)] } }, transaction }),
  ])
  const count = (s: TAssetStatus) => Number(byStatus.find((r) => r.status === s)?.total ?? 0)
  const people = await peopleByIds(recent.map((r) => r.employee_id), transaction)
  return {
    total: STATUSES.reduce((sum, s) => sum + count(s), 0),
    available: count('available'),
    issued: count('issued'),
    under_repair: count('under_repair'),
    retired: count('retired'),
    overdue_returns: overdue,
    due_in_14_days: dueSoon,
    value: Number(value?.value ?? 0),
    by_category: byCategory.map((c) => ({ category_id: c.category_id, name: c['category.name'], total: Number(c.total), issued: Number(c.issued) })),
    recent: recent.map((r) => ({ ...assignmentView(r, people, r.asset), event: r.status === 'returned' ? 'returned' : 'issued' })),
  }
}
