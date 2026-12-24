import { AsyncLocalStorage } from 'async_hooks'
import { Op, Sequelize as SequelizeBase } from 'sequelize'
import { ModelCtor, Sequelize } from 'sequelize-typescript'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'

/*
 * Organization scope of the HRMS admin screens.
 *
 * Every employee belongs to one organization (employees.emp_doc_sponsor_id). An HRMS admin is assigned organizations in
 * System Control > HRMS admins (assign_admin_hrms_access.organization_id) and sees only the employees of those
 * organizations, and their records. The HR guard (requireHrAdmin) opens the scope for the rest of the request; the hooks
 * below then add the organization filter to every query of a record that belongs to an employee. An admin without an
 * assigned organization sees no employee's records. Records that belong to no employee (cycles, policies, masters) are
 * not filtered. Employees using Self Service are not scoped: they only reach their own records.
 */
export type TOrgScope = { organizationIds: number[] }

export const orgScopeStorage = new AsyncLocalStorage<TOrgScope>()
export const currentOrgScope = () => orgScopeStorage.getStore()

/** tables whose employee_id is not the subject of the record (who did it, who is notified, who may log in) or are configuration of the scope itself */
const EXEMPT_TABLES = new Set([
  'assign_admin_hrms_access',
  'approval_workflow_steps',
  'system_log',
  'hr_audit_logs',
  'hr_comments',
  'hr_cp_saved_analyses',
  'hr_dc_admins',
  'employee_login',
  'rule_access_through',
  'm_department',
])

/** tables whose records belong to one organization (organization_id; empty = every organization) */
const ORG_OWNED_TABLES = new Set(['hr_pf_cycles', 'hr_pf_objectives', 'hr_shifts', 'hr_asset_categories', 'hr_assets', 'hr_company_folders', 'hr_policies', 'approval_workflows', 'hr_dc_offence_categories', 'hr_dc_offences', 'hr_dc_sanction_types', 'hr_dc_letter_templates', 'hr_letter_templates', 'm_employee_document_type', 'hr_contract_types', 'm_exit_reason', 'hr_work_days', 'onboarding_applicants', 'onboarding_batches', 'onboarding_templates', 'hr_loan_policies', 'hr_loan_offer_templates'])

const ids = (scope: TOrgScope) => (scope.organizationIds.length ? scope.organizationIds.map((n) => Number(n)).join(',') : 'NULL')

/** SQL condition: the employee column of a record is an employee of the scope's organizations (or the record has no employee) */
const employeeColumnCondition = (sequelize: Sequelize, scope: TOrgScope, alias: string | null) => {
  const column = alias ? `\`${alias}\`.\`employee_id\`` : '`employee_id`'
  const table = sequelize.model('Employee').getTableName() as string | { tableName: string; schema?: string }
  const name = typeof table === 'string' ? `\`${table}\`` : `\`${table.schema}\`.\`${table.tableName}\``
  return SequelizeBase.literal(`(${column} IS NULL OR ${column} IN (SELECT id FROM ${name} WHERE emp_doc_sponsor_id IN (${ids(scope)})))`)
}

/** SQL condition: the record belongs to one of the scope's organizations, or to every organization */
const organizationColumnCondition = (scope: TOrgScope, alias: string | null) => {
  const column = alias ? `\`${alias}\`.\`organization_id\`` : '`organization_id`'
  return SequelizeBase.literal(`(${column} IS NULL OR ${column} IN (${ids(scope)}))`)
}

/** SQL condition on the employees table itself */
export const employeeRowCondition = (scope: TOrgScope) => SequelizeBase.literal(`\`Employee\`.\`emp_doc_sponsor_id\` IN (${ids(scope)})`)

type TOptions = { where?: unknown; orgScopeOff?: boolean }
const and = (options: TOptions, condition: unknown) => {
  options.where = options.where ? { [Op.and]: [options.where, condition] } : condition
}

