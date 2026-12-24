import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { Transaction } from 'sequelize'
import { PostApiV1HrmsRequisitionPoliciesBody } from '@/domain/types/models/api.schemas'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  mySqlRequisitionPolicyRepoPort,
  TRequisitionLookupReference,
  TRequisitionPolicyChildren,
  TRequisitionPolicyHeader,
  TRequisitionPolicyType,
} from '@/application/port/mysql/hrms/mySqlRequisitionPolicyRepoPort'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'

/** create and edit share the body shape (PutApiV1HrmsRequisitionPoliciesIdBody is identical) */
export type TRequisitionPolicyBody = PostApiV1HrmsRequisitionPoliciesBody

type TPolicyRepo = mySqlRequisitionPolicyRepoPort<Transaction>

const CODE_PREFIX: Record<TRequisitionPolicyType, string> = {
  expense: 'EXP',
  overtime: 'OVT',
  service: 'SRV',
}
const CHOICE_FIELDS = ['dropdown', 'radio', 'checkbox', 'multiple_option']

/** letter shortcodes of service requisition content (custom field labels are added per policy) */
export const REQUISITION_SHORTCODES = [
  'Employee name',
  'Employee code',
  'Department',
  'Job role',
  'Annual gross salary',
  'Gender',
  'Gender pronoun',
  'Paygrade',
  'Employment start date',
  'Employee Full Name',
  "Today's Date",
  'Contract Type',
  'Employee Contract Expiry Date',
  'Employee Bank Name',
  'Employee Bank Account',
]

const badRequest = (tag: string) =>
  new HttpError({
    statusCode: StatusCodes.BAD_REQUEST,
    message: { tag },
    description: tag,
  })

const flag = (value: number | undefined, fallback = 0) =>
  value === undefined || value === null ? fallback : Number(value) ? 1 : 0

/** splits the body into the hr_policies header and its child rows, keeping only what the policy type uses */
const normalizePolicy = (
  input: TRequisitionPolicyBody,
): {
  header: TRequisitionPolicyHeader
  children: TRequisitionPolicyChildren
} => {
  const type = input.policy_type as TRequisitionPolicyType
  const isExpense = type === 'expense'
  const amountType = input.expense?.amount_type ?? 'fixed'
  const applyAllPaygrades = flag(input.apply_all_paygrades)
  const applyAllDepartments = flag(
    input.apply_all_departments,
    input.department_ids?.length ? 0 : 1,
  )

  const paygrades = applyAllPaygrades
    ? []
    : (input.paygrades ?? []).map((row, index) => {
        const fail = (reason: string) =>
          badRequest(`Paygrade ${index + 1}: ${reason}`)
        if (!isExpense)
          return {
            designation_id: row.designation_id,
            amount: null,
            min_amount: null,
            max_amount: null,
          }
        if (amountType === 'fixed') {
          if (row.amount === undefined || row.amount === null)
            throw fail('amount is required for a fixed requisition amount')
          return {
            designation_id: row.designation_id,
            amount: Number(row.amount),
            min_amount: null,
            max_amount: null,
          }
        }
        if (
          row.min_amount === undefined ||
          row.min_amount === null ||
          row.max_amount === undefined ||
          row.max_amount === null
        ) {
          throw fail(
            'min and max amount are required for a requisition amount range',
          )
        }
        if (Number(row.min_amount) > Number(row.max_amount))
          throw fail('min amount cannot be more than max amount')
        return {
          designation_id: row.designation_id,
          amount: null,
          min_amount: Number(row.min_amount),
          max_amount: Number(row.max_amount),
        }
      })
  if (!applyAllPaygrades && !paygrades.length)
    throw badRequest('Select at least one eligible paygrade')

  const departmentIds = applyAllDepartments
    ? []
    : [...new Set(input.department_ids ?? [])]
  if (!applyAllDepartments && !departmentIds.length)
    throw badRequest('Select at least one department')

  const intervalType = input.expense?.interval_type ?? 'no_interval'
  const customFields =
    type === 'service'
      ? (input.custom_fields ?? []).map((field, index) => {
          const options = (field.options ?? [])
            .map((o) => o.trim())
            .filter(Boolean)
          if (CHOICE_FIELDS.includes(field.field_type) && !options.length) {
            throw badRequest(
              `Custom field ${index + 1} (${
                field.label
              }): add at least one option`,
            )
          }
          return {
            label: field.label.trim(),
            field_type: field.field_type,
            options: CHOICE_FIELDS.includes(field.field_type) ? options : null,
            is_required: flag(field.is_required),
          }
        })
      : []

  return {
    header: {
      policy_type: type,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      employee_category: input.employee_category,
      approval_workflow_id: input.approval_workflow_id,
      is_visible_to_all: flag(input.is_visible_to_all),
      require_proof: type === 'service' ? 0 : flag(input.require_proof),
      is_splittable: isExpense ? flag(input.is_splittable) : 0,
      is_accrued: isExpense ? flag(input.is_accrued) : 0,
      is_prorated: isExpense ? flag(input.is_prorated) : 0,
      apply_all_paygrades: applyAllPaygrades,
      apply_all_departments: applyAllDepartments,
      is_active: flag(input.is_active, 1),
    },
    children: {
      paygrades,
      department_ids: departmentIds,
      currency_ids: isExpense ? [...new Set(input.currency_ids ?? [])] : [],
      metadata:
        type === 'service'
          ? []
          : (input.metadata ?? []).map((m) => ({
              meta_key: m.meta_key.trim(),
              meta_value: m.meta_value?.trim() || null,
            })),
      custom_fields: customFields,
      expense: isExpense
        ? {
            interval_type: intervalType,
            show_balance_to_employee: flag(
              input.expense?.show_balance_to_employee,
            ),
            // only a monthly allowance can roll over to the next month
            rollover_unclaimed:
              intervalType === 'monthly'
                ? flag(input.expense?.rollover_unclaimed)
                : 0,
            enable_multicurrency: flag(input.expense?.enable_multicurrency),
            enable_confirm_receipt: flag(input.expense?.enable_confirm_receipt),
            auto_payment_method: input.expense?.auto_payment_method ?? 'none',
            reconciliation_block: flag(input.expense?.reconciliation_block),
            amount_type: amountType,
          }
        : null,
      service:
        type === 'service'
          ? {
              allow_attach_employees: flag(
                input.service?.allow_attach_employees,
              ),
              require_signed_copy: flag(input.service?.require_signed_copy),
              content: input.service?.content || null,
              sla_response_hours: input.service?.sla_response_hours ?? null,
              sla_completion_hours: input.service?.sla_completion_hours ?? null,
            }
          : null,
    },
  }
}

