import { Transaction } from 'sequelize'
import { mySqlContractTypeRepoPort } from '@/application/port/mysql/hrms/mySqlContractTypeRepoPort'
import {
  mySqlExpiryReminderRepoPort,
  TReminderNotification,
} from '@/application/port/mysql/hrms/mySqlExpiryReminderRepoPort'
import { badRequestError, notFoundError } from './employeeCommon'

type Repo = mySqlExpiryReminderRepoPort<Transaction>
type TypeRepo = Pick<mySqlContractTypeRepoPort<Transaction>, 'getSingle'>

export type TNotificationInput = {
  notify_type: 'admin' | 'reporting_line' | 'employee'
  reporting_line?: 'first' | 'second' | 'third' | null
  days_before?: number
  time_of_day?: string
  format?: 'one_per_contract' | 'summary'
}

/** Fills defaults, checks the reporting line rule and rejects two identical blocks */
export const normaliseNotifications = (input: TNotificationInput[]): TReminderNotification[] => {
  if (!input.length) throw badRequestError('Add at least one notification', 'An expiry reminder needs a notification')
  const seen = new Set<string>()
  return input.map((n, index) => {
    if (n.notify_type === 'reporting_line' && !n.reporting_line) {
      throw badRequestError(
        `Notification ${index + 1}: choose the reporting line`,
        `Notification ${index + 1} needs a reporting line`,
      )
    }
    const row: TReminderNotification = {
      notify_type: n.notify_type,
      reporting_line: n.notify_type === 'reporting_line' ? (n.reporting_line ?? null) : null,
      days_before: n.days_before ?? 30,
      time_of_day: n.time_of_day ?? '09:00',
      format: n.format ?? 'one_per_contract',
    }
    const key = `${row.notify_type}|${row.reporting_line}|${row.days_before}`
    if (seen.has(key)) {
      throw badRequestError(
        `Notification ${index + 1} repeats an earlier one (same person and days before expiry)`,
        `Duplicate notification ${key}`,
      )
    }
    seen.add(key)
    return row
  })
}

/** Reminders only make sense for contracts that end */
const ensureReminderType = async (contractTypeId: number, typeRepo: TypeRepo, transaction: Transaction) => {
  const type = await typeRepo.getSingle(contractTypeId, transaction)
  if (!type || Number(type.is_active) !== 1) {
    throw badRequestError('Contract type not found or inactive', `Contract type ${contractTypeId} not found or inactive`)
  }
  if (Number(type.has_end_date) !== 1) {
    throw badRequestError('Only contract types with an end date can be reminded on', `Contract type ${contractTypeId} has no end date`)
  }
}

const withTypeTitle = async (
  rows: { toJSON: () => object; contract_type_id: number }[],
  repo: Pick<Repo, 'contractTypeTitles'>,
  transaction: Transaction,
) => {
  const titles = await repo.contractTypeTitles([...new Set(rows.map((r) => Number(r.contract_type_id)))], transaction)
  return rows.map((r) => ({ ...r.toJSON(), contract_type_title: titles.get(Number(r.contract_type_id)) ?? null }))
}

export const expiryReminderListUseCase = async (
  query: { search?: string; page?: number; pageSize?: number },
  repo: Pick<Repo, 'list' | 'contractTypeTitles'>,
  transaction: Transaction,
) => {
  const { rows, count } = await repo.list(
    { search: query.search?.trim() || undefined, page: query.page ?? 1, pageSize: query.pageSize ?? 20 },
    transaction,
  )
  return { count, rows: await withTypeTitle(rows, repo, transaction) }
}

export const expiryReminderGetUseCase = async (
  id: number,
  repo: Pick<Repo, 'getSingle' | 'contractTypeTitles'>,
  transaction: Transaction,
) => {
  const row = await repo.getSingle(id, transaction)
  if (!row) throw notFoundError('Expiry reminder', id)
  const [withTitle] = await withTypeTitle([row], repo, transaction)
  return withTitle
}

export const expiryReminderCreateUseCase = async (
  input: {
    title: string
    description?: string | null
    contract_type_id: number
    is_active?: number
    notifications: TNotificationInput[]
  },
  userId: number | undefined,
  repo: Pick<Repo, 'create'>,
  typeRepo: TypeRepo,
  transaction: Transaction,
) => {
  const notifications = normaliseNotifications(input.notifications)
  await ensureReminderType(input.contract_type_id, typeRepo, transaction)
  const row = await repo.create(
    {
      title: input.title.trim(),
      description: input.description?.trim() || null,
      contract_type_id: input.contract_type_id,
      is_active: input.is_active ?? 1,
    },
    notifications,
    userId,
    transaction,
  )
  return { success: true, id: row.id }
}

export const expiryReminderEditUseCase = async (
  id: number,
  input: {
    title?: string
    description?: string | null
    contract_type_id?: number
    is_active?: number
    notifications?: TNotificationInput[]
  },
  userId: number | undefined,
  repo: Pick<Repo, 'getSingle' | 'edit'>,
  typeRepo: TypeRepo,
  transaction: Transaction,
) => {
  const current = await repo.getSingle(id, transaction)
  if (!current) throw notFoundError('Expiry reminder', id)
  const notifications = input.notifications ? normaliseNotifications(input.notifications) : undefined
  if (input.contract_type_id !== undefined) await ensureReminderType(input.contract_type_id, typeRepo, transaction)

  const data: Parameters<Repo['edit']>[1] = {}
  if (input.title !== undefined) data.title = input.title.trim()
  if (input.description !== undefined) data.description = input.description?.trim() || null
  if (input.contract_type_id !== undefined) data.contract_type_id = input.contract_type_id
  if (input.is_active !== undefined) data.is_active = input.is_active
  await repo.edit(id, data, notifications, userId, transaction)
  return { success: true }
}

export const expiryReminderDeleteUseCase = async (
  id: number,
  repo: Pick<Repo, 'getSingle' | 'delete'>,
  transaction: Transaction,
) => {
  if (!(await repo.getSingle(id, transaction))) throw notFoundError('Expiry reminder', id)
  await repo.delete(id, transaction)
  return { success: true }
}
