import { Op, Sequelize, Transaction, WhereOptions } from 'sequelize'
import {
  PutApiV1EmpPayrollIdBody,
  PostApiV1EmpPayrollBodyDeductionsItem,
  PutApiV1EmpPayrollBulkEditBody,
} from '@/domain/types/models/api.schemas'
import { MySqlEmpPayRollRepoPort } from '@/application/port/mysql/mySqlEmpPayRollRepoPort'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import { Employee } from '../../sqlize/models/Employee'
import { Allowance } from '../../sqlize/models/Allowance'
import { Department } from '../../sqlize/models/Department'
import { Designation } from '../../sqlize/models/Designation'
import { Employee_Salary_Details } from '../../sqlize/models/Employee_Salary_Details'
import { MCity } from '../../sqlize/models/MCity'
import { MCountries } from '../../sqlize/models/MCountries'
import { MState } from '../../sqlize/models/MState'
import { Organization } from '../../sqlize/models/Organization'
import { Organization_Bank_Details } from '../../sqlize/models/Organization_Bank_Details'
import { EmployeeBankDetails } from '../../sqlize/models/EmployeeBankDetails'
import { MBanks } from '../../sqlize/models/MBanks'
import { payrollEmployeeJoinDateWhereClause } from '@/application/utils/common/payrollEmployeeWhere'

export const MySqlEmpPayRollRepository: MySqlEmpPayRollRepoPort<Transaction> = {
  createMany: async (
    inputs: (PostApiV1EmpPayrollBodyDeductionsItem & { created_by?: number })[],
    transaction: Transaction,
  ) => {
    // one insert for the whole payroll instead of one round trip per employee
    await EmpPayRoll.bulkCreate(
      inputs.map((input) => ({ ...input })),
      { transaction },
    )
  },
  create: async (
    input: PostApiV1EmpPayrollBodyDeductionsItem & { created_by?: number },
    transaction: Transaction,
  ) => {
    await EmpPayRoll.create(
      {
        ...input,
      },
      { transaction },
    )
  },
  edit: async (
    id: number,
    input: PutApiV1EmpPayrollIdBody,
    transaction: Transaction,
  ) => {
    const deduction = await EmpPayRoll.findOne({ where: { id } })
    if (deduction)
      await EmpPayRoll.update({ ...input }, { where: { id }, transaction })
  },

  list: async (options: {}) => {
    const deduction = await EmpPayRoll.findAndCountAll(options)
    return deduction
  },

  getAll: async (
    startDate: string,
    endDate: string,
    transaction: Transaction,
    isActive?: number | null,
  ) => {
    const wherePayroll: WhereOptions<Employee> = {
      [Op.and]: [
        { code: { [Op.notLike]: 'F%' } },
        { code: { [Op.notLike]: 'SEG%' } },
        payrollEmployeeJoinDateWhereClause(startDate, endDate),
        ...(isActive !== undefined &&
        isActive !== null &&
        !Number.isNaN(isActive)
          ? [{ is_active: isActive }]
          : []),
      ],
    }
    return Employee.findAll({
      attributes: [
        'id',
        'code',
        'employee_name',
        'emp_comm_business_email',
        'emp_designation_id',
        'emp_department_id',
      ],
      include: [
        {
          model: Designation,
          as: 'empDesignation',
          attributes: ['id', 'name'],
          required: false,
        },
        {
          model: Department,
          as: 'empDepartment',
          attributes: ['id', 'name'],
          required: false,
        },
      ],
      where: wherePayroll,
      order: [['employee_name', 'ASC']],
      transaction,
    })
  },

  getSinglePayRolls: async (id: number, transaction: Transaction) => {
    const data = await EmpPayRoll.findByPk(id, {
      include: {
        model: Employee,
        attributes: [
          'id',
          'employee_name',
          'code',
          'emp_join_date',
          'emp_designation_id',
          'emp_department_id',
          'emp_doc_sponsor_id',
          'emp_payment_method',
          'emp_basic_salary',
          'kra_pin',
          'national_id',
          'shif',
          'pension_number',
          'mhasibu_sacco',
          'nssf',
        ],
        as: 'employee',
        include: [
          {
            model: Designation,
            as: 'empDesignation',
            attributes: ['id', 'name'],
          },
          {
            model: Department,
            as: 'empDepartment',
            attributes: ['id', 'name'],
          },
          {
            model: Organization,
            as: 'empOrganization',
            attributes: { exclude: ['created_at'] },
            include: [
              {
                model: Organization_Bank_Details,
                attributes: { exclude: ['organization_id'] },
              },
              {
                model: MCity,
                attributes: ['id', 'name'],
              },
              {
                model: MState,
                attributes: ['id', 'name'],
              },
              {
                model: MCountries,
                attributes: ['id', 'name', 'std_code'],
              },
            ],
          },
          {
            model: Employee_Salary_Details,
            as: 'salaryDetails',
            attributes: ['id', 'amount', 'allowance_id'],
            include: [
              {
                model: Allowance,
                as: 'allowance',
                attributes: ['id', 'allowance', 'base_price'],
              },
            ],
          },
          {
            model: EmployeeBankDetails,
            as: 'bankDetails',
            attributes: ['id', 'account_no', 'bank_branch', 'bank_branch_code'],
            include: [
              {
                model: MBanks,
                as: 'banks',
                attributes: ['id', 'name', 'code', 'swift_code'],
              },
            ],
          },
        ],
      },
      transaction,
    })
    return data!
  },
  bulkUpdateStatus: async (
    input: PutApiV1EmpPayrollBulkEditBody,
    transaction: Transaction,
  ) => {
    await EmpPayRoll.update(
      { ...input },
      {
        where: { id: { [Op.in]: input.ids } },
        transaction,
      },
    )
  },

  getRunSinglePayRoll: async (
    effective_month: string,
    include,
    transaction: Transaction,
  ) => {
    const data = await EmpPayRoll.findOne({
      where: { effective_month },
      include,
      transaction,
    })
    return data!
  },

  getUserPayRolls: async (
    emp_id: number,
    include,
    transaction: Transaction,
    start_date: string,
    end_date: string,
  ) => {
    const startDay = `${start_date} 00:00:00`
    const endDay = `${end_date} 23:59:59`

    const modules = await EmpPayRoll.findAll({
      where: {
        employee_id: emp_id,
        created_at: {
          [Op.between]: [startDay, endDay],
        },
      },
      include,
      transaction,
    })

    return modules!
  },
  getEmployeePayslips: async (employeeId: number, year: number | undefined, transaction: Transaction) =>
    EmpPayRoll.findAll({
      attributes: [
        'id',
        'effective_month',
        'currency_id',
        'gross_salary',
        'gross_taxable',
        'emp_paye',
        'tax_relief',
        'emp_nssf',
        'emp_shif',
        'emp_housig',
        'emp_pension',
        'emp_total_deduction',
        'net_salary',
        'created_at',
      ],
      where: {
        employee_id: employeeId,
        payroll_run: 1,
        // effective_month is stored as MMM-YYYY (e.g. Apr-2026)
        ...(year ? { effective_month: { [Op.like]: `%-${year}` } } : {}),
      },
      order: [['id', 'DESC']],
      transaction,
    }),
  getAllEmployeesPayRolls: async (
    payroll_month: string,
    transaction: Transaction,
  ) => {
    const data = await EmpPayRoll.findAll({
      attributes: ['id', 'employee_id'],
      where: { effective_month: payroll_month },
      transaction,
    })
    return data
  },
}
