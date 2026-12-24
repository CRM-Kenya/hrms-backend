import dayjs from 'dayjs'
import { Model, ModelCtor } from 'sequelize-typescript'
import { peopleByIds } from '@/application/useCase/hrms/disciplinaryShared'
import { appraisalReportUseCase } from '@/application/useCase/hrms/performanceReportUseCase'
import { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import { CpAssessment } from '@/infrastructure/orm/sqlize/models/CpAssessment'
import { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import { EmployeeContract } from '@/infrastructure/orm/sqlize/models/EmployeeContract'
import { EmployeeContractRequest } from '@/infrastructure/orm/sqlize/models/EmployeeContractRequest'
import { EmployeeRedeploymentRequest } from '@/infrastructure/orm/sqlize/models/EmployeeRedeploymentRequest'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'
import { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { EmployeeLeaveBalance } from '@/infrastructure/orm/sqlize/models/EmployeeLeaveBalance'
import { HrLoanRequest } from '@/infrastructure/orm/sqlize/models/HrLoanRequest'
import { HrLoanRepayment } from '@/infrastructure/orm/sqlize/models/HrLoanRepayment'
import { mySqlReportRegistryDataRepository as reportRegistryData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlReportRegistryDataRepository'
import { EmployeePromotion } from '@/infrastructure/orm/sqlize/models/EmployeePromotion'
import { RequisitionRequest } from '@/infrastructure/orm/sqlize/models/RequisitionRequest'
import { Survey } from '@/infrastructure/orm/sqlize/models/Survey'
import { SurveyResponse } from '@/infrastructure/orm/sqlize/models/SurveyResponse'
import { HrAttendance } from '@/infrastructure/orm/sqlize/models/HrAttendance'
import { HrShift } from '@/infrastructure/orm/sqlize/models/HrShift'
import { HrTimeRequest } from '@/infrastructure/orm/sqlize/models/HrTimeRequest'

export type TProp = { key: string; label: string; type: 'text' | 'number' | 'date' | 'bool'; pii: boolean; order?: string[] }
export type TRow = Record<string, string | number | null>
export type TObject = { key: string; label: string; module: string; description: string; props: TProp[]; load: () => Promise<TRow[]> }

export const MODULES = [
  { key: 'company', label: 'Company Management' },
  { key: 'competency', label: 'Competency Management' },
  { key: 'disciplinary', label: 'Disciplinary Management' },
  { key: 'employee', label: 'Employee Management' },
  { key: 'exit', label: 'Exit Management' },
  { key: 'leave', label: 'Leave Management' },
  { key: 'loan', label: 'Loan Management' },
  { key: 'performance', label: 'Performance Management' },
  { key: 'promotion', label: 'Promotion Management' },
  { key: 'requisition', label: 'Requisition Management' },
  { key: 'survey', label: 'Survey Management' },
  { key: 'asset', label: 'Asset Management' },
  { key: 'time', label: 'Time Management' },
]

const ROW_LIMIT = 20000
const SKIP = /^(id|created_by|updated_by|updated_at|deleted_at)$|password|token|secret|otp|profile_image|signature|attachments|form_values|^data$/i
const PERSON = /(^|_)(employee_id|emp_id|initiator_id|reviewer_id|approver_id|reported_by|hod_employee_id|supervisor_id|cancelled_by|approved_by|rejected_by|approved_by_hr|approved_by_manager|approved_by_supervisor)$/
const PII = /(dob|birth|salary|gross|phone|tel_number|email|national_id|kra_pin|nssf|shif|pension|address|bank|account_number|identity|mhasibu|emer_)/i
const LOOKUP_DEPARTMENT = /(^|_)department_id$/
const LOOKUP_DESIGNATION = /(^|_)designation_id$/

export const SERVICE_ORDER = ['Under 1 year', '1-2 years', '3-5 years', '6-10 years', '11-15 years', 'Over 15 years']
export const GENERATION_ORDER = ['Gen Z', 'Millennials', 'Gen X', 'Baby boomers', 'Unknown']

const humanize = (key: string) => {
  const words = key.replace(/_id$/, '').replace(/^emp_/, '').replace(/_/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
const day = (v: unknown) => (v ? dayjs(v as string | Date).format('YYYY-MM-DD') : null)
const stamp = (v: unknown) => (v ? dayjs(v as string | Date).format('YYYY-MM-DD HH:mm') : null)
const cap = (v: unknown) => {
  const s = typeof v === 'string' ? v.trim() : ''
  return s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : null
}
const personLabel = (p?: { employee_name: string; code: string }) => (p ? `${p.employee_name} (${p.code})` : null)

type TAttr = { type?: { key?: string; constructor?: { name?: string } } }
const typeKey = (attr: TAttr) => String(attr.type?.key ?? attr.type?.constructor?.name ?? '').toUpperCase()
const kindOf = (attr: TAttr, key: string): TProp['type'] => {
  const t = typeKey(attr)
  if (/^(is|has)_/.test(key) || t === 'BOOLEAN') return 'bool'
  if (['DATEONLY', 'DATE', 'NOW'].includes(t)) return 'date'
  if (['INTEGER', 'BIGINT', 'DECIMAL', 'FLOAT', 'DOUBLE', 'REAL', 'TINYINT', 'SMALLINT', 'MEDIUMINT', 'NUMBER'].includes(t)) return 'number'
  return 'text'
}

/** an object read straight from a model: every plain column, with people and departments turned into names */
const fromModel = (key: string, label: string, module: string, description: string, model: ModelCtor<Model>): TObject => {
  const attrs = model.getAttributes() as unknown as Record<string, TAttr>
  type TCol = { key: string; kind: TProp['type']; date: boolean; person: boolean; lookup: 'department' | 'designation' | null }
  const cols: TCol[] = []
  Object.entries(attrs).forEach(([name, attr]) => {
    const t = typeKey(attr)
    if (SKIP.test(name) || ['JSON', 'JSONB', 'BLOB'].includes(t)) return
    const person = PERSON.test(name)
    const lookup = LOOKUP_DEPARTMENT.test(name) ? 'department' : LOOKUP_DESIGNATION.test(name) ? 'designation' : null
    if (name.endsWith('_id') && !person && !lookup) return
    cols.push({ key: name, kind: person || lookup ? 'text' : kindOf(attr, name), date: t !== 'DATEONLY' && ['DATE', 'NOW'].includes(t), person, lookup })
  })
  const props: TProp[] = cols.map((c) => ({ key: c.key, label: humanize(c.key), type: c.kind, pii: PII.test(c.key) }))
  const load = async () => {
    const hasId = 'id' in attrs
    const raw = (await model.findAll({ raw: true, attributes: cols.map((c) => c.key), order: hasId ? [['id', 'DESC']] : undefined, limit: ROW_LIMIT })) as unknown as Record<string, unknown>[]
    const personIds = cols.filter((c) => c.person).flatMap((c) => raw.map((r) => Number(r[c.key]) || null))
    const people = await peopleByIds(personIds)
    const needs = (kind: 'department' | 'designation') => cols.some((c) => c.lookup === kind)
    const [departments, designations] = await Promise.all([
      needs('department') ? reportRegistryData.department.findAll({ attributes: ['id', 'name'], raw: true }) : [],
      needs('designation') ? reportRegistryData.designation.findAll({ attributes: ['id', 'name'], raw: true }) : [],
    ])
    const names = {
      department: new Map(departments.map((d) => [d.id, d.name])),
      designation: new Map(designations.map((d) => [d.id, d.name])),
    }
    return raw.map((r) => {
      const row: TRow = {}
      cols.forEach((c) => {
        const v = r[c.key]
        if (v === null || v === undefined || v === '') row[c.key] = null
        else if (c.person) row[c.key] = personLabel(people.get(Number(v))) ?? `#${v}`
        else if (c.lookup) row[c.key] = names[c.lookup].get(Number(v)) ?? `#${v}`
        else if (c.kind === 'bool') row[c.key] = Number(v) ? 'Yes' : 'No'
        else if (c.kind === 'date') row[c.key] = c.date ? stamp(v) : day(v)
        else if (c.kind === 'number') row[c.key] = Number(v)
        else row[c.key] = String(v)
      })
      return row
    })
  }
  return { key, label, module, description, props, load }
}

const prop = (key: string, label: string, type: TProp['type'] = 'text', extra: Partial<TProp> = {}): TProp => ({ key, label, type, pii: false, ...extra })

const employeesObject = (): TObject => {
  const props = [
    prop('code', 'Employee code'), prop('employee_name', 'Name'), prop('department', 'Department'), prop('designation', 'Designation'),
    prop('gender', 'Gender'), prop('status', 'Status'), prop('employment_status', 'Employment status'),
    prop('join_date', 'Join date', 'date'), prop('years_of_service', 'Years of service', 'number'),
    prop('service_band', 'Length of service', 'text', { order: SERVICE_ORDER }),
    prop('generation', 'Generation', 'text', { order: GENERATION_ORDER }),
    prop('contract_type', 'Contract type'), prop('contract_end', 'Contract end date', 'date'), prop('confirmation_date', 'Confirmation date', 'date'),
    prop('line_manager', 'Line manager'),
    prop('dob', 'Date of birth', 'date', { pii: true }), prop('email', 'Business email', 'text', { pii: true }),
    prop('phone', 'Phone', 'text', { pii: true }), prop('gross_salary', 'Gross salary', 'number', { pii: true }),
    prop('national_id', 'National ID', 'text', { pii: true }), prop('kra_pin', 'KRA PIN', 'text', { pii: true }),
  ]
  const load = async () => {
    const rows = await reportRegistryData.employee.findAll({
      raw: true, limit: ROW_LIMIT, order: [['id', 'DESC']],
      attributes: ['id', 'code', 'employee_name', 'emp_department_id', 'emp_designation_id', 'emp_per_gender', 'is_active', 'employment_status', 'emp_join_date', 'emp_contract_type', 'contract_end_date', 'confirmation_date', 'emp_direct_supervisor_name_id', 'emp_per_dob', 'emp_comm_business_email', 'emp_comm_tel_number', 'emp_gross_salary', 'national_id', 'kra_pin'],
    })
    const [departments, designations, people] = await Promise.all([
      reportRegistryData.department.findAll({ attributes: ['id', 'name'], raw: true }),
      reportRegistryData.designation.findAll({ attributes: ['id', 'name'], raw: true }),
      peopleByIds(rows.map((r) => r.emp_direct_supervisor_name_id)),
    ])
    const dept = new Map(departments.map((d) => [d.id, d.name]))
    const desig = new Map(designations.map((d) => [d.id, d.name]))
    return rows.map((r) => {
      const years = r.emp_join_date ? Math.max(dayjs().diff(dayjs(r.emp_join_date), 'month') / 12, 0) : null
      const band = years === null ? null : years < 1 ? SERVICE_ORDER[0] : years < 3 ? SERVICE_ORDER[1] : years < 6 ? SERVICE_ORDER[2] : years < 11 ? SERVICE_ORDER[3] : years < 16 ? SERVICE_ORDER[4] : SERVICE_ORDER[5]
      const born = r.emp_per_dob ? dayjs(r.emp_per_dob).year() : null
      const generation = born === null ? 'Unknown' : born >= 1997 ? 'Gen Z' : born >= 1981 ? 'Millennials' : born >= 1965 ? 'Gen X' : 'Baby boomers'
      return {
        code: r.code, employee_name: r.employee_name,
        department: dept.get(Number(r.emp_department_id)) ?? null, designation: desig.get(Number(r.emp_designation_id)) ?? null,
        gender: cap(r.emp_per_gender), status: r.is_active ? 'Active' : 'Inactive', employment_status: cap(r.employment_status) ?? 'Unconfirmed',
        join_date: day(r.emp_join_date), years_of_service: years === null ? null : Math.round(years * 10) / 10, service_band: band, generation,
        contract_type: cap(r.emp_contract_type), contract_end: day(r.contract_end_date), confirmation_date: day(r.confirmation_date),
        line_manager: personLabel(people.get(Number(r.emp_direct_supervisor_name_id))),
        dob: day(r.emp_per_dob), email: r.emp_comm_business_email ?? null, phone: r.emp_comm_tel_number ?? null,
        gross_salary: r.emp_gross_salary ? Number(r.emp_gross_salary) : null, national_id: r.national_id ?? null, kra_pin: r.kra_pin ?? null,
      } as TRow
    })
  }
  return { key: 'employees', label: 'Employees', module: 'employee', description: 'Everyone on the employee register, with service length and generation worked out', props, load }
}

const appraisalsObject = (): TObject => {
  const props = [
    prop('cycle', 'Appraisal cycle'), prop('name', 'Employee'), prop('code', 'Employee code'), prop('department', 'Department'), prop('status', 'Status'), prop('stage', 'Stage'),
    prop('objectives', 'Objectives', 'number'), prop('self_rating', 'Self rating', 'number'), prop('manager_rating', 'Manager rating', 'number'), prop('score', 'Final score', 'number'),
    prop('rating_tag', 'Rating tag'), prop('potential', 'Potential rating', 'number'), prop('rerouted_to', 'Handed over to'),
    prop('submitted_at', 'Submitted', 'date'), prop('completed_at', 'Completed', 'date'), prop('days_waiting', 'Days waiting', 'number'),
  ]
  const load = async () => {
    const cycles = await reportRegistryData.pfCycle.findAll({ limit: 200 })
    const rows: TRow[] = []
    for (const c of cycles) {
      const report = await appraisalReportUseCase(c.id)
      const cycleName = String((c.data as Record<string, unknown> | null)?.name ?? `Cycle #${c.id}`)
      report.rows.forEach((r) => rows.push({ cycle: cycleName, ...r, status: cap(r.status), submitted_at: day(r.submitted_at), completed_at: day(r.completed_at) } as TRow))
    }
    return rows
  }
  return { key: 'pf_appraisals', label: 'Appraisals', module: 'performance', description: 'Every employee in every appraisal cycle: stage, ratings, final score and rating tag', props, load }
}

const assetsObjects = (): TObject[] => [
  {
    key: 'assets', label: 'Assets', module: 'asset', description: 'The asset register with its status and condition',
    props: [prop('asset_tag', 'Asset tag'), prop('name', 'Name'), prop('category', 'Category'), prop('serial_number', 'Serial number'), prop('purchase_date', 'Purchase date', 'date'), prop('purchase_cost', 'Purchase cost', 'number'), prop('condition', 'Condition'), prop('status', 'Status')],
    load: async () => {
      const [assets, categories] = await Promise.all([reportRegistryData.hrAsset.findAll({ raw: true, limit: ROW_LIMIT, order: [['id', 'DESC']] }), reportRegistryData.hrAssetCategory.findAll({ attributes: ['id', 'name'], raw: true })])
      const cat = new Map(categories.map((c) => [c.id, c.name]))
      return assets.map((a) => ({ asset_tag: a.asset_tag, name: a.name, category: cat.get(a.category_id) ?? null, serial_number: a.serial_number ?? null, purchase_date: day(a.purchase_date), purchase_cost: a.purchase_cost === null || a.purchase_cost === undefined ? null : Number(a.purchase_cost), condition: cap(a.condition), status: cap(a.status) }))
    },
  },
  {
    key: 'asset_assignments', label: 'Asset assignments', module: 'asset', description: 'Which asset was issued to whom, and whether it came back late',
    props: [prop('asset_tag', 'Asset tag'), prop('asset', 'Asset'), prop('employee', 'Employee'), prop('issued_on', 'Issued on', 'date'), prop('expected_return_on', 'Expected return', 'date'), prop('returned_on', 'Returned on', 'date'), prop('status', 'Status'), prop('late', 'Late return')],
    load: async () => {
      const [rows, assets] = await Promise.all([reportRegistryData.hrAssetAssignment.findAll({ raw: true, limit: ROW_LIMIT, order: [['id', 'DESC']] }), reportRegistryData.hrAsset.findAll({ attributes: ['id', 'asset_tag', 'name'], raw: true })])
      const people = await peopleByIds(rows.map((r) => r.employee_id))
      const byId = new Map(assets.map((a) => [a.id, a]))
      const today = dayjs().format('YYYY-MM-DD')
      return rows.map((r) => {
        const a = byId.get(r.asset_id)
        const due = day(r.expected_return_on)
        const back = day(r.returned_on)
        return { asset_tag: a?.asset_tag ?? null, asset: a?.name ?? null, employee: personLabel(people.get(r.employee_id)), issued_on: day(r.issued_on), expected_return_on: due, returned_on: back, status: cap(r.status), late: due ? ((back ?? today) > due && (back || r.status === 'issued') ? 'Yes' : 'No') : 'No' }
      })
    },
  },
]

let cache: TObject[] | null = null

export const getObjects = (): TObject[] => {
  if (!cache) {
    cache = [
      fromModel('departments', 'Departments', 'company', 'Departments and their heads', reportRegistryData.department as unknown as ModelCtor<Model>),
      fromModel('designations', 'Designations', 'company', 'Designations on the register', reportRegistryData.designation as unknown as ModelCtor<Model>),
      fromModel('cp_competencies', 'Competencies', 'competency', 'The competency library', CpCompetency as unknown as ModelCtor<Model>),
      fromModel('cp_categories', 'Competency categories', 'competency', 'Competency categories', CpCategory as unknown as ModelCtor<Model>),
      fromModel('cp_assessments', 'Competency assessments', 'competency', 'Competency assessments', CpAssessment as unknown as ModelCtor<Model>),
      fromModel('dc_cases', 'Disciplinary cases', 'disciplinary', 'Disciplinary cases with severity and status', DcCase as unknown as ModelCtor<Model>),
      employeesObject(),
      fromModel('employee_contracts', 'Employee contracts', 'employee', 'Contracts on the register', EmployeeContract as unknown as ModelCtor<Model>),
      fromModel('contract_requests', 'Contract requests', 'employee', 'Contract update and extension requests', EmployeeContractRequest as unknown as ModelCtor<Model>),
      fromModel('redeployments', 'Redeployment requests', 'employee', 'Redeployment requests and their status', EmployeeRedeploymentRequest as unknown as ModelCtor<Model>),
      fromModel('exit_requests', 'Exit requests', 'exit', 'Exit requests with last working day and status', ExitRequest as unknown as ModelCtor<Model>),
      fromModel('exit_tasks', 'Exit clearance tasks', 'exit', 'Clearance tasks of each exit', ExitRequestActivity as unknown as ModelCtor<Model>),
      fromModel('leave_requests', 'Leave requests', 'leave', 'Leave requests', LeaveRequest as unknown as ModelCtor<Model>),
      fromModel('leave_balances', 'Leave balances', 'leave', 'Leave balance per employee and policy', EmployeeLeaveBalance as unknown as ModelCtor<Model>),
      fromModel('loans', 'Loans', 'loan', 'Loan requests with amount, interest, status and booking', HrLoanRequest as unknown as ModelCtor<Model>),
      fromModel('loan_repayments', 'Loan repayments', 'loan', 'Every monthly installment of a booked loan, due or paid', HrLoanRepayment as unknown as ModelCtor<Model>),
      appraisalsObject(),
      fromModel('promotions', 'Promotions', 'promotion', 'Promotion records', EmployeePromotion as unknown as ModelCtor<Model>),
      fromModel('requisitions', 'Requisitions', 'requisition', 'Requisition requests', RequisitionRequest as unknown as ModelCtor<Model>),
      fromModel('surveys', 'Surveys', 'survey', 'Surveys', Survey as unknown as ModelCtor<Model>),
      fromModel('survey_responses', 'Survey responses', 'survey', 'Who answered which survey', SurveyResponse as unknown as ModelCtor<Model>),
      ...assetsObjects(),
      fromModel('attendance', 'Attendance', 'time', 'Daily attendance', HrAttendance as unknown as ModelCtor<Model>),
      fromModel('shifts', 'Shifts', 'time', 'Shifts', HrShift as unknown as ModelCtor<Model>),
      fromModel('time_requests', 'Time requests', 'time', 'Time requests', HrTimeRequest as unknown as ModelCtor<Model>),
    ]
  }
  return cache
}

export const getObject = (key: string) => getObjects().find((o) => o.key === key)

const rowCache = new Map<string, { at: number; rows: TRow[] }>()
/** repeated chart and table calls on the same object share one read for a few seconds */
export const loadRows = async (object: TObject) => {
  const hit = rowCache.get(object.key)
  if (hit && Date.now() - hit.at < 10000) return hit.rows
  const rows = await object.load()
  rowCache.set(object.key, { at: Date.now(), rows })
  return rows
}
