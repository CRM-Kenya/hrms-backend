import { Op, Transaction } from 'sequelize'
import { mySqlEmployeeGroupRepoPort, TGroupRow } from '@/application/port/mysql/hrms/mySqlEmployeeGroupRepoPort'
import { MEmployeeGroup } from '@/infrastructure/orm/sqlize/models/MEmployeeGroup'
import { EmployeeGroupMember } from '@/infrastructure/orm/sqlize/models/EmployeeGroupMember'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'

const toRow = (group: MEmployeeGroup, memberIds: number[]): TGroupRow => ({
  id: group.id,
  name: group.name,
  description: group.description,
  group_type: group.group_type,
  department_id: group.department_id,
  department: group.department?.name ?? null,
  supervisor_id: group.supervisor_id,
  supervisor: group.supervisor?.employee_name ?? null,
  group_leader_id: group.group_leader_id,
  group_leader: group.group_leader?.employee_name ?? null,
  is_active: Number(group.is_active),
  created_at: group.created_at ? new Date(group.created_at).toISOString() : null,
  employee_ids: memberIds,
})

const include = [
  { model: Department, as: 'department', attributes: ['id', 'name'] },
  { model: Employee, as: 'supervisor', attributes: ['id', 'employee_name'] },
  { model: Employee, as: 'group_leader', attributes: ['id', 'employee_name'] },
]

const memberMap = async (groupIds: number[], transaction: Transaction) => {
  const rows = groupIds.length
    ? await EmployeeGroupMember.findAll({ where: { group_id: { [Op.in]: groupIds }, is_active: 1 }, attributes: ['group_id', 'employee_id'], raw: true, transaction })
    : []
  const map = new Map<number, number[]>()
  for (const r of rows) map.set(r.group_id, [...(map.get(r.group_id) ?? []), r.employee_id])
  return map
}

const saveMembers = async (groupId: number, ids: number[], userId: number | undefined, transaction: Transaction) => {
  await EmployeeGroupMember.destroy({ where: { group_id: groupId }, transaction })
  if (ids.length) {
    await EmployeeGroupMember.bulkCreate(
      ids.map((employee_id) => ({ group_id: groupId, employee_id, is_active: 1, created_by: userId ?? null })) as never,
      { transaction },
    )
  }
}

export const MySqlEmployeeGroupRepository: mySqlEmployeeGroupRepoPort<Transaction> = {
  list: async ({ search, group_type, page, pageSize }, transaction) => {
    const where: Record<string, unknown> = {}
    if (search) where.name = { [Op.like]: `%${search}%` }
    if (group_type) where.group_type = group_type
    const { rows, count } = await MEmployeeGroup.findAndCountAll({
      where,
      include,
      order: [['id', 'DESC']],
      limit: pageSize,
      offset: (page - 1) * pageSize,
      distinct: true,
      transaction,
    })
    const members = await memberMap(rows.map((r) => r.id), transaction)
    return { rows: rows.map((g) => toRow(g, members.get(g.id) ?? [])), count }
  },

  getSingle: async (id, transaction) => {
    const group = await MEmployeeGroup.findByPk(id, { include, transaction })
    if (!group) return null
    return toRow(group, (await memberMap([id], transaction)).get(id) ?? [])
  },

  members: async (id, transaction) => {
    const rows = await EmployeeGroupMember.findAll({ where: { group_id: id, is_active: 1 }, attributes: ['employee_id'], raw: true, transaction })
    if (!rows.length) return []
    const employees = await Employee.findAll({
      where: { id: { [Op.in]: rows.map((r) => r.employee_id) } },
      attributes: ['id', 'code', 'employee_name'],
      include: [
        { model: Designation, as: 'empDesignation', attributes: ['name'] },
        { model: Department, as: 'empDepartment', attributes: ['name'] },
      ],
      order: [['employee_name', 'ASC']],
      transaction,
    })
    return employees.map((e) => ({
      id: e.id,
      code: e.code,
      employee_name: e.employee_name,
      designation: e.empDesignation?.name ?? null,
      department: e.empDepartment?.name ?? null,
    }))
  },

  findByName: async (name, transaction, excludeId) =>
    Boolean(await MEmployeeGroup.count({ where: { name, ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}) }, transaction })),

  create: async (input, memberIds, userId, transaction) => {
    const group = await MEmployeeGroup.create({ ...input, is_active: input.is_active ?? 1, created_by: userId } as never, { transaction })
    await saveMembers(group.id, memberIds, userId, transaction)
    return group.id
  },

  edit: async (id, input, memberIds, userId, transaction) => {
    await MEmployeeGroup.update({ ...input, updated_by: userId }, { where: { id }, transaction })
    if (memberIds) await saveMembers(id, memberIds, userId, transaction)
  },

  delete: async (id, transaction) => {
    await EmployeeGroupMember.destroy({ where: { group_id: id }, transaction })
    await MEmployeeGroup.destroy({ where: { id }, transaction })
  },

  usageCount: (id, transaction) => HrAudienceTarget.count({ where: { target_type: 'employee_group', target_id: id }, transaction }),

  activeEmployeeIds: async (ids, transaction) => {
    if (!ids.length) return []
    const rows = await Employee.findAll({ where: { id: { [Op.in]: ids }, is_active: 1 }, attributes: ['id'], raw: true, transaction })
    return rows.map((r) => r.id)
  },

  departmentExists: async (id, transaction) => Boolean(await Department.count({ where: { id }, transaction })),
}
