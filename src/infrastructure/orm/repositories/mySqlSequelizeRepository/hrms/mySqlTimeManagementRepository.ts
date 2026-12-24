import { Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlTimeManagementRepoPort } from '@/application/port/mysql/hrms/mySqlTimeManagementRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrAttendance } from '@/infrastructure/orm/sqlize/models/HrAttendance'
import { HrShift } from '@/infrastructure/orm/sqlize/models/HrShift'
import { HrShiftAssignment } from '@/infrastructure/orm/sqlize/models/HrShiftAssignment'
import { HrTimeRequest } from '@/infrastructure/orm/sqlize/models/HrTimeRequest'

const withShift = [{ model: HrShift, as: 'shift' }]

export const MySqlTimeManagementRepository: mySqlTimeManagementRepoPort<Transaction> = {
  findAttendanceInRange: (employeeId, from, to, transaction) =>
    HrAttendance.findAll({ where: { employee_id: employeeId, work_date: { [Op.between]: [from, to] } }, order: [['work_date', 'DESC']], transaction }),

  findAttendanceOn: (employeeId, date, transaction) => HrAttendance.findOne({ where: { employee_id: employeeId, work_date: date }, transaction }),

  createAttendance: (data, transaction) => HrAttendance.create(data as never, { transaction }),

  updateAttendance: async (record, data, transaction) => {
    await record.update(data, { transaction })
  },

  listAttendance: (filter, paging, transaction) => {
    const and: WhereOptions[] = [{ work_date: { [Op.between]: [filter.from, filter.to] } }]
    if (filter.employeeId) and.push({ employee_id: filter.employeeId })
    if (filter.status) and.push({ status: filter.status })
    return HrAttendance.findAndCountAll({
      where: { [Op.and]: and },
      order: [['work_date', 'DESC'], ['id', 'DESC']],
      offset: (paging.page - 1) * paging.pageSize,
      limit: paging.pageSize,
      transaction,
    })
  },

  findAttendanceOfDay: (date, transaction) =>
    HrAttendance.findAll({ where: { work_date: date }, attributes: ['employee_id', 'status', 'clock_in', 'clock_out'], transaction }) as unknown as ReturnType<
      typeof MySqlTimeManagementRepository.findAttendanceOfDay
    >,

  findAssignmentOn: (employeeId, date, transaction) => HrShiftAssignment.findOne({ where: { employee_id: employeeId, work_date: date }, include: withShift, transaction }),

  findAssignmentsInRange: (employeeId, from, to, transaction) =>
    HrShiftAssignment.findAll({ where: { employee_id: employeeId, work_date: { [Op.between]: [from, to] } }, include: withShift, order: [['work_date', 'ASC']], transaction }),

  listAssignments: (filter, paging, transaction) => {
    const and: WhereOptions[] = [{ work_date: { [Op.between]: [filter.from, filter.to] } }]
    if (filter.employeeId) and.push({ employee_id: filter.employeeId })
    if (filter.shiftId) and.push({ shift_id: filter.shiftId })
    return HrShiftAssignment.findAndCountAll({
      where: { [Op.and]: and },
      include: withShift,
      order: [['work_date', 'ASC'], ['id', 'ASC']],
      offset: (paging.page - 1) * paging.pageSize,
      limit: paging.pageSize,
      transaction,
    })
  },

  countAssignmentsOn: (date, transaction) => HrShiftAssignment.count({ where: { work_date: date }, transaction }),

  countAssignmentsOfShiftFrom: (shiftId, from, transaction) => HrShiftAssignment.count({ where: { shift_id: shiftId, work_date: { [Op.gte]: from } }, transaction }),

  deleteAssignmentsOfShift: async (shiftId, transaction) => {
    await HrShiftAssignment.destroy({ where: { shift_id: shiftId }, transaction })
  },

  replaceAssignments: async (employeeIds, days, shiftId, actorId, transaction) => {
    await HrShiftAssignment.destroy({ where: { employee_id: { [Op.in]: employeeIds }, work_date: { [Op.in]: days } }, transaction })
    await HrShiftAssignment.bulkCreate(
      employeeIds.flatMap((employee_id) => days.map((work_date) => ({ employee_id, work_date, shift_id: shiftId, created_by: actorId }))) as never[],
      { transaction },
    )
  },

  clearAssignments: (employeeIds, days, transaction) => HrShiftAssignment.destroy({ where: { employee_id: { [Op.in]: employeeIds }, work_date: { [Op.in]: days } }, transaction }),

  listShifts: (transaction) => HrShift.findAll({ order: [['name', 'ASC']], transaction }),

  findShift: (id, transaction) => HrShift.findByPk(id, { transaction }),

  findActiveShift: (id, transaction) => HrShift.findOne({ where: { id, is_active: 1 }, transaction }),

  findShiftNames: async (organizationId, exceptId, transaction) => {
    const rows = await HrShift.findAll({ where: { ...(exceptId ? { id: { [Op.ne]: exceptId } } : {}), organization_id: organizationId }, attributes: ['name'], transaction })
    return rows.map((row) => row.name)
  },

  createShift: (data, transaction) => HrShift.create(data as never, { transaction }),

  updateShift: async (shift, data, transaction) => {
    await shift.update(data, { transaction })
  },

  deleteShift: async (shift, transaction) => {
    await shift.destroy({ transaction })
  },

  countActiveShifts: (transaction) => HrShift.count({ where: { is_active: 1 }, transaction }),

  findEmployee: (id, transaction) =>
    Employee.findByPk(id, { attributes: ['id', 'is_active', 'emp_direct_supervisor_name_id'], transaction }) as unknown as ReturnType<typeof MySqlTimeManagementRepository.findEmployee>,

  countActiveEmployees: (ids, organizationId, transaction) =>
    Employee.count({ where: { id: { [Op.in]: ids }, is_active: 1, ...(organizationId ? { emp_doc_sponsor_id: organizationId } : {}) }, transaction }),

  findRequestsOf: (employeeId, transaction) => HrTimeRequest.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], transaction }),

  findRequestsFor: (approverId, transaction) => HrTimeRequest.findAll({ where: { approver_id: approverId }, order: [['id', 'DESC']], transaction }),

  findRequestOf: (id, employeeId, transaction) => HrTimeRequest.findOne({ where: { id, employee_id: employeeId }, transaction }),

  findRequestFor: (id, approverId, transaction) => HrTimeRequest.findOne({ where: { id, approver_id: approverId }, transaction }),

  countPendingRequest: (employeeId, type, date, transaction) =>
    HrTimeRequest.count({ where: { employee_id: employeeId, request_type: type, request_date: date, status: 'pending' }, transaction }),

  createRequest: (data, transaction) => HrTimeRequest.create(data as never, { transaction }),

  updateRequest: async (request, data, transaction) => {
    await request.update(data, { transaction })
  },

  countPendingRequests: (transaction) => HrTimeRequest.count({ where: { status: 'pending' }, transaction }),
}
