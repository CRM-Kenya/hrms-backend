import { Transaction } from 'sequelize'
import {
  BulkUploadRowError,
  buildBulkUploadTemplateCsv,
  bulkCell,
  parseBulkUploadFile,
  processBulkUpload,
} from '@/application/services/bulkUpload/bulkUploadService'
import { TBulkUploadColumn, TBulkUploadFile, TBulkUploadRow } from '@/application/services/bulkUpload/bulkUploadTypes'
import { Contract_Type } from '@/infrastructure/configs/constants/enums'
import { TRedeploymentCreate, TRedeploymentRepo } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlRedeploymentRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { sendHrNotification } from './hrNotificationUseCase'
import { mySqlRedeploymentDataRepository as redeploymentData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlRedeploymentDataRepository'
import { badRequestError } from './employeeCommon'

export const REDEPLOYMENT_MODULE_CODE = 'hrms.hris.redeployment'

/* ------------------------------------------------------------------------------------------------ */
/* Settings (HRIS > Redeployment > Redeployment Settings)                                           */
/* ------------------------------------------------------------------------------------------------ */

export type TRedeploymentSettings = {
  intra_enabled: boolean
  intra_approval_workflow_id: number | null
  inter_enabled: boolean
  inter_approval_workflow_id: number | null
  salary_edit_allowed: boolean
}

const DEFAULT_SETTINGS: TRedeploymentSettings = {
  intra_enabled: true,
  intra_approval_workflow_id: null,
  inter_enabled: true,
  inter_approval_workflow_id: null,
  salary_edit_allowed: true,
}

const KEYS = {
  intra_enabled: 'redeployment.intra.enabled',
  intra_workflow: 'redeployment.intra.approval_workflow',
  inter_enabled: 'redeployment.inter.enabled',
  inter_workflow: 'redeployment.inter.approval_workflow',
  salary: 'redeployment.salary_edit_allowed',
} as const

export const loadRedeploymentSettings = async (
  repo: Pick<TRedeploymentRepo, 'findModuleIdByCode' | 'listSettings'>,
  transaction: Transaction,
): Promise<TRedeploymentSettings> => {
  const moduleId = await repo.findModuleIdByCode(REDEPLOYMENT_MODULE_CODE, transaction)
  const rows = new Map((moduleId ? await repo.listSettings(moduleId, transaction) : []).map((row) => [row.setting_key, row]))
  const flag = (key: string, fallback: boolean) => (rows.has(key) ? rows.get(key)!.setting_value === '1' : fallback)
  return {
    intra_enabled: flag(KEYS.intra_enabled, DEFAULT_SETTINGS.intra_enabled),
    intra_approval_workflow_id: rows.get(KEYS.intra_workflow)?.approval_workflow_id ?? null,
    inter_enabled: flag(KEYS.inter_enabled, DEFAULT_SETTINGS.inter_enabled),
    inter_approval_workflow_id: rows.get(KEYS.inter_workflow)?.approval_workflow_id ?? null,
    salary_edit_allowed: flag(KEYS.salary, DEFAULT_SETTINGS.salary_edit_allowed),
  }
}

export const saveRedeploymentSettings = async (
  input: TRedeploymentSettings,
  userId: number | undefined,
  repo: Pick<TRedeploymentRepo, 'findModuleIdByCode' | 'upsertSetting' | 'isWorkflowActive'>,
  transaction: Transaction,
) => {
  const moduleId = await repo.findModuleIdByCode(REDEPLOYMENT_MODULE_CODE, transaction)
  if (!moduleId) throw badRequestError('Module is not configured', `Module ${REDEPLOYMENT_MODULE_CODE} is missing`)

  for (const [label, enabled, workflowId] of [
    ['Intra-subsidiary', input.intra_enabled, input.intra_approval_workflow_id],
    ['Inter-subsidiary', input.inter_enabled, input.inter_approval_workflow_id],
  ] as const) {
    if (enabled && !workflowId) throw badRequestError(`Select the ${label} redeployment approval workflow`, `${label} workflow is required`)
    if (workflowId && !(await repo.isWorkflowActive(workflowId, transaction))) {
      throw badRequestError(`The ${label} approval workflow is not active`, `Workflow ${workflowId} is not active`)
    }
  }

  const bool = (key: string, value: boolean, description: string) =>
    repo.upsertSetting(moduleId, { setting_key: key, setting_value: value ? '1' : '0', value_type: 'boolean', approval_workflow_id: null, description }, userId, transaction)
  const workflow = (key: string, workflowId: number | null, description: string) =>
    repo.upsertSetting(moduleId, { setting_key: key, setting_value: null, value_type: 'string', approval_workflow_id: workflowId, description }, userId, transaction)

  await bool(KEYS.intra_enabled, input.intra_enabled, 'Employees can apply for intra-subsidiary redeployment')
  await workflow(KEYS.intra_workflow, input.intra_enabled ? input.intra_approval_workflow_id : null, 'Intra-subsidiary redeployment approval workflow')
  await bool(KEYS.inter_enabled, input.inter_enabled, 'Employees can apply for inter-subsidiary redeployment')
  await workflow(KEYS.inter_workflow, input.inter_enabled ? input.inter_approval_workflow_id : null, 'Inter-subsidiary redeployment approval workflow')
  await bool(KEYS.salary, input.salary_edit_allowed, 'Annual gross salary and pay rates can be edited on redeployment')
  return { success: true }
}

/* ------------------------------------------------------------------------------------------------ */
/* Bulk redeployment upload (HRIS > Redeployment > Redeploy Employees In Bulk)                      */
/* ------------------------------------------------------------------------------------------------ */

type TKey =
  | 'sn'
  | 'code'
  | 'scope'
  | 'company'
  | 'region'
  | 'location'
  | 'department'
  | 'job_role'
  | 'start_date'
  | 'reason'
  | 'pay_group'
  | 'pay_grade'
  | 'gross_salary'
  | 'contract_type'
  | 'contract_expiry'
  | 'cost_center'
  | 'retain_confirmation'
  | 'supervisor'
  | 'countersigning'
  | 'approval'
  | 'notification'
  | 'letter_template'

export const REDEPLOYMENT_TEMPLATE_FILE_NAME = 'bulk_add_redeployment.csv'

/** Same columns, in the same order, as the bulk redeployment template */
export const REDEPLOYMENT_BULK_COLUMNS: TBulkUploadColumn<TKey>[] = [
  { key: 'sn', header: 'SN' },
  { key: 'code', header: 'Staff ID', aliases: ['Employee Code'], required: true },
  { key: 'scope', header: 'Redeployment scope (Inter/Intra)', aliases: ['Redeployment scope', 'Scope'], required: true },
  { key: 'company', header: 'Company (Inter)', aliases: ['Company'] },
  { key: 'region', header: 'New Region', aliases: ['Region'] },
  { key: 'location', header: 'New Location', aliases: ['Location'], required: true },
  { key: 'department', header: 'New Department', aliases: ['Department'], required: true },
  { key: 'job_role', header: 'New Job Role', aliases: ['Job Role'], required: true },
  { key: 'start_date', header: 'Propose Start Date (dd/mm/yyyy)', aliases: ['Propose Start Date', 'Start Date'], required: true },
  { key: 'reason', header: 'Reason for redeployment', aliases: ['Reason'], required: true },
  { key: 'pay_group', header: 'New PayGroup', aliases: ['PayGroup', 'Pay Group'] },
  { key: 'pay_grade', header: 'New PayGrade', aliases: ['PayGrade', 'Pay Grade'] },
  { key: 'gross_salary', header: 'New Gross Salary', aliases: ['Gross Salary'] },
  { key: 'contract_type', header: 'Contract Type' },
  { key: 'contract_expiry', header: 'Contract Expiry Date (for expiring contracts)', aliases: ['Contract Expiry Date'] },
  { key: 'cost_center', header: 'Cost Center', aliases: ['Cost Centre'] },
  { key: 'retain_confirmation', header: 'Retain Confirmation Status (Y/N)', aliases: ['Retain Confirmation Status'] },
  { key: 'supervisor', header: 'Supervisor Id', aliases: ['Supervisor'] },
  { key: 'countersigning', header: 'Countersigning Id', aliases: ['Countersigning'] },
  { key: 'approval', header: 'Approval Process? (Y/N)', aliases: ['Approval Process'], required: true },
  { key: 'notification', header: 'Notification? (Y/N)', aliases: ['Notification'] },
  { key: 'letter_template', header: 'Letter Template' },
]

const DATE_FORMATS = ['DD/MM/YYYY', 'D/M/YYYY', 'DD-MM-YYYY', 'D-M-YYYY', 'YYYY-MM-DD']
const header = (key: TKey) => REDEPLOYMENT_BULK_COLUMNS.find((column) => column.key === key)!.header
const norm = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase()

export const redeploymentBulkTemplateUseCase = () => ({
  fileName: REDEPLOYMENT_TEMPLATE_FILE_NAME,
  content: buildBulkUploadTemplateCsv(REDEPLOYMENT_BULK_COLUMNS),
})

/**
 * Redeploys many employees from a CSV / XLSX file (matched by Staff ID).
 * Approval Process = N applies the redeployment to the employee at once (department, job role, location, supervisor,
 * pay group / grade, salary and contract), with an employees_history snapshot of the old position.
 * Approval Process = Y saves a pending redeployment request for the approval workflow of the redeployment settings.
 */
export const redeploymentBulkUploadUseCase = async (
  file: TBulkUploadFile | undefined,
  options: { dryRun: boolean; userId: number },
  repo: TRedeploymentRepo,
  transaction: Transaction,
) => {
  const rows = await parseBulkUploadFile(file, REDEPLOYMENT_BULK_COLUMNS)
  const settings = await loadRedeploymentSettings(repo, transaction)

  const text = (row: TBulkUploadRow<TKey>, key: TKey) => bulkCell.text(row.values[key], header(key))
  const column = (key: TKey) => [...new Set(rows.map((row) => text(row, key)).filter((v): v is string => Boolean(v)))]

  const codes = column('code')
  const supervisorCodes = [...column('supervisor'), ...column('countersigning')]
  const employees = await repo.findEmployeesByCodes([...codes, ...supervisorCodes], transaction)
  const employeeByCode = new Map<string, (typeof employees)[number]>()
  employees.forEach((employee) => {
    employeeByCode.set(norm(employee.code), employee)
    employeeByCode.set(norm(employee.code).replace(/^0+/, ''), employee)
  })
  const findEmployee = (code: string) => employeeByCode.get(norm(code)) ?? employeeByCode.get(norm(code).replace(/^0+/, ''))

  const [departments, jobRoles, offices, organizations, designations, reasons] = await Promise.all([
    repo.findDepartments(column('department'), transaction),
    repo.findJobRoles(column('job_role'), transaction),
    repo.findOffices(column('location'), transaction),
    repo.findOrganizations(column('company'), transaction),
    repo.findDesignations([...column('pay_group'), ...column('pay_grade')], transaction),
    repo.findReasons(column('reason'), transaction),
  ])
  const openRequests = new Set(await repo.findEmployeesWithOpenRequest(employees.map((e) => e.id), transaction))

  const repeated = new Map<string, number[]>()
  rows.forEach((row) => {
    const code = text(row, 'code')
    if (code) repeated.set(norm(code).replace(/^0+/, ''), [...(repeated.get(norm(code).replace(/^0+/, '')) ?? []), row.rowNumber])
  })

  const lookup = <V>(map: Map<string, V>, value: string | null, key: TKey, label: string, required = false): V | null => {
    if (!value) {
      if (required) throw new BulkUploadRowError(`${header(key)} is required`, header(key), value)
      return null
    }
    const found = map.get(norm(value))
    if (!found) throw new BulkUploadRowError(`${label} "${value}" was not found`, header(key), value)
    return found
  }
  const yn = (row: TBulkUploadRow<TKey>, key: TKey, required = false) => {
    const value = bulkCell.enum(row.values[key], header(key), ['Y', 'N'], required)
    return value === null ? null : value === 'Y' ? 1 : 0
  }

  const mapRow = (row: TBulkUploadRow<TKey>) => {
    const code = bulkCell.text(row.values.code, header('code'), true)!
    const sameCode = repeated.get(norm(code).replace(/^0+/, ''))!
    if (sameCode.length > 1) throw new BulkUploadRowError(`Staff ID is repeated in the file (rows ${sameCode.join(', ')})`, header('code'), code)
    const employee = findEmployee(code)
    if (!employee) throw new BulkUploadRowError('Active employee not found for this Staff ID', header('code'), code)
    if (openRequests.has(employee.id)) {
      throw new BulkUploadRowError('This employee already has a redeployment waiting for approval', header('code'), code)
    }

    const scopeValue = bulkCell.enum(row.values.scope, header('scope'), ['Intra', 'Inter'], true)!
    if (scopeValue === 'Intra' && !settings.intra_enabled) {
      throw new BulkUploadRowError('Intra-subsidiary redeployment is switched off in the Redeployment Settings', header('scope'), scopeValue)
    }
    if (scopeValue === 'Inter' && !settings.inter_enabled) {
      throw new BulkUploadRowError('Inter-subsidiary redeployment is switched off in the Redeployment Settings', header('scope'), scopeValue)
    }
    const organization = scopeValue === 'Inter' ? lookup(organizations, text(row, 'company'), 'company', 'Company', true) : null

    const department = lookup(departments, text(row, 'department'), 'department', 'Department', true)!
    const roleName = text(row, 'job_role')
    const roleCandidates = roleName ? jobRoles.get(norm(roleName)) : undefined
    if (!roleName) throw new BulkUploadRowError(`${header('job_role')} is required`, header('job_role'), roleName)
    if (!roleCandidates?.length) throw new BulkUploadRowError(`Job role "${roleName}" was not found`, header('job_role'), roleName)
    const jobRole = roleCandidates.find((role) => role.department_id === department.id)
    if (!jobRole) throw new BulkUploadRowError(`Job role "${roleName}" does not belong to the department "${department.name}"`, header('job_role'), roleName)

    const office = lookup(offices, text(row, 'location'), 'location', 'Location', true)!
    const reason = lookup(reasons, text(row, 'reason'), 'reason', 'Reason for redeployment', true)!
    // a pay grade is the same thing as the pay group; when both columns are filled they must agree
    const groupName = text(row, 'pay_group')
    const gradeName = text(row, 'pay_grade')
    if (groupName && gradeName && norm(groupName) !== norm(gradeName)) {
      throw new BulkUploadRowError('The pay group and pay grade must be the same', header('pay_grade'), gradeName)
    }
    const designation = lookup(designations, groupName ?? gradeName, groupName ? 'pay_group' : 'pay_grade', 'Pay group')
    const startDate = bulkCell.date(row.values.start_date, header('start_date'), DATE_FORMATS, true)!

    const salary = bulkCell.number(row.values.gross_salary, header('gross_salary'))
    if (salary !== null && !settings.salary_edit_allowed) {
      throw new BulkUploadRowError('Gross salary cannot be changed on redeployment (Redeployment Settings)', header('gross_salary'), salary)
    }
    if (salary !== null && salary < 0) throw new BulkUploadRowError('Gross salary cannot be negative', header('gross_salary'), salary)

    const contractType = bulkCell.enum(row.values.contract_type, header('contract_type'), Object.values(Contract_Type) as string[])
    const contractEnd = bulkCell.date(row.values.contract_expiry, header('contract_expiry'), DATE_FORMATS)
    if (contractEnd && contractEnd < startDate) {
      throw new BulkUploadRowError('Contract expiry date cannot be before the start date', header('contract_expiry'), contractEnd)
    }

    const person = (key: TKey, label: string) => {
      const value = text(row, key)
      if (!value) return null
      const found = findEmployee(value)
      if (!found) throw new BulkUploadRowError(`${label} "${value}" was not found`, header(key), value)
      if (found.id === employee.id) throw new BulkUploadRowError(`${label} cannot be the employee being redeployed`, header(key), value)
      return found.id
    }
    const supervisorId = person('supervisor', 'Supervisor')
    const countersigningId = person('countersigning', 'Countersigning employee')

    const approval = yn(row, 'approval', true)!
    const workflowId = scopeValue === 'Intra' ? settings.intra_approval_workflow_id : settings.inter_approval_workflow_id
    if (approval === 1 && !workflowId) {
      throw new BulkUploadRowError('Select the approval workflow for this redeployment type in the Redeployment Settings', header('approval'), 'Y')
    }

    const data: TRedeploymentCreate = {
      employee_id: employee.id,
      requested_by: options.userId,
      scope: scopeValue,
      department_id: department.id,
      job_role_id: jobRole.id,
      region: text(row, 'region') ?? 'All',
      proposed_office_id: office.id,
      proposed_organization_id: organization?.id ?? null,
      proposed_supervisor_id: supervisorId,
      countersigning_id: countersigningId,
      proposed_designation_id: designation?.id ?? null,
      proposed_gross_salary: salary,
      proposed_start_date: startDate,
      reason_id: reason.id,
      contract_type: contractType,
      contract_end_date: contractEnd,
      cost_center: text(row, 'cost_center'),
      retain_confirmation: yn(row, 'retain_confirmation'),
      approval_required: approval,
      notify_employee: yn(row, 'notification') ?? 0,
      letter_template: text(row, 'letter_template'),
    }
    return { employee, data }
  }

  return processBulkUpload({
    rows,
    mapRow,
    dryRun: options.dryRun,
    persistRow: async ({ data }) => {
      const { employee, data: request } = data
      await repo.createRequest(request, request.approval_required ? 'pending_processing' : 'effected', transaction)
      if (!request.approval_required) {
        await repo.applyToEmployee(employee, request, settings.salary_edit_allowed, transaction)
        if (request.notify_employee) {
          const [department, role] = await Promise.all([redeploymentData.department.findByPk(request.department_id, { attributes: ['name'], transaction }), redeploymentData.mJobRoles.findByPk(request.job_role_id, { attributes: ['name'], transaction })])
          await sendHrNotification(
            { eventKey: 'redeployment.requested', recipientIds: [request.employee_id], entityId: request.employee_id, modulePath: '/hrms/hris/redeployment', createdBy: request.requested_by, replacements: { '#Department': department?.name, '#JobRole': role?.name, '#StartDate': request.proposed_start_date } },
            MySqlHrNotificationRepository,
            transaction,
          )
        }
      }
    },
  })
}
