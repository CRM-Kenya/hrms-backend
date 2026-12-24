import { Op, Transaction } from 'sequelize'
import { mySqlAttendanceReportRepoPort } from '@/application/port/mysql/hrms/mySqlAttendanceReportRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrAttendance } from '@/infrastructure/orm/sqlize/models/HrAttendance'
import { HrShiftAssignment } from '@/infrastructure/orm/sqlize/models/HrShiftAssignment'

export const MySqlAttendanceReportRepository: mySqlAttendanceReportRepoPort<Transaction> = {
  findRosterDays: (from, to, employeeId, transaction) =>
    HrShiftAssignment.findAll({
      where: { work_date: { [Op.between]: [from, to] }, ...(employeeId ? { employee_id: employeeId } : {}) },
      attributes: ['employee_id', 'work_date'],
      raw: true,
      transaction,
    }) as unknown as ReturnType<typeof MySqlAttendanceReportRepository.findRosterDays>,

  findAttendanceDays: (from, to, employeeId, transaction) =>
    HrAttendance.findAll({
      where: { work_date: { [Op.between]: [from, to] }, ...(employeeId ? { employee_id: employeeId } : {}) },
      attributes: ['employee_id', 'work_date', 'status', 'worked_minutes'],
      raw: true,
      transaction,
    }) as unknown as ReturnType<typeof MySqlAttendanceReportRepository.findAttendanceDays>,

  findDepartmentsOf: async (employeeIds, transaction) => {
    if (!employeeIds.length) return []
    return Employee.findAll({ where: { id: { [Op.in]: employeeIds } }, attributes: ['id', 'emp_department_id'], raw: true, transaction }) as unknown as ReturnType<typeof MySqlAttendanceReportRepository.findDepartmentsOf>
  },
}
