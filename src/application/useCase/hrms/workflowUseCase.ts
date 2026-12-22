import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { Op, Transaction } from 'sequelize'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { SearchParams, TModelsArray, TModuleIncludedWithNested, TSort, TWhereClause } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsWorkflowsBody,
  PostApiV1HrmsWorkflowsBodyStepsItem,
  PutApiV1HrmsWorkflowsIdBody,
} from '@/domain/types/models/api.schemas'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlWorkflowRepoPort, TWorkflowStepReference } from '@/application/port/mysql/hrms/mySqlWorkflowRepoPort'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { ApprovalWorkflowStep } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflowStep'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

type TWorkflowBody = PostApiV1HrmsWorkflowsBody | PutApiV1HrmsWorkflowsIdBody

const STEP_REFERENCES: { reference: TWorkflowStepReference; key: keyof PostApiV1HrmsWorkflowsBodyStepsItem }[] = [
  { reference: 'department', key: 'department_id' },
  { reference: 'designation', key: 'designation_id' },
  { reference: 'job_role', key: 'job_role_id' },
  { reference: 'employee', key: 'employee_id' },
]

const badRequest = (tag: string) =>
  new HttpError({ statusCode: StatusCodes.BAD_REQUEST, message: { tag }, description: tag })

/**
 * Maps the single "comment needed for approval and decline?" option onto the stored comment
 * settings (comment boxes always shown) and keeps reminders / escalation switched off.
 */
const normalizeWorkflow = <T extends TWorkflowBody>(input: T) => {
  const { comment_required, ...rest } = input
  const commentRequired = comment_required ?? 0

  return {
    ...rest,
    name: input.name.trim(),
    steps: normalizeSteps(input),
    show_approval_comment: 1,
    approval_comment_required: commentRequired,
    show_decline_comment: 1,
    decline_comment_required: commentRequired,
    reminder_enabled: 0,
    reminder_frequency: null,
    reminder_time: null,
    auto_reroute_enabled: input.auto_reroute_enabled ?? 0,
    escalation_enabled: 0,
    escalate_after_reminders: null,
    maker_checker_enabled: input.maker_checker_enabled ?? 0,
    is_active: input.is_active ?? 1,
  }
}

/**
 * Keeps only the fields that belong to each step's approver type.
 */
const normalizeSteps = (input: TWorkflowBody): PostApiV1HrmsWorkflowsBodyStepsItem[] => {
  return input.steps.map((step, index) => {
    const fail = (reason: string) => badRequest(`Step ${index + 1}: ${reason}`)
    const normalized: PostApiV1HrmsWorkflowsBodyStepsItem = {
      approver_type: step.approver_type,
      reporting_line_type: null,
      department_id: null,
      designation_id: null,
      job_role_id: null,
      employee_id: null,
      is_optional: step.is_optional ?? 0,
    }
    if (step.approver_type === 'reporting_line') {
      if (!step.reporting_line_type) throw fail('reporting_line_type is required for a reporting line approver')
      normalized.reporting_line_type = step.reporting_line_type
    } else if (step.approver_type === 'admin_role') {
      if (!step.department_id && !step.designation_id && !step.job_role_id) {
        throw fail('department, designation or job role is required for an admin role approver')
      }
      normalized.department_id = step.department_id ?? null
      normalized.designation_id = step.designation_id ?? null
      normalized.job_role_id = step.job_role_id ?? null
    } else {
      if (!step.employee_id) throw fail('employee_id is required for an employee approver')
      normalized.employee_id = step.employee_id
    }
    return normalized
  })
}

const ensureStepReferencesExist = async (
  steps: PostApiV1HrmsWorkflowsBodyStepsItem[],
  workflowRepo: Pick<mySqlWorkflowRepoPort<Transaction>, 'findExistingReferenceIds'>,
  transaction: Transaction,
) => {
  for (const { reference, key } of STEP_REFERENCES) {
    const ids = [...new Set(steps.map((s) => s[key]).filter((id): id is number => Boolean(id)))]
    const existing = new Set(await workflowRepo.findExistingReferenceIds(reference, ids, transaction))
    const missing = ids.filter((id) => !existing.has(id))
    if (missing.length) {
      throw badRequest(`Invalid ${reference} id(s): ${missing.join(', ')}`)
    }
  }
}

const stepsInclude = (): TModuleIncludedWithNested<TModelsArray> => [
  {
    model: ApprovalWorkflowStep,
    as: 'approval_workflow_steps',
    attributes: [
      'id',
      'step_order',
      'approver_type',
      'reporting_line_type',
      'department_id',
      'designation_id',
      'job_role_id',
      'employee_id',
      'is_optional',
    ],
    where: { is_active: 1 },
    required: false,
    include: [
      { model: Department, as: 'department', attributes: ['id', 'name'] },
      { model: Designation, as: 'designation', attributes: ['id', 'name'] },
      { model: MJobRoles, as: 'job_role', attributes: ['id', 'name'] },
      { model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name'] },
    ],
  },
]

const ensureUniqueWorkflowName = async (
  name: string,
  workflowRepo: Pick<mySqlWorkflowRepoPort<Transaction>, 'findByName'>,
  transaction: Transaction,
  excludeId?: number,
) => {
  const existing = await workflowRepo.findByName(name, transaction, excludeId)
  if (existing) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Workflow with this name already exists' },
      description: `Workflow "${name}" already exists`,
    })
  }
}

