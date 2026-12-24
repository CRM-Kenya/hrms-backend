import { Op, Transaction } from 'sequelize'
import { mySqlAnnouncementParticipantRepoPort } from '@/application/port/mysql/hrms/mySqlAnnouncementParticipantRepoPort'
import {
  PostApiV1HrmsAnnouncementsBodyParticipantsItem,
  PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType,
} from '@/domain/types/models/api.schemas'
import { AnnouncementParticipant } from '@/infrastructure/orm/sqlize/models/AnnouncementParticipant'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { MEmployeeGroup } from '@/infrastructure/orm/sqlize/models/MEmployeeGroup'
import { EmployeeGroupMember } from '@/infrastructure/orm/sqlize/models/EmployeeGroupMember'

const referenceSources = {
  employee: { model: Employee, nameColumn: 'employee_name' },
  department: { model: Department, nameColumn: 'name' },
  location: { model: MOffices, nameColumn: 'name' },
  region: { model: MState, nameColumn: 'name' },
  group: { model: MEmployeeGroup, nameColumn: 'name' },
}

export const MySqlAnnouncementParticipantRepository: mySqlAnnouncementParticipantRepoPort<Transaction> = {
  listByAnnouncement: async (announcementId: number, transaction: Transaction) => {
    return AnnouncementParticipant.findAll({
      where: { announcement_id: announcementId },
      attributes: ['id', 'announcement_id', 'filter_type', 'reference_id'],
      order: [
        ['filter_type', 'ASC'],
        ['reference_id', 'ASC'],
      ],
      transaction,
    })
  },

  replace: async (
    announcementId: number,
    participants: PostApiV1HrmsAnnouncementsBodyParticipantsItem[],
    createdBy: number | undefined,
    transaction: Transaction,
  ) => {
    await AnnouncementParticipant.destroy({ where: { announcement_id: announcementId }, transaction })
    if (!participants.length) return
    await AnnouncementParticipant.bulkCreate(
      participants.map((p) => ({
        announcement_id: announcementId,
        filter_type: p.filter_type,
        reference_id: p.reference_id,
        created_by: createdBy,
      })),
      { transaction },
    )
  },

  findAudienceEmployeeIds: async (audienceType: string, participants: { filter_type: string; reference_id: number }[], transaction: Transaction) => {
    const active = { is_active: 1 }
    if (audienceType !== 'category') {
      return (await Employee.findAll({ where: active, attributes: ['id'], raw: true, transaction })).map((e) => e.id)
    }
    const idsOf = (type: string) => participants.filter((p) => p.filter_type === type).map((p) => p.reference_id)
    const found = new Set<number>(idsOf('employee'))
    const add = (rows: { id: number }[]) => rows.forEach((r) => found.add(r.id))
    if (idsOf('department').length) add(await Employee.findAll({ where: { ...active, emp_department_id: idsOf('department') }, attributes: ['id'], raw: true, transaction }))
    if (idsOf('location').length) add(await Employee.findAll({ where: { ...active, office_id: idsOf('location') }, attributes: ['id'], raw: true, transaction }))
    if (idsOf('region').length) {
      const offices = await MOffices.findAll({ where: { state_id: idsOf('region') }, attributes: ['id'], raw: true, transaction })
      if (offices.length) add(await Employee.findAll({ where: { ...active, office_id: offices.map((o) => o.id) }, attributes: ['id'], raw: true, transaction }))
    }
    if (idsOf('group').length) {
      const members = await EmployeeGroupMember.findAll({ where: { group_id: idsOf('group'), is_active: 1 }, attributes: ['employee_id'], raw: true, transaction })
      if (members.length) add(await Employee.findAll({ where: { ...active, id: members.map((m) => m.employee_id) }, attributes: ['id'], raw: true, transaction }))
    }
    return [...found]
  },

  findAnnouncementIdsForEmployee: async (employeeId: number, transaction: Transaction) => {
    const employee = await Employee.findByPk(employeeId, {
      attributes: ['id', 'emp_department_id', 'office_id'],
      include: [{ model: MOffices, as: 'office', attributes: ['id', 'state_id'] }],
      transaction,
    })
    if (!employee) return []
    const groups = await EmployeeGroupMember.findAll({
      where: { employee_id: employeeId, is_active: 1 },
      attributes: ['group_id'],
      raw: true,
      transaction,
    })
    // region is the state of the employee's office
    const matches = [
      { filter_type: 'employee', reference_id: employee.id },
      { filter_type: 'department', reference_id: employee.emp_department_id },
      { filter_type: 'location', reference_id: employee.office_id },
      { filter_type: 'region', reference_id: employee.office?.state_id },
      ...groups.map((g) => ({ filter_type: 'group', reference_id: g.group_id })),
    ].filter((m) => m.reference_id)
    const rows = await AnnouncementParticipant.findAll({
      where: { [Op.or]: matches },
      attributes: ['announcement_id'],
      raw: true,
      transaction,
    })
    return [...new Set(rows.map((r) => r.announcement_id))]
  },

  findReferences: async (filterType: PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType, referenceIds: number[], transaction: Transaction) => {
    const { model, nameColumn } = referenceSources[filterType]
    const rows = await (model as unknown as {
      findAll: (options: object) => Promise<{ id: number; name: string }[]>
    }).findAll({
      where: { id: { [Op.in]: referenceIds } },
      attributes: ['id', [nameColumn, 'name']],
      raw: true,
      transaction,
    })
    return rows.map((r) => ({ id: r.id, name: r.name }))
  },
}
