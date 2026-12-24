import { col, fn, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlWhistleblowingRepoPort } from '@/application/port/mysql/hrms/mySqlWhistleblowingRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrWhistleblowingAction } from '@/infrastructure/orm/sqlize/models/HrWhistleblowingAction'
import { HrWhistleblowingHandler } from '@/infrastructure/orm/sqlize/models/HrWhistleblowingHandler'
import { HrWhistleblowingReport } from '@/infrastructure/orm/sqlize/models/HrWhistleblowingReport'

const like = (search: string) => `%${search.trim().replace(/[%_]/g, '\\$&')}%`
const LIVE = { [Op.in]: [1] as number[] }
const person = ['id', 'code', 'employee_name']
const includes = [
  { model: Employee, as: 'reporter', attributes: person, required: false },
  { model: Employee, as: 'assignee', attributes: person, required: false },
]

export const MySqlWhistleblowingRepository: mySqlWhistleblowingRepoPort<Transaction> = {
  handlerOrganizationIds: async (employeeId, transaction) => {
    const rows = await HrWhistleblowingHandler.findAll({ where: { employee_id: employeeId, is_active: LIVE }, attributes: ['organization_id'], raw: true, transaction })
    return [...new Set(rows.map((r) => r.organization_id).filter((id): id is number => id !== null))]
  },

  handlerIdsOf: async (organizationId, transaction) => {
    const rows = await HrWhistleblowingHandler.findAll({
      where: { is_active: LIVE, ...(organizationId ? { organization_id: organizationId } : {}) },
      attributes: ['employee_id'],
      raw: true,
      transaction,
    })
    return [...new Set(rows.map((r) => r.employee_id))]
  },

  handlerPage: (page, pageSize, transaction) =>
    HrWhistleblowingHandler.findAndCountAll({
      where: { is_active: LIVE },
      include: [{ model: Employee, as: 'employee', attributes: person, required: true }],
      order: [['id', 'DESC']],
      offset: (page - 1) * pageSize,
      limit: pageSize,
      distinct: true,
      transaction,
    }),
  findHandler: (id, transaction) => HrWhistleblowingHandler.findOne({ where: { id, is_active: LIVE }, include: [{ model: Employee, as: 'employee', attributes: person, required: true }], transaction }),
  findHandlerRow: (employeeId, organizationId, transaction) =>
    HrWhistleblowingHandler.findOne({ where: { employee_id: employeeId, organization_id: organizationId, is_active: LIVE }, transaction }),
  createHandler: (values, transaction) => HrWhistleblowingHandler.create(values, { transaction }),
  findEmployee: async (id, transaction) => {
    const row = await Employee.findByPk(id, { attributes: ['id', 'code', 'employee_name', 'is_active', 'emp_doc_sponsor_id'], raw: true, transaction })
    return row ? { id: row.id, code: row.code ?? null, employee_name: row.employee_name, is_active: Number(row.is_active), emp_doc_sponsor_id: row.emp_doc_sponsor_id ?? null } : null
  },

  reportPage: (filters, transaction) => {
    const and: WhereOptions[] = [{ is_active: LIVE }, { organization_id: { [Op.in]: filters.organizationIds } }]
    if (filters.status) and.push({ status: filters.status })
    if (filters.category) and.push({ category: filters.category })
    if (filters.priority) and.push({ priority: filters.priority })
    if (filters.search) and.push({ [Op.or]: [{ code: { [Op.like]: like(filters.search) } }, { subject: { [Op.like]: like(filters.search) } }] })
    return HrWhistleblowingReport.findAndCountAll({
      where: { [Op.and]: and },
      attributes: { exclude: ['tracking_hash'] },
      include: includes,
      order: [['id', 'DESC']],
      offset: (filters.page - 1) * filters.pageSize,
      limit: filters.pageSize,
      distinct: true,
      transaction,
    })
  },
  statusTotals: async (organizationIds, transaction) =>
    (await HrWhistleblowingReport.findAll({
      where: { is_active: LIVE, organization_id: { [Op.in]: organizationIds } },
      attributes: ['status', [fn('COUNT', col('id')), 'n']],
      group: ['status'],
      raw: true,
      transaction,
    })) as unknown as { status: string; n: number }[],
  findReport: (id, organizationIds, transaction) =>
    HrWhistleblowingReport.findOne({ where: { id, is_active: LIVE, organization_id: { [Op.in]: organizationIds } }, attributes: { exclude: ['tracking_hash'] }, include: includes, transaction }),
  findReportByTracking: (hash, transaction) => HrWhistleblowingReport.findOne({ where: { tracking_hash: hash, is_active: LIVE }, transaction }),
  reportsOfReporter: (employeeId, transaction) =>
    HrWhistleblowingReport.findAll({ where: { reporter_id: employeeId, is_active: LIVE }, attributes: { exclude: ['tracking_hash'] }, order: [['id', 'DESC']], transaction }),
  createReport: (values, transaction) => HrWhistleblowingReport.create(values, { transaction }),

  actionsOf: (reportId, onlyVisible, transaction) =>
    HrWhistleblowingAction.findAll({
      where: { report_id: reportId, is_active: LIVE, ...(onlyVisible ? { visible_to_reporter: 1, status: { [Op.ne]: 'cancelled' } } : {}) },
      include: [{ model: Employee, as: 'performer', attributes: person, required: false }],
      order: [['id', 'ASC']],
      transaction,
    }),
  findAction: (id, transaction) => HrWhistleblowingAction.findOne({ where: { id, is_active: LIVE }, transaction }),
  createAction: (values, transaction) => HrWhistleblowingAction.create(values, { transaction }),
}