const ensureReferencesExist = async (
  header: TRequisitionPolicyHeader,
  children: TRequisitionPolicyChildren,
  policyRepo: Pick<TPolicyRepo, 'findExistingIds'>,
  transaction: Transaction,
) => {
  const checks: [TRequisitionLookupReference, number[]][] = [
    [
      'workflow',
      header.approval_workflow_id ? [header.approval_workflow_id] : [],
    ],
    ['paygrade', children.paygrades.map((p) => p.designation_id)],
    ['department', children.department_ids],
    ['currency', children.currency_ids],
  ]
  for (const [reference, ids] of checks) {
    const existing = new Set(
      await policyRepo.findExistingIds(reference, ids, transaction),
    )
    const missing = ids.filter((id) => !existing.has(id))
    if (missing.length)
      throw badRequest(`Invalid ${reference} id(s): ${missing.join(', ')}`)
  }
}

const ensureUniqueTitle = async (
  header: TRequisitionPolicyHeader,
  policyRepo: Pick<TPolicyRepo, 'findByTitle'>,
  transaction: Transaction,
  excludeId?: number,
) => {
  if (
    await policyRepo.findByTitle(
      header.policy_type as TRequisitionPolicyType,
      header.title,
      transaction,
      excludeId,
    )
  ) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'A policy with this title already exists' },
      description: `${header.policy_type} policy "${header.title}" already exists`,
    })
  }
}

export const ensureRequisitionPolicy = async (
  id: number,
  policyRepo: Pick<TPolicyRepo, 'getSingle'>,
  transaction: Transaction,
) => {
  const policy = await policyRepo.getSingle(id, transaction)
  if (
    !policy ||
    !['expense', 'overtime', 'service'].includes(policy.policy_type)
  ) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'Policy not found' },
      description: `Requisition policy ${id} not found`,
    })
  }
  return policy
}

