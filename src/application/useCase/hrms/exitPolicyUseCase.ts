import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { Op, Transaction } from 'sequelize'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { mySqlExitPolicyDataRepository as exitPolicyData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExitPolicyDataRepository'
import type { HrExitPolicyInitiator } from '@/infrastructure/orm/sqlize/models/HrExitPolicyInitiator'
import { loadTargets, removeTargets, saveTargets, TRecipients } from './exitTargets'
import { badRequestError, notFoundError } from './employeeCommon'

const OWNER = 'hr_exit_policy_initiators'

export type TExitPolicyInput = {
  /** the organization of a new policy (the admin's only one when left out) */
  organization_id?: number | null
  title: string
  description?: string | null
  employee_category: HrPolicy['employee_category']
  exit_mode_id: number
  initiators: {
    initiator_type: HrExitPolicyInitiator['initiator_type']
    approval_workflow_id?: number | null
    bypass_approval?: boolean
    admins?: TRecipients
  }[]
  apply_all_paygrades: boolean
  paygrades?: { designation_id: number; notice_period_days?: number | null; pay_in_lieu_of_notice?: boolean }[]
  allow_cash_leave_balance?: boolean
  attach_benefits?: boolean
  send_certificate_of_service?: boolean
  certificate_template_id?: number | null
  prorate_annual_allowance?: boolean
}

export const exitPolicyListUseCase = async (
  query: { page: number; pageSize: number; search?: string; exit_mode_id?: number },
  transaction: Transaction,
) => {
  const { rows, count } = await exitPolicyData.hrPolicy.findAndCountAll({
    where: { policy_type: 'exit', is_active: 1, ...(query.search ? { title: { [Op.like]: `%${query.search}%` } } : {}) },
    include: [
      {
        model: exitPolicyData.hrExitPolicyDetail,
        as: 'hr_exit_policy_details',
        required: Boolean(query.exit_mode_id),
        ...(query.exit_mode_id ? { where: { exit_mode_id: query.exit_mode_id } } : {}),
        include: [{ model: exitPolicyData.mSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] }],
      },
    ],
    order: [['id', 'ASC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    distinct: true,
    transaction,
  })
  return {
    count,
    rows: rows.map((p) => ({
      id: p.id,
      title: p.title,
      exit_mode: p.hr_exit_policy_details?.[0]?.exit_mode?.name ?? null,
      updated_at: p.get('updated_at') ?? p.get('created_at'),
    })),
  }
}

const findPolicy = async (id: number, transaction: Transaction) => {
  const policy = await exitPolicyData.hrPolicy.findOne({
    where: { id, policy_type: 'exit', is_active: 1 },
    include: [
      { model: exitPolicyData.hrExitPolicyDetail, as: 'hr_exit_policy_details' },
      { model: exitPolicyData.hrExitPolicyInitiator, as: 'hr_exit_policy_initiators' },
      { model: exitPolicyData.hrPolicyDesignation, as: 'hr_policy_designations' },
    ],
    transaction,
  })
  if (!policy) throw notFoundError('Exit policy', id)
  return policy
}

export const exitPolicyGetUseCase = async (id: number, transaction: Transaction) => {
  const policy = await findPolicy(id, transaction)
  const detail = policy.hr_exit_policy_details?.[0]
  const initiators = await Promise.all(
    (policy.hr_exit_policy_initiators ?? []).map(async (i) => ({
      initiator_type: i.initiator_type,
      approval_workflow_id: i.approval_workflow_id,
      bypass_approval: Boolean(i.bypass_approval),
      admins: (await loadTargets(OWNER, i.id, ['recipient'], transaction)).recipient,
    })),
  )
  return {
    id: policy.id,
    title: policy.title,
    description: policy.description,
    employee_category: policy.employee_category,
    exit_mode_id: detail?.exit_mode_id ?? null,
    initiators,
    apply_all_paygrades: Boolean(policy.apply_all_paygrades),
    paygrades: (policy.hr_policy_designations ?? []).map((d) => ({
      designation_id: d.designation_id,
      notice_period_days: d.notice_period_days,
      pay_in_lieu_of_notice: Boolean(d.pay_in_lieu_of_notice),
    })),
    allow_cash_leave_balance: Boolean(detail?.allow_cash_leave_balance),
    attach_benefits: Boolean(detail?.attach_benefits),
    send_certificate_of_service: Boolean(detail?.send_certificate_of_service),
    certificate_template_id: detail?.certificate_template_id ?? null,
    prorate_annual_allowance: Boolean(policy.is_prorated),
  }
}

/** Two policies of one exit mode must not cover the same pay group, or the policy of a request is ambiguous */
const assertNoOverlap = async (id: number | null, input: TExitPolicyInput, transaction: Transaction) => {
  const others = await exitPolicyData.hrExitPolicyDetail.findAll({
    where: { exit_mode_id: input.exit_mode_id },
    include: [
      {
        model: exitPolicyData.hrPolicy,
        as: 'policy',
        where: { policy_type: 'exit', is_active: 1, ...(id ? { id: { [Op.ne]: id } } : {}) },
        include: [{ model: exitPolicyData.hrPolicyDesignation, as: 'hr_policy_designations' }],
      },
    ],
    transaction,
  })
  const mine = new Set((input.paygrades ?? []).map((p) => p.designation_id))
  const clash = others.find(({ policy }) =>
    input.apply_all_paygrades || policy.apply_all_paygrades
      ? true
      : (policy.hr_policy_designations ?? []).some((d) => mine.has(d.designation_id)),
  )
  if (clash) throw badRequestError(`"${clash.policy.title}" already covers some of these pay groups for this exit mode`)
}

export const exitPolicySaveUseCase = async (id: number | null, input: TExitPolicyInput, actorId: number, transaction: Transaction) => {
  if (id) await findPolicy(id, transaction)
  if (!input.apply_all_paygrades && !input.paygrades?.length) throw badRequestError('Select at least one pay group')
  if (input.send_certificate_of_service && !input.certificate_template_id) throw badRequestError('Select the certificate template')
  const missing = input.initiators.find((i) => !i.bypass_approval && !i.approval_workflow_id)
  if (missing) throw badRequestError('Select an approval workflow or by-pass approval for every initiator')
  const mode = await exitPolicyData.mSeparationMaster.findByPk(input.exit_mode_id, { transaction })
  if (!mode) throw notFoundError('Exit mode', input.exit_mode_id)
  await assertNoOverlap(id, input, transaction)

  const header = {
    title: input.title.trim(),
    description: input.description?.trim() || null,
    employee_category: input.employee_category,
    apply_all_paygrades: input.apply_all_paygrades ? 1 : 0,
    is_prorated: input.prorate_annual_allowance ? 1 : 0,
  }
  let policy_id = id
  if (policy_id) await exitPolicyData.hrPolicy.update({ ...header, updated_by: actorId }, { where: { id: policy_id }, transaction })
  else {
    const created = await exitPolicyData.hrPolicy.create({ ...header, organization_id: chooseOrganization(input.organization_id), policy_type: 'exit', is_active: 1, created_by: actorId }, { transaction })
    policy_id = created.id
  }

  const detail = {
    exit_mode_id: input.exit_mode_id,
    allow_cash_leave_balance: input.allow_cash_leave_balance ? 1 : 0,
    attach_benefits: input.attach_benefits ? 1 : 0,
    send_certificate_of_service: input.send_certificate_of_service ? 1 : 0,
    certificate_template_id: input.send_certificate_of_service ? input.certificate_template_id ?? null : null,
  }
  const existing = await exitPolicyData.hrExitPolicyDetail.findOne({ where: { policy_id }, transaction })
  if (existing) await existing.update({ ...detail, updated_by: actorId }, { transaction })
  else await exitPolicyData.hrExitPolicyDetail.create({ ...detail, policy_id, created_by: actorId }, { transaction })

  const old = await exitPolicyData.hrExitPolicyInitiator.findAll({ where: { policy_id }, transaction })
  if (old.length) await removeTargets(OWNER, old.map((i) => i.id), transaction)
  await exitPolicyData.hrExitPolicyInitiator.destroy({ where: { policy_id }, transaction })
  for (const item of input.initiators) {
    const initiator = await exitPolicyData.hrExitPolicyInitiator.create(
      {
        policy_id,
        initiator_type: item.initiator_type,
        approval_workflow_id: item.approval_workflow_id ?? null,
        bypass_approval: item.bypass_approval ? 1 : 0,
        created_by: actorId,
      },
      { transaction },
    )
    if (item.initiator_type === 'administrator') await saveTargets(OWNER, initiator.id, { recipient: item.admins }, actorId, transaction)
  }

  await exitPolicyData.hrPolicyDesignation.destroy({ where: { policy_id }, transaction })
  if (!input.apply_all_paygrades) {
    await exitPolicyData.hrPolicyDesignation.bulkCreate(
      (input.paygrades ?? []).map((p) => ({
        policy_id,
        designation_id: p.designation_id,
        notice_period_days: p.notice_period_days ?? null,
        pay_in_lieu_of_notice: p.pay_in_lieu_of_notice ? 1 : 0,
        created_by: actorId,
      })),
      { transaction },
    )
  }
  return { id: policy_id }
}

export const exitPolicyDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const policy = await findPolicy(id, transaction)
  await policy.update({ is_active: 0, updated_by: actorId }, { transaction })
  return { id }
}
