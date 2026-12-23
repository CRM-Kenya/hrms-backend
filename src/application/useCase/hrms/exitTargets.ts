import { Op, Transaction } from 'sequelize'
import type { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'
import { mySqlExitTargetsDataRepository as exitTargetsData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExitTargetsDataRepository'

/** Who is picked in a recipient / assignee block of the exit screens */
export type TRecipients = {
  line_manager?: boolean
  hod?: boolean
  self?: boolean
  admin_role_ids?: number[]
  employee_group_ids?: number[]
  employee_ids?: number[]
}

const rowsOf = (value: TRecipients) => [
  ...(value.line_manager ? [{ target_type: 'line_manager' as const, target_id: null }] : []),
  ...(value.hod ? [{ target_type: 'hod' as const, target_id: null }] : []),
  ...(value.self ? [{ target_type: 'self' as const, target_id: null }] : []),
  ...(value.admin_role_ids ?? []).map((target_id) => ({ target_type: 'admin_role' as const, target_id })),
  ...(value.employee_group_ids ?? []).map((target_id) => ({ target_type: 'employee_group' as const, target_id })),
  ...(value.employee_ids ?? []).map((target_id) => ({ target_type: 'employee' as const, target_id })),
]

/** Replaces the targets of one owner record for the given purposes */
export const saveTargets = async (
  owner_type: string,
  owner_id: number,
  purposes: Record<string, TRecipients | undefined>,
  actorId: number,
  transaction: Transaction,
) => {
  await exitTargetsData.hrAudienceTarget.destroy({ where: { owner_type, owner_id, purpose: { [Op.in]: Object.keys(purposes) } }, transaction })
  const rows = Object.entries(purposes).flatMap(([purpose, value]) =>
    rowsOf(value ?? {}).map((row) => ({ ...row, owner_type, owner_id, purpose, created_by: actorId })),
  )
  if (rows.length) await exitTargetsData.hrAudienceTarget.bulkCreate(rows, { transaction })
}

export const removeTargets = (owner_type: string, owner_ids: number[], transaction: Transaction) =>
  exitTargetsData.hrAudienceTarget.destroy({ where: { owner_type, owner_id: { [Op.in]: owner_ids } }, transaction })

const groupByPurpose = <P extends string>(rows: HrAudienceTarget[], purposes: P[]) =>
  Object.fromEntries(
    purposes.map((purpose) => {
      const mine = rows.filter((r) => r.purpose === purpose)
      const ids = (type: string) => mine.filter((r) => r.target_type === type).map((r) => Number(r.target_id))
      const has = (type: string) => mine.some((r) => r.target_type === type)
      return [
        purpose,
        {
          line_manager: has('line_manager'),
          hod: has('hod'),
          self: has('self'),
          admin_role_ids: ids('admin_role'),
          employee_group_ids: ids('employee_group'),
          employee_ids: ids('employee'),
        } as Required<TRecipients>,
      ]
    }),
  ) as Record<P, Required<TRecipients>>

/** Targets of one owner record grouped by purpose */
export const loadTargets = async <P extends string>(owner_type: string, owner_id: number, purposes: P[], transaction: Transaction) =>
  groupByPurpose(await exitTargetsData.hrAudienceTarget.findAll({ where: { owner_type, owner_id }, transaction }), purposes)

/** The same for several owner records with one query (the database is far away, so round trips matter) */
export const loadTargetsOfMany = async <P extends string>(owner_type: string, owner_ids: number[], purposes: P[], transaction: Transaction) => {
  const rows = owner_ids.length
    ? await exitTargetsData.hrAudienceTarget.findAll({ where: { owner_type, owner_id: { [Op.in]: owner_ids } }, transaction })
    : []
  return new Map(owner_ids.map((id) => [id, groupByPurpose(rows.filter((r) => Number(r.owner_id) === id), purposes)]))
}