/** API shape of a policy: the one-row details as objects, pivots as arrays */
export const formatRequisitionPolicy = (policy: HrPolicy) => {
  const json = policy.toJSON() as HrPolicy & Record<string, unknown>
  const {
    hr_expense_policy_details,
    hr_service_policy_details,
    hr_policy_designations,
    hr_policy_departments,
    hr_policy_currencies,
    ...rest
  } = json
  return {
    ...rest,
    expense: hr_expense_policy_details?.[0] ?? null,
    service: hr_service_policy_details?.[0] ?? null,
    paygrades: (hr_policy_designations ?? []).map((p) => ({
      designation_id: p.designation_id,
      name: p.designation?.name ?? null,
      amount: p.amount === null ? null : Number(p.amount),
      min_amount: p.min_amount === null ? null : Number(p.min_amount),
      max_amount: p.max_amount === null ? null : Number(p.max_amount),
    })),
    departments: (hr_policy_departments ?? []).map((d) => ({
      id: d.department_id,
      name: d.department?.name ?? null,
    })),
    // in the order they were attached: the first one is the default currency of requests
    currencies: [...(hr_policy_currencies ?? [])]
      .sort((a, b) => a.id - b.id)
      .map((c) => c.currency),
    custom_fields: [...(json.hr_policy_custom_fields ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    ),
  }
}

export const requisitionPolicyCreateUseCase = async (
  input: TRequisitionPolicyBody,
  userId: number | undefined,
  policyRepo: Pick<
    TPolicyRepo,
    'create' | 'findByTitle' | 'findExistingIds' | 'saveChildren' | 'setCode'
  >,
  transaction: Transaction,
) => {
  const { header, children } = normalizePolicy(input)
  await ensureUniqueTitle(header, policyRepo, transaction)
  await ensureReferencesExist(header, children, policyRepo, transaction)
  const policy = await policyRepo.create({ ...header, organization_id: chooseOrganization(input.organization_id) }, userId, transaction)
  await policyRepo.setCode(
    policy.id,
    `${CODE_PREFIX[input.policy_type as TRequisitionPolicyType]}-${String(
      policy.id,
    ).padStart(4, '0')}`,
    transaction,
  )
  await policyRepo.saveChildren(policy.id, children, userId, transaction)
  return { success: true, id: policy.id }
}

export const requisitionPolicyEditUseCase = async (
  id: number,
  input: TRequisitionPolicyBody,
  userId: number | undefined,
  policyRepo: Pick<
    TPolicyRepo,
    'getSingle' | 'edit' | 'findByTitle' | 'findExistingIds' | 'saveChildren'
  >,
  transaction: Transaction,
) => {
  const current = await ensureRequisitionPolicy(id, policyRepo, transaction)
  if (current.policy_type !== input.policy_type)
    throw badRequest('The policy type cannot be changed')
  const { header, children } = normalizePolicy(input)
  await ensureUniqueTitle(header, policyRepo, transaction, id)
  await ensureReferencesExist(header, children, policyRepo, transaction)
  await policyRepo.edit(id, header, userId, transaction)
  await policyRepo.saveChildren(id, children, userId, transaction)
  return { success: true }
}

export const requisitionPolicyListUseCase = async (
  params: {
    policy_type: TRequisitionPolicyType
    page: number
    pageSize: number
    search?: string
    is_active?: number
  },
  policyRepo: Pick<TPolicyRepo, 'list'>,
  transaction: Transaction,
) => policyRepo.list(params, transaction)

export const getRequisitionPolicyUseCase = async (
  id: number,
  policyRepo: Pick<TPolicyRepo, 'getSingle'>,
  transaction: Transaction,
) =>
  formatRequisitionPolicy(
    await ensureRequisitionPolicy(id, policyRepo, transaction),
  )

/** a policy with requests is deactivated (requests keep their policy); one without requests is deleted */
export const requisitionPolicyDeleteUseCase = async (
  id: number,
  userId: number | undefined,
  policyRepo: Pick<
    TPolicyRepo,
    'getSingle' | 'countRequests' | 'deactivate' | 'delete'
  >,
  transaction: Transaction,
) => {
  await ensureRequisitionPolicy(id, policyRepo, transaction)
  if (await policyRepo.countRequests(id, transaction)) {
    await policyRepo.deactivate(id, userId, transaction)
    return { success: true, deactivated: true }
  }
  await policyRepo.delete(id, transaction)
  return { success: true, deactivated: false }
}

export const requisitionLookupsUseCase = async (
  policyRepo: Pick<TPolicyRepo, 'lookups'>,
  transaction: Transaction,
) => ({
  ...(await policyRepo.lookups(transaction)),
  shortcodes: REQUISITION_SHORTCODES,
})
