import { Op, Transaction } from 'sequelize'
import { mySqlWorkDayRepoPort } from '@/application/port/mysql/hrms/mySqlWorkDayRepoPort'
import { HrWorkDay } from '@/infrastructure/orm/sqlize/models/HrWorkDay'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'

export const MySqlWorkDayRepository: mySqlWorkDayRepoPort<Transaction> = {
  listTargets: async (type, transaction) => {
    const rows =
      type === 'department'
        ? await Department.findAll({ where: { is_active: 1 }, attributes: ['id', 'name'], order: [['name', 'ASC']], raw: true, transaction })
        : await Designation.findAll({ where: { is_active: 1 }, attributes: ['id', 'name'], order: [['name', 'ASC']], raw: true, transaction })
    return rows.map((r) => ({ id: Number(r.id), name: String(r.name) }))
  },
  listRows: (type, organizationId, transaction) =>
    HrWorkDay.findAll({ where: { target_type: type, organization_id: organizationId ? { [Op.or]: [organizationId, null] } : null }, transaction }),
  upsert: async (type, targetId, organizationId, days, employeeId, transaction) => {
    const existing = await HrWorkDay.findOne({ where: { target_type: type, target_id: targetId, organization_id: organizationId }, transaction })
    if (existing) await existing.update({ ...days, updated_by: employeeId }, { transaction })
    else await HrWorkDay.create({ target_type: type, target_id: targetId, organization_id: organizationId, ...days, created_by: employeeId } as never, { transaction })
  },
}
