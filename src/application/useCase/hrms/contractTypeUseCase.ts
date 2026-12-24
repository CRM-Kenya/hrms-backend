import { Transaction } from 'sequelize'
import { mySqlContractTypeRepoPort, TContractTypeInput } from '@/application/port/mysql/hrms/mySqlContractTypeRepoPort'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'

type Repo = mySqlContractTypeRepoPort<Transaction>

type TContractTypeBody = {
  organization_id?: number | null
  title?: string
  description?: string | null
  has_end_date?: number
  is_extendable?: number
  is_active?: number
}

/** A contract without an end date has nothing to extend */
export const checkContractTypeRules = (hasEndDate: number, isExtendable: number) => {
  if (Number(isExtendable) === 1 && Number(hasEndDate) !== 1) {
    throw badRequestError(
      'Only contracts with an end date can be extended',
      'is_extendable requires has_end_date',
    )
  }
}

const ensureExists = async (id: number, repo: Pick<Repo, 'getSingle'>, transaction: Transaction) => {
  const row = await repo.getSingle(id, transaction)
  if (!row) throw notFoundError('Contract type', id)
  return row
}

const ensureTitleFree = async (
  title: string,
  repo: Pick<Repo, 'findByTitle'>,
  transaction: Transaction,
  excludeId?: number,
  organizationId?: number | null,
) => {
  if (await repo.findByTitle(title, transaction, excludeId, organizationId)) {
    throw conflictError('A contract type with this title already exists', `Contract type "${title}" already exists`)
  }
}

export const contractTypeListUseCase = async (
  query: { search?: string; is_active?: number },
  repo: Pick<Repo, 'list'>,
  transaction: Transaction,
) => {
  const rows = await repo.list({ search: query.search?.trim() || undefined, isActive: query.is_active }, transaction)
  return { count: rows.length, rows }
}

export const contractTypeGetUseCase = async (id: number, repo: Pick<Repo, 'getSingle'>, transaction: Transaction) =>
  ensureExists(id, repo, transaction)

export const contractTypeCreateUseCase = async (
  input: TContractTypeBody & { title: string },
  userId: number | undefined,
  repo: Pick<Repo, 'create' | 'findByTitle'>,
  transaction: Transaction,
) => {
  const title = input.title.trim()
  const hasEndDate = input.has_end_date ?? 0
  const isExtendable = input.is_extendable ?? 0
  checkContractTypeRules(hasEndDate, isExtendable)
  const organizationId = chooseOrganization(input.organization_id)
  await ensureTitleFree(title, repo, transaction, undefined, organizationId)
  const row = await repo.create(
    {
      title,
      organization_id: organizationId,
      description: input.description?.trim() || null,
      has_end_date: hasEndDate,
      is_extendable: isExtendable,
      is_active: input.is_active ?? 1,
    },
    userId,
    transaction,
  )
  return { success: true, id: row.id }
}

export const contractTypeEditUseCase = async (
  id: number,
  input: TContractTypeBody,
  userId: number | undefined,
  repo: Pick<Repo, 'getSingle' | 'edit' | 'findByTitle' | 'countReminders'>,
  transaction: Transaction,
) => {
  const current = await ensureExists(id, repo, transaction)
  const data: TContractTypeInput = {}
  if (input.title !== undefined) {
    data.title = input.title.trim()
    await ensureTitleFree(data.title, repo, transaction, id, current.organization_id)
  }
  if (input.description !== undefined) data.description = input.description?.trim() || null
  if (input.has_end_date !== undefined) data.has_end_date = input.has_end_date
  if (input.is_extendable !== undefined) data.is_extendable = input.is_extendable
  if (input.is_active !== undefined) data.is_active = input.is_active

  const hasEndDate = data.has_end_date ?? current.has_end_date
  checkContractTypeRules(hasEndDate, data.is_extendable ?? current.is_extendable)
  if (Number(hasEndDate) !== 1 && Number(current.has_end_date) === 1 && (await repo.countReminders(id, transaction)) > 0) {
    throw conflictError(
      'Remove this type\'s expiry reminders before making it open-ended',
      `Contract type ${id} still has expiry reminders`,
    )
  }
  await repo.edit(id, data, userId, transaction)
  return { success: true }
}

/** Types used by employee contracts are only deactivated; unused ones are deleted (not while reminders point at them) */
export const contractTypeDeleteUseCase = async (
  id: number,
  userId: number | undefined,
  repo: Pick<Repo, 'getSingle' | 'edit' | 'delete' | 'countContracts' | 'countReminders'>,
  transaction: Transaction,
) => {
  const current = await ensureExists(id, repo, transaction)
  if ((await repo.countContracts(current.title, transaction)) > 0) {
    await repo.edit(id, { is_active: 0 }, userId, transaction)
    return { success: true, deactivated: true }
  }
  if ((await repo.countReminders(id, transaction)) > 0) {
    throw conflictError(
      'Remove this type\'s expiry reminders first',
      `Contract type ${id} still has expiry reminders`,
    )
  }
  await repo.delete(id, transaction)
  return { success: true, deactivated: false }
}
