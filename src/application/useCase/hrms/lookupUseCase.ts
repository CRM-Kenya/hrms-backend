import { Op, Transaction } from 'sequelize'
import { MHrLookup } from '@/infrastructure/orm/sqlize/models/MHrLookup'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'

/** The lists HR maintains (HRMS.xlsx Admin Module): value stored in business tables = code */
export const LOOKUP_TYPES = [
  { value: 'title', label: 'Title' },
  { value: 'identity_type', label: 'Identity type' },
  { value: 'degree', label: 'Degree' },
  { value: 'grade', label: 'Grade' },
  { value: 'group_type', label: 'Group type' },
  { value: 'clearance_type', label: 'Clearance type' },
  { value: 'contract_type', label: 'Contract type' },
  { value: 'employment_status', label: 'Employment status' },
  { value: 'redeployment_scope', label: 'Redeployment scope' },
  { value: 'region', label: 'Region' },
]

const out = (r: MHrLookup) => ({ id: r.id, lookup_type: r.lookup_type, code: r.code, name: r.name, sort_order: r.sort_order, is_system: r.is_system, is_active: r.is_active })

export const lookupTypesUseCase = async (transaction: Transaction) => {
  const counts = (await MHrLookup.findAll({ attributes: ['lookup_type'], raw: true, transaction })).reduce<Record<string, number>>((acc, r) => {
    acc[r.lookup_type] = (acc[r.lookup_type] ?? 0) + 1
    return acc
  }, {})
  const known = new Set(LOOKUP_TYPES.map((t) => t.value))
  const extra = Object.keys(counts).filter((t) => !known.has(t)).map((value) => ({ value, label: value.replace(/_/g, ' ') }))
  return [...LOOKUP_TYPES, ...extra].map((t) => ({ ...t, count: counts[t.value] ?? 0 }))
}

export const lookupListUseCase = async (type: string, includeInactive: boolean, transaction: Transaction) => {
  const rows = await MHrLookup.findAll({
    where: { lookup_type: type, ...(includeInactive ? {} : { is_active: 1 }) },
    order: [['sort_order', 'ASC'], ['name', 'ASC']],
    transaction,
  })
  return rows.map(out)
}

const clean = (body: { lookup_type?: string; code?: string; name?: string; sort_order?: number; is_active?: number }) => ({
  lookup_type: String(body.lookup_type ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
  code: String(body.code ?? '').trim(),
  name: String(body.name ?? '').trim(),
  sort_order: Number(body.sort_order ?? 0) || 0,
  is_active: body.is_active === 0 ? 0 : 1,
})

const assertUnique = async (type: string, code: string, ignoreId: number | null, transaction: Transaction) => {
  const clash = await MHrLookup.findOne({ where: { lookup_type: type, code, ...(ignoreId ? { id: { [Op.ne]: ignoreId } } : {}) }, attributes: ['id'], transaction })
  if (clash) throw conflictError('This code is already used in the list')
}

export const lookupCreateUseCase = async (body: Parameters<typeof clean>[0], actorId: number, transaction: Transaction) => {
  const data = clean(body)
  if (!data.lookup_type || !data.code || !data.name) throw badRequestError('List, code and name are required')
  await assertUnique(data.lookup_type, data.code, null, transaction)
  const row = await MHrLookup.create({ ...data, is_system: 0, created_by: actorId } as never, { transaction })
  return out(row)
}

export const lookupUpdateUseCase = async (id: number, body: Parameters<typeof clean>[0], actorId: number, transaction: Transaction) => {
  const row = await MHrLookup.findByPk(id, { transaction })
  if (!row) throw notFoundError('Lookup value', id)
  const data = clean({ ...out(row), ...body, lookup_type: row.lookup_type })
  if (!data.code || !data.name) throw badRequestError('Code and name are required')
  // the code of a seeded value is stored in business tables: only its label, order and status can change
  if (row.is_system && data.code !== row.code) throw badRequestError('The code of a system value cannot be changed')
  await assertUnique(row.lookup_type, data.code, id, transaction)
  await row.update({ code: data.code, name: data.name, sort_order: data.sort_order, is_active: data.is_active, updated_by: actorId } as never, { transaction })
  return out(row)
}

export const lookupDeleteUseCase = async (id: number, transaction: Transaction) => {
  const row = await MHrLookup.findByPk(id, { transaction })
  if (!row) throw notFoundError('Lookup value', id)
  if (row.is_system) throw badRequestError('A system value cannot be deleted; make it inactive instead')
  await row.destroy({ transaction })
  return { success: true }
}
