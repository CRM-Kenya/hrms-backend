import { Transaction } from 'sequelize'
import { MySqlEmployeeRepoPort } from '@/application/port/mysql/mySqlEmployeeReferenceRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { ServiceLineDepartment } from '@/infrastructure/orm/sqlize/models/ServiceLineDepartment'
import { ServiceLineIncharge } from '@/infrastructure/orm/sqlize/models/ServiceLineIncharge'
import { DepartmentEmployees } from '@/infrastructure/orm/sqlize/models/DepartmentEmployees'

/** Reads the CRM employee reference models (tables owned by crm-api). */
export const MySqlEmployeeRepository: MySqlEmployeeRepoPort<Transaction> = {
  getEmployeeName: async (id, transaction) =>
    Employee.findOne({
      where: { id },
      attributes: [
        'employee_name',
        'emp_designation_id',
        'emp_department_id',
        'emp_direct_supervisor_name_id',
        'emp_comm_business_email',
      ],
      transaction,
    }),
  getEmployeeDepartmentHead: async (department_id, transaction) => {
    const serviceLines = await ServiceLineDepartment.findAll({
      where: { department_id },
      attributes: ['service_line_id'],
      transaction,
    })
    const servicelineIds = serviceLines.map((s) => s.service_line_id)
    return ServiceLineIncharge.findAll({
      where: { service_line_id: servicelineIds },
      attributes: ['incharge_id'],
      transaction,
    })
  },
  getEmployeeDepartmentIncharge: async (department_id, transaction) =>
    DepartmentEmployees.findAll({ where: { department_id }, attributes: ['employee_id'], transaction }),
}
