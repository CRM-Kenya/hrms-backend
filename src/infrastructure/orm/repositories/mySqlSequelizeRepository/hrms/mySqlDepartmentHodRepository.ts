import { Op, Transaction } from 'sequelize'
import { mySqlDepartmentHodRepoPort } from '@/application/port/mysql/hrms/mySqlDepartmentHodRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { DepartmentEmployees } from '@/infrastructure/orm/sqlize/models/DepartmentEmployees'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const MySqlDepartmentHodRepository: mySqlDepartmentHodRepoPort<Transaction> = {
  departments: (transaction) => Department.findAll({ attributes: ['id', 'name', 'hod_employee_id'], order: [['name', 'ASC']], raw: true, transaction }) as never,
  memberLinks: (transaction) => DepartmentEmployees.findAll({ attributes: ['department_id', 'employee_id'], raw: true, transaction }) as never,
  activeEmployees: (ids, transaction) => Employee.findAll({ where: { is_active: 1, id: { [Op.in]: ids } }, attributes: ['id', 'code', 'employee_name'], raw: true, transaction }) as never,
  departmentExists: async (id, transaction) => Boolean(await Department.findByPk(id, { attributes: ['id'], transaction })),
  isMember: async (departmentId, employeeId, transaction) => Boolean(await DepartmentEmployees.findOne({ where: { department_id: departmentId, employee_id: employeeId }, transaction })),
  isActiveEmployee: async (employeeId, transaction) => Boolean(await Employee.findOne({ where: { id: employeeId, is_active: 1 }, attributes: ['id'], transaction })),
  setHod: async (departmentId, employeeId, transaction) => {
    await Department.update({ hod_employee_id: employeeId }, { where: { id: departmentId }, transaction })
  },
}