/** run once after the models are loaded */
export const registerOrgScopeHooks = (sequelize: Sequelize) => {
  // the employees themselves: lists (a query with a limit, or a count) are limited to the scope; a lookup of one or a few
  // employees by id (names of reviewers, approvers, the actor) is not, so a name from another organization still resolves
  const Employee = sequelize.model('Employee')
  const scopedEmployees = (always: boolean) => (options: TOptions & { limit?: number; orgScoped?: boolean }) => {
    const scope = currentOrgScope()
    if (scope && !options.orgScopeOff && (always || options.limit !== undefined || options.orgScoped)) and(options, employeeRowCondition(scope))
  }
  Employee.addHook('beforeFind', scopedEmployees(false))
  Employee.addHook('beforeCount', scopedEmployees(true))

  for (const model of Object.values(sequelize.models) as ModelCtor[]) {
    const table = model.getTableName() as string | { tableName: string }
    const tableName = typeof table === 'string' ? table : table.tableName
    if (EXEMPT_TABLES.has(tableName)) continue
    const byEmployee = Boolean(model.rawAttributes?.employee_id)
    const byOrganization = ORG_OWNED_TABLES.has(tableName) && Boolean(model.rawAttributes?.organization_id)
    if (!byEmployee && !byOrganization) continue
    // selects name the table by the model; UPDATE and DELETE statements have no alias
    const scoped = (alias: string | null) => (options: TOptions) => {
      const scope = currentOrgScope()
      if (!scope || options.orgScopeOff) return
      if (byEmployee) and(options, employeeColumnCondition(sequelize, scope, alias))
      if (byOrganization) and(options, organizationColumnCondition(scope, alias))
    }
    model.addHook('beforeFind', scoped(model.name))
    model.addHook('beforeCount', scoped(model.name))
    model.addHook('beforeBulkUpdate', scoped(null))
    model.addHook('beforeBulkDestroy', scoped(null))
    // records made in bulk (the roster) are checked one by one
    model.addHook('beforeBulkCreate', async (instances: { get: (key: string) => unknown }[], options: { transaction?: unknown }) => {
      if (!byEmployee || !currentOrgScope()) return
      for (const employeeId of new Set(instances.map((i) => Number(i.get('employee_id')) || 0))) await assertEmployeeInScope(employeeId || null, sequelize, options.transaction)
    })
    // a new record for an employee or an organization outside the scope is refused
    model.addHook('beforeCreate', async (instance: { get: (key: string) => unknown }, options: { transaction?: unknown }) => {
      if (byEmployee) await assertEmployeeInScope(Number(instance.get('employee_id')) || null, sequelize, options.transaction)
      if (byOrganization) assertOrganizationInScope(Number(instance.get('organization_id')) || null)
    })
  }
}

/** an HR request may only write records of its own organizations */
export const assertOrganizationInScope = (organizationId: number | null | undefined) => {
  const scope = currentOrgScope()
  if (!scope || !organizationId) return
  if (!scope.organizationIds.includes(Number(organizationId)))
    throw new HttpError({ statusCode: StatusCodes.FORBIDDEN, message: { tag: 'Organization is outside your organizations' }, description: `Organization ${organizationId} is not assigned to you.` })
}

/** the organization a new record gets: the one asked for, or the admin's only organization */
export const chooseOrganization = (asked: unknown): number | null => {
  const scope = currentOrgScope()
  if (!scope) return Number(asked) || null
  const id = Number(asked) || null
  if (id) {
    assertOrganizationInScope(id)
    return id
  }
  if (scope.organizationIds.length === 1) return scope.organizationIds[0]!
  throw new HttpError({ statusCode: StatusCodes.BAD_REQUEST, message: { tag: 'Choose the organization' }, description: scope.organizationIds.length ? 'You are assigned several organizations: choose the one this record belongs to.' : 'No organization is assigned to you.' })
}

/** an HR request may not write a record for an employee of another organization */
export const assertEmployeeInScope = async (employeeId: number | null | undefined, sequelize: Sequelize, transaction?: unknown) => {
  const scope = currentOrgScope()
  if (!scope || !employeeId) return
  const Employee = sequelize.model('Employee')
  const row = (await Employee.findOne({ where: { id: employeeId }, attributes: ['id', 'emp_doc_sponsor_id'], raw: true, transaction, orgScopeOff: true } as never)) as { emp_doc_sponsor_id?: number | null } | null
  if (!row || !row.emp_doc_sponsor_id || !scope.organizationIds.includes(Number(row.emp_doc_sponsor_id)))
    throw new HttpError({ statusCode: StatusCodes.FORBIDDEN, message: { tag: 'Employee is outside your organizations' }, description: `Employee ${employeeId} does not belong to an organization assigned to you.` })
}

/** for hand-written SQL: " and (col is null or col in (employees of the scope's organizations))", or nothing when the request is not scoped */
export const orgSql = (sequelize: { model: (name: string) => { getTableName: () => unknown } }, column: string) => {
  const scope = currentOrgScope()
  if (!scope) return ''
  const table = sequelize.model('Employee').getTableName() as string | { tableName: string; schema?: string }
  const name = typeof table === 'string' ? `\`${table}\`` : `\`${table.schema}\`.\`${table.tableName}\``
  return ` and (${column} is null or ${column} in (select id from ${name} where emp_doc_sponsor_id in (${ids(scope)})))`
}