const ensureWorkflowExists = async (
  id: number,
  workflowRepo: Pick<mySqlWorkflowRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
  include: TModuleIncludedWithNested<TModelsArray> = [],
) => {
  const workflow = await workflowRepo.getSingle(id, include, transaction)
  if (!workflow) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'Workflow not found' },
      description: `Workflow ${id} not found`,
    })
  }
  return workflow
}

export const workflowCreateUseCase = async (
  input: PostApiV1HrmsWorkflowsBody,
  workflowRepo: Pick<mySqlWorkflowRepoPort<Transaction>, 'create' | 'findByName' | 'saveSteps' | 'findExistingReferenceIds'>,
  transaction: Transaction,
) => {
  const data = normalizeWorkflow(input)
  await ensureUniqueWorkflowName(data.name, workflowRepo, transaction)
  await ensureStepReferencesExist(data.steps, workflowRepo, transaction)
  const workflow = await workflowRepo.create({ ...data, organization_id: chooseOrganization(input.organization_id) } as typeof data, transaction)
  await workflowRepo.saveSteps(workflow.id, data.steps, data.created_by, transaction)
  return { success: true, id: workflow.id }
}

export const workflowEditUseCase = async (
  id: number,
  input: PutApiV1HrmsWorkflowsIdBody,
  workflowRepo: Pick<
    mySqlWorkflowRepoPort<Transaction>,
    'edit' | 'findByName' | 'getSingle' | 'saveSteps' | 'findExistingReferenceIds' | 'activeUsages'
  >,
  transaction: Transaction,
) => {
  const existing = await ensureWorkflowExists(id, workflowRepo, transaction)
  // the organization of a workflow cannot change after it is made
  const data = normalizeWorkflow({ ...input, organization_id: undefined })
  // making a workflow inactive would break the places that pick it: they must be changed first
  if (existing.is_active && !data.is_active) {
    const usages = await workflowRepo.activeUsages(id, transaction)
    if (usages.length) {
      const where = usages.map((u) => `${u.area}: ${u.names.join(', ')}`).join(' | ')
      throw new HttpError({
        statusCode: StatusCodes.CONFLICT,
        message: { tag: `This workflow is used in ${where}. Change the approval workflow there first, then make it inactive.` },
        description: `Workflow ${id} is used in ${where}`,
      })
    }
  }
  await ensureUniqueWorkflowName(data.name, workflowRepo, transaction, id)
  await ensureStepReferencesExist(data.steps, workflowRepo, transaction)
  await workflowRepo.edit(id, data, transaction)
  await workflowRepo.saveSteps(id, data.steps, data.updated_by, transaction)
  return { success: true }
}

export const workflowListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: string,
  sortDirection: string,
  is_active: string,
  workflowRepo: Pick<mySqlWorkflowRepoPort<Transaction>, 'list'>,
  transaction: Transaction,
) => {
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

  const whereClause: TWhereClause = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) {
    whereClause[Op.and].push({ is_active: Number(is_active) })
  }

  const updatedList: string[] = Object.keys(ApprovalWorkflow.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )

  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    workflowRepo,
    transaction,
    stepsInclude(),
    '',
    '',
    '',
    whereClause,
  )
}

export const workflowActiveListUseCase = async (
  workflowRepo: Pick<mySqlWorkflowRepoPort<Transaction>, 'listActive'>,
  transaction: Transaction,
) => {
  return workflowRepo.listActive(transaction)
}

export const getSingleWorkflowUseCase = async (
  id: number,
  workflowRepo: Pick<mySqlWorkflowRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const workflow = await ensureWorkflowExists(id, workflowRepo, transaction, stepsInclude())
  const json = workflow.toJSON()
  return {
    ...json,
    comment_required: json.approval_comment_required && json.decline_comment_required ? 1 : 0,
    approval_workflow_steps: [...(json.approval_workflow_steps ?? [])].sort(
      (a: ApprovalWorkflowStep, b: ApprovalWorkflowStep) => a.step_order - b.step_order,
    ),
  }
}

export const workflowDeleteUseCase = async (
  id: number,
  workflowRepo: Pick<mySqlWorkflowRepoPort<Transaction>, 'delete' | 'getSingle' | 'countUsages'>,
  transaction: Transaction,
) => {
  await ensureWorkflowExists(id, workflowRepo, transaction)
  const usageCount = await workflowRepo.countUsages(id, transaction)
  if (usageCount > 0) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Workflow is in use and cannot be deleted' },
      description: `Workflow ${id} is used by ${usageCount} approval request(s) or setting(s)`,
    })
  }
  await workflowRepo.delete(id, transaction)
  return { success: true }
}
