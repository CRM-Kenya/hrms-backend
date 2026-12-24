import { col, fn, Op, Sequelize, Transaction, WhereOptions } from 'sequelize'
import { mySqlLoanRepoPort, TLoanInstallmentStats, TLoanPolicyTotal, TLoanRequestFilters, TLoanStatusTotal } from '@/application/port/mysql/hrms/mySqlLoanRepoPort'
import { HrLoanPolicy } from '@/infrastructure/orm/sqlize/models/HrLoanPolicy'
import { HrLoanOfferTemplate } from '@/infrastructure/orm/sqlize/models/HrLoanOfferTemplate'
import { HrLoanRequest } from '@/infrastructure/orm/sqlize/models/HrLoanRequest'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrLoanRepayment } from '@/infrastructure/orm/sqlize/models/HrLoanRepayment'

const like = (search?: string) => `%${(search ?? '').trim().replace(/[%_]/g, '\\$&')}%`
const pageOf = ({ page, pageSize }: { page: number; pageSize: number }) => ({ offset: (page - 1) * pageSize, limit: pageSize })

const policyInclude = [
  { model: HrLoanOfferTemplate, as: 'offer_template', attributes: ['id', 'name'], required: false },
  { model: ApprovalWorkflow, as: 'request_workflow', attributes: ['id', 'name'], required: false },
  { model: ApprovalWorkflow, as: 'booking_workflow', attributes: ['id', 'name'], required: false },
]
const requestInclude = [
  { model: HrLoanPolicy, as: 'policy', attributes: ['id', 'name'], required: false },
  { model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name'], required: true },
]
const refs = { attributes: ['id', 'name'], order: [['name', 'ASC']] as [string, string][], raw: true as const }

export const MySqlLoanRepository: mySqlLoanRepoPort<Transaction> = {
  activePolicyRefs: (transaction) => HrLoanPolicy.findAll({ where: { is_active: 1 }, ...refs, transaction }) as unknown as Promise<{ id: number; name: string }[]>,
  activeTemplateRefs: (transaction) => HrLoanOfferTemplate.findAll({ where: { is_active: 1 }, ...refs, transaction }) as unknown as Promise<{ id: number; name: string }[]>,
  designationRefs: (transaction) => Designation.findAll({ ...refs, transaction }) as unknown as Promise<{ id: number; name: string }[]>,
  activeWorkflowRefs: (transaction) => ApprovalWorkflow.findAll({ where: { is_active: 1 }, ...refs, transaction }) as unknown as Promise<{ id: number; name: string }[]>,
  findWorkflow: (id, transaction) => ApprovalWorkflow.findByPk(id, { attributes: ['id', 'is_active'], transaction }),

  listTemplates: ({ page, pageSize, search }, transaction) =>
    HrLoanOfferTemplate.findAndCountAll({
      where: search ? { name: { [Op.like]: like(search) } } : {},
      attributes: {
        include: [[(HrLoanOfferTemplate.sequelize as Sequelize).literal('(SELECT COUNT(*) FROM hr_loan_policies p WHERE p.offer_template_id = HrLoanOfferTemplate.id AND p.is_active = 1)'), 'policies_count']],
      },
      order: [['id', 'ASC']],
      ...pageOf({ page, pageSize }),
      transaction,
    }),
  findTemplate: (id, transaction) => HrLoanOfferTemplate.findByPk(id, { transaction }),
  findActiveTemplate: (id, transaction) => HrLoanOfferTemplate.findOne({ where: { id, is_active: 1 }, transaction }),
  findActiveTemplateByName: (name, organizationId, ignoreId, transaction) =>
    HrLoanOfferTemplate.findOne({ where: { name, organization_id: organizationId, is_active: 1, ...(ignoreId ? { id: { [Op.ne]: ignoreId } } : {}) }, attributes: ['id'], transaction }),
  createTemplate: (data, transaction) => HrLoanOfferTemplate.create(data as never, { transaction }),
  updateTemplate: (row, data, transaction) => row.update(data, { transaction }),
  countActivePoliciesOfTemplate: (templateId, transaction) => HrLoanPolicy.count({ where: { offer_template_id: templateId, is_active: 1 }, transaction }),

  listPolicies: async ({ page, pageSize, search, is_active }, transaction) => {
    const where: WhereOptions = {}
    if (search) Object.assign(where, { [Op.or]: [{ name: { [Op.like]: like(search) } }, { ledger_code: { [Op.like]: like(search) } }] })
    if (is_active === 0 || is_active === 1) Object.assign(where, { is_active })
    return HrLoanPolicy.findAndCountAll({
      where,
      include: policyInclude,
      attributes: { include: [[(HrLoanPolicy.sequelize as Sequelize).literal('(SELECT COUNT(*) FROM hr_loan_requests r WHERE r.policy_id = HrLoanPolicy.id)'), 'requests_count']] },
      order: [['id', 'DESC']],
      distinct: true,
      ...pageOf({ page, pageSize }),
      transaction,
    })
  },
  findPolicy: (id, transaction) => HrLoanPolicy.findByPk(id, { include: policyInclude, transaction }),
  findActivePolicyByName: (name, organizationId, ignoreId, transaction) =>
    HrLoanPolicy.findOne({ where: { name, organization_id: organizationId, is_active: 1, ...(ignoreId ? { id: { [Op.ne]: ignoreId } } : {}) }, attributes: ['id'], transaction }),
  createPolicy: (data, transaction) => HrLoanPolicy.create(data as never, { transaction }),
  updatePolicy: (row, data, transaction) => row.update(data, { transaction }),
  destroyPolicy: (row, transaction) => row.destroy({ transaction }),
  countRequestsOfPolicy: (policyId, transaction) => HrLoanRequest.count({ where: { policy_id: policyId }, transaction }),

  listRequests: (filters: TLoanRequestFilters, transaction) => {
    const where: WhereOptions[] = []
    if (filters.offers) where.push({ offer_status: { [Op.ne]: 'none' } })
    if (filters.status) where.push({ status: filters.status })
    if (filters.offer_status) where.push({ offer_status: filters.offer_status })
    if (filters.policy_id) where.push({ policy_id: filters.policy_id })
    if (filters.from) where.push({ created_at: { [Op.gte]: filters.from } })
    if (filters.to) where.push({ created_at: { [Op.lte]: `${filters.to} 23:59:59` } })
    if (filters.search) {
      const asNumber = Number(filters.search)
      where.push({
        [Op.or]: [
          { '$employee.employee_name$': { [Op.like]: like(filters.search) } },
          { '$employee.code$': { [Op.like]: like(filters.search) } },
          ...(Number.isInteger(asNumber) && asNumber > 0 ? [{ id: asNumber }] : []),
        ],
      })
    }
    return HrLoanRequest.findAndCountAll({ where: { [Op.and]: where }, include: requestInclude, order: [['id', 'DESC']], distinct: true, ...pageOf(filters), transaction })
  },
  findRequest: (id, transaction) => HrLoanRequest.findByPk(id, { include: requestInclude, transaction }),
  findRequests: (ids, transaction) => HrLoanRequest.findAll({ where: { id: { [Op.in]: ids } }, transaction }),
  updateRequest: (row, data, transaction) => row.update(data, { transaction }),

  findEmployeeForLoan: (employeeId, transaction) =>
    Employee.findByPk(employeeId, {
      attributes: ['id', 'code', 'employee_name', 'is_active', 'emp_doc_sponsor_id', 'emp_designation_id', 'employment_status', 'emp_gross_salary', 'emp_basic_salary'],
      transaction,
    }),
  listActivePoliciesOfOrganization: (organizationId, transaction) =>
    HrLoanPolicy.findAll({
      where: { is_active: 1, [Op.or]: [{ organization_id: null }, ...(organizationId ? [{ organization_id: organizationId }] : [])] },
      include: [{ model: HrLoanOfferTemplate, as: 'offer_template', attributes: ['id', 'name'], required: false }],
      order: [['name', 'ASC']],
      transaction,
    }),
  countOpenLoans: (employeeId, policyId, transaction) => HrLoanRequest.count({ where: { employee_id: employeeId, policy_id: policyId, status: { [Op.in]: ['pending', 'approved', 'booked'] } }, transaction }),
  createRequest: (data, transaction) => HrLoanRequest.create(data as never, { transaction }),
  listRequestsOfEmployee: (employeeId, { page, pageSize, status }, transaction) =>
    HrLoanRequest.findAndCountAll({
      where: { employee_id: employeeId, ...(status ? { status } : {}) },
      include: requestInclude,
      order: [['id', 'DESC']],
      distinct: true,
      ...pageOf({ page, pageSize }),
      transaction,
    }),
  findRequestForLetter: (id, transaction) =>
    HrLoanRequest.findByPk(id, {
      include: [
        { model: HrLoanPolicy, as: 'policy', required: false, include: [{ model: HrLoanOfferTemplate, as: 'offer_template', required: false }] },
        { model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name'], required: true },
      ],
      transaction,
    }),
  findGuarantors: (ids, organizationId, transaction) =>
    Employee.findAll({
      where: { id: { [Op.in]: ids }, is_active: 1, ...(organizationId ? { emp_doc_sponsor_id: organizationId } : {}) },
      attributes: ['id', 'code', 'employee_name'],
      transaction,
    }),
  searchGuarantors: (search, organizationId, excludeId, transaction) =>
    Employee.findAll({
      where: {
        is_active: 1,
        id: { [Op.ne]: excludeId },
        ...(organizationId ? { emp_doc_sponsor_id: organizationId } : {}),
        [Op.or]: [{ employee_name: { [Op.like]: like(search) } }, { code: { [Op.like]: like(search) } }],
      },
      attributes: ['id', 'code', 'employee_name'],
      order: [['employee_name', 'ASC']],
      limit: 20,
      transaction,
    }),

  createRepayments: (rows, transaction) => HrLoanRepayment.bulkCreate(rows as never[], { transaction }),
  listRepaymentsOfLoan: (loanId, transaction) => HrLoanRepayment.findAll({ where: { loan_request_id: loanId }, order: [['installment_no', 'ASC']], transaction }),
  findRepayment: (id, transaction) =>
    HrLoanRepayment.findByPk(id, {
      include: [{ model: HrLoanRequest, as: 'loan', required: true }],
      transaction,
    }),
  updateRepayment: (row, data, transaction) => row.update(data, { transaction }),
  listRepayments: ({ page, pageSize, search, month, status }, transaction) => {
    const where: WhereOptions[] = []
    if (month) where.push({ due_month: month })
    if (status) where.push({ status })
    if (search) {
      where.push({ [Op.or]: [{ '$employee.employee_name$': { [Op.like]: like(search) } }, { '$employee.code$': { [Op.like]: like(search) } }] })
    }
    return HrLoanRepayment.findAndCountAll({
      where: { [Op.and]: where },
      include: [
        { model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name'], required: true },
        { model: HrLoanRequest, as: 'loan', attributes: ['id', 'policy_id'], required: true, include: [{ model: HrLoanPolicy, as: 'policy', attributes: ['id', 'name'], required: false }] },
      ],
      order: [['due_month', 'ASC'], ['id', 'ASC']],
      distinct: true,
      ...pageOf({ page, pageSize }),
      transaction,
    })
  },
  listDueRepaymentsOfMonth: (month, transaction) =>
    HrLoanRepayment.findAll({
      where: { due_month: month, status: 'due' },
      include: [{ model: HrLoanRequest, as: 'loan', required: true, where: { status: 'booked' } }],
      order: [['id', 'ASC']],
      transaction,
    }),
  dueTotalsOfLoan: async (loanId, transaction) => {
    const row = (await HrLoanRepayment.findOne({
      attributes: [[fn('COUNT', col('id')), 'n'], [fn('COALESCE', fn('SUM', col('amount')), 0), 'amount']],
      where: { loan_request_id: loanId, status: 'due' },
      raw: true,
      transaction,
    })) as unknown as { n: string; amount: string } | null
    return { count: Number(row?.n ?? 0), amount: Number(row?.amount ?? 0) }
  },
  portfolioTotals: async (transaction) => {
    const row = (await HrLoanRequest.findOne({
      attributes: [
        [fn('COUNT', col('HrLoanRequest.id')), 'loans'],
        [fn('COALESCE', fn('SUM', col('HrLoanRequest.amount')), 0), 'amount'],
        [fn('COALESCE', fn('SUM', col('HrLoanRequest.interest_amount')), 0), 'interest'],
        [fn('COALESCE', fn('SUM', col('HrLoanRequest.outstanding_balance')), 0), 'outstanding'],
      ],
      where: { status: { [Op.in]: ['booked', 'completed'] } },
      raw: true,
      transaction,
    })) as unknown as Record<string, string> | null
    return { loans: Number(row?.loans ?? 0), amount: Number(row?.amount ?? 0), interest: Number(row?.interest ?? 0), outstanding: Number(row?.outstanding ?? 0) }
  },
  repaymentTotals: async (monthStart, transaction) => {
    const row = (await HrLoanRepayment.findOne({
      attributes: [
        [fn('COALESCE', fn('SUM', Sequelize.literal("CASE WHEN `HrLoanRepayment`.`status` = 'due' THEN `HrLoanRepayment`.`amount` ELSE 0 END")), 0), 'due_amount'],
        [fn('COALESCE', fn('SUM', Sequelize.literal("CASE WHEN `HrLoanRepayment`.`status` = 'paid' THEN `HrLoanRepayment`.`amount` ELSE 0 END")), 0), 'paid_amount'],
        [fn('COALESCE', fn('SUM', Sequelize.literal(`CASE WHEN \`HrLoanRepayment\`.\`status\` = 'due' AND \`HrLoanRepayment\`.\`due_month\` < ${(HrLoanRepayment.sequelize as Sequelize).escape(monthStart)} THEN \`HrLoanRepayment\`.\`amount\` ELSE 0 END`)), 0), 'overdue_amount'],
        [fn('COALESCE', fn('SUM', Sequelize.literal(`CASE WHEN \`HrLoanRepayment\`.\`status\` = 'due' AND \`HrLoanRepayment\`.\`due_month\` < ${(HrLoanRepayment.sequelize as Sequelize).escape(monthStart)} THEN 1 ELSE 0 END`)), 0), 'overdue_installments'],
      ],
      raw: true,
      transaction,
    })) as unknown as Record<string, string> | null
    return { due_amount: Number(row?.due_amount ?? 0), paid_amount: Number(row?.paid_amount ?? 0), overdue_amount: Number(row?.overdue_amount ?? 0), overdue_installments: Number(row?.overdue_installments ?? 0) }
  },
  disbursementsByMonth: async (from, to, transaction) => {
    const rows = (await HrLoanRequest.findAll({
      attributes: [
        [fn('DATE_FORMAT', col('HrLoanRequest.payment_date'), '%Y-%m'), 'month'],
        [fn('COUNT', col('HrLoanRequest.id')), 'loans'],
        [fn('SUM', col('HrLoanRequest.amount')), 'amount'],
      ],
      where: { status: { [Op.in]: ['booked', 'completed'] }, payment_date: { [Op.between]: [from, to] } },
      group: [fn('DATE_FORMAT', col('HrLoanRequest.payment_date'), '%Y-%m') as never],
      order: [[fn('DATE_FORMAT', col('HrLoanRequest.payment_date'), '%Y-%m'), 'ASC']],
      raw: true,
      transaction,
    })) as unknown as { month: string; loans: string; amount: string }[]
    return rows.map((r) => ({ month: r.month, loans: Number(r.loans), amount: Number(r.amount ?? 0) }))
  },
  collectionsByMonth: async (from, to, transaction) => {
    const rows = (await HrLoanRepayment.findAll({
      attributes: [
        'due_month',
        [fn('SUM', Sequelize.literal("CASE WHEN `HrLoanRepayment`.`status` = 'liquidated' THEN 0 ELSE 1 END")), 'installments'],
        [fn('SUM', Sequelize.literal("CASE WHEN `HrLoanRepayment`.`status` = 'paid' THEN 1 ELSE 0 END")), 'paid_installments'],
        [fn('SUM', Sequelize.literal("CASE WHEN `HrLoanRepayment`.`status` = 'liquidated' THEN 0 ELSE `HrLoanRepayment`.`amount` END")), 'expected'],
        [fn('SUM', Sequelize.literal("CASE WHEN `HrLoanRepayment`.`status` = 'paid' THEN `HrLoanRepayment`.`amount` ELSE 0 END")), 'collected'],
      ],
      where: { due_month: { [Op.between]: [from, to] } },
      group: ['due_month'],
      order: [['due_month', 'ASC']],
      raw: true,
      transaction,
    })) as unknown as { due_month: string; installments: string; paid_installments: string; expected: string; collected: string }[]
    return rows.map((r) => ({ month: r.due_month, installments: Number(r.installments), paid_installments: Number(r.paid_installments), expected: Number(r.expected ?? 0), collected: Number(r.collected ?? 0) }))
  },
  listBookedLoans: ({ page, pageSize, search, policy_id, paged }, transaction) => {
    const where: WhereOptions[] = [{ status: 'booked' }]
    if (policy_id) where.push({ policy_id })
    if (search) where.push({ [Op.or]: [{ '$employee.employee_name$': { [Op.like]: like(search) } }, { '$employee.code$': { [Op.like]: like(search) } }] })
    return HrLoanRequest.findAndCountAll({ where: { [Op.and]: where }, include: requestInclude, order: [['payment_date', 'DESC'], ['id', 'DESC']], distinct: true, ...(paged ? pageOf({ page, pageSize }) : { limit: 5000 }), transaction })
  },
  installmentStatsOfLoans: async (loanIds, transaction) => {
    if (!loanIds.length) return []
    const rows = (await HrLoanRepayment.findAll({
      attributes: [
        'loan_request_id',
        [fn('SUM', Sequelize.literal("CASE WHEN `HrLoanRepayment`.`status` = 'paid' THEN 1 ELSE 0 END")), 'paid'],
        [fn('SUM', Sequelize.literal("CASE WHEN `HrLoanRepayment`.`status` = 'due' THEN 1 ELSE 0 END")), 'due'],
        [fn('MIN', Sequelize.literal("CASE WHEN `HrLoanRepayment`.`status` = 'due' THEN `HrLoanRepayment`.`due_month` END")), 'next_due_month'],
        [fn('MAX', col('HrLoanRepayment.paid_on')), 'last_paid_on'],
      ],
      where: { loan_request_id: { [Op.in]: loanIds } },
      group: ['loan_request_id'],
      raw: true,
      transaction,
    })) as unknown as { loan_request_id: number; paid: string; due: string; next_due_month: string | null; last_paid_on: string | null }[]
    return rows.map((r): TLoanInstallmentStats => ({ loan_request_id: r.loan_request_id, paid: Number(r.paid), due: Number(r.due), next_due_month: r.next_due_month, last_paid_on: r.last_paid_on }))
  },
  listOverdueInstallments: (monthStart, transaction) =>
    HrLoanRepayment.findAll({
      where: { status: 'due', due_month: { [Op.lt]: monthStart } },
      include: [
        { model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name'], required: true },
        { model: HrLoanRequest, as: 'loan', required: true, where: { status: 'booked' }, include: [{ model: HrLoanPolicy, as: 'policy', attributes: ['id', 'name'], required: false }] },
      ],
      order: [['due_month', 'ASC']],
      limit: 5000,
      transaction,
    }),
  requestTotalsByStatus: async (transaction) => {
    const rows = (await HrLoanRequest.findAll({ attributes: ['status', [fn('COUNT', col('HrLoanRequest.id')), 'n'], [fn('SUM', col('HrLoanRequest.amount')), 'amount']], group: ['status'], raw: true, transaction })) as unknown as { status: string; n: string; amount: string | null }[]
    return rows.map((r): TLoanStatusTotal => ({ status: r.status, n: Number(r.n), amount: Number(r.amount ?? 0) }))
  },
  requestTotalsByPolicy: async (transaction) => {
    const rows = (await HrLoanRequest.findAll({
      attributes: ['policy_id', [fn('COUNT', col('HrLoanRequest.id')), 'requests'], [fn('SUM', col('HrLoanRequest.amount')), 'amount']],
      include: [{ model: HrLoanPolicy, as: 'policy', attributes: ['name'], required: false }],
      group: ['policy_id', 'policy.id'],
      raw: true,
      transaction,
    })) as unknown as { 'policy.name': string | null; requests: string; amount: string | null }[]
    return rows.map((r): TLoanPolicyTotal => ({ name: r['policy.name'], requests: Number(r.requests), amount: Number(r.amount ?? 0) }))
  },
  countAwaitingOffer: (transaction) => HrLoanRequest.count({ where: { status: 'approved', offer_status: 'pending' }, transaction }),
}
