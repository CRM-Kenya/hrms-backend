import { FindAndCountOptions, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlAssignAdminHrmsAccessRepoPort } from '@/application/port/mysql/hrms/mySqlAssignAdminHrmsAccessRepoPort'
import {
  PostApiV1HrmsAdminAccessBody,
  PutApiV1HrmsAdminAccessIdBody,
} from '@/domain/types/models/api.schemas'
import { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

export const MySqlAssignAdminHrmsAccessRepository: mySqlAssignAdminHrmsAccessRepoPort<Transaction> = {
  create: async (input: PostApiV1HrmsAdminAccessBody, transaction: Transaction) => {
    return AssignAdminHrmsAccess.create({ ...input }, { transaction })
  },

  edit: async (id: number, input: PutApiV1HrmsAdminAccessIdBody, transaction: Transaction) => {
    await AssignAdminHrmsAccess.update({ ...input }, { where: { id }, transaction })
  },

  list: async (options: FindAndCountOptions) => {
    return AssignAdminHrmsAccess.findAndCountAll(options)
  },

  getSingle: async (id: number, include, transaction: Transaction) => {
    return AssignAdminHrmsAccess.findByPk(id, { include, transaction })
  },

  findByEmployeeAndRole: async (
    employeeId: number,
    rolesId: number,
    transaction: Transaction,
    excludeId?: number,
    organizationId: number | null = null,
  ) => {
    const base = { employee_id: employeeId, roles_id: rolesId, organization_id: organizationId }
    const where: WhereOptions<AssignAdminHrmsAccess> = excludeId ? { ...base, id: { [Op.ne]: excludeId } } : base
    return AssignAdminHrmsAccess.findOne({ where, transaction })
  },

  listByEmployee: async (employeeId: number, include, transaction: Transaction) => {
    return AssignAdminHrmsAccess.findAll({
      where: { employee_id: employeeId },
      attributes: ['id', 'employee_id', 'organization_id', 'roles_id'],
      include,
      transaction,
    })
  },

  countByRole: async (rolesId: number, transaction: Transaction) => {
    return AssignAdminHrmsAccess.count({ where: { roles_id: rolesId }, transaction })
  },

  delete: async (id: number, transaction: Transaction) => {
    return AssignAdminHrmsAccess.destroy({ where: { id }, transaction })
  },

  listAllWithDetails: async (transaction: Transaction) =>
    AssignAdminHrmsAccess.findAll({
      attributes: ['id', 'employee_id', 'organization_id', 'roles_id'],
      include: [
        { model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name', 'emp_comm_business_email', 'is_active'] },
        { model: MHrmsRoles, as: 'role', attributes: ['id', 'name'] },
        { model: Organization, as: 'organization', attributes: ['id', 'name'] },
      ],
      transaction,
    }),

  replaceForEmployee: async (employeeId, rows, actorId, transaction: Transaction) => {
    await AssignAdminHrmsAccess.destroy({ where: { employee_id: employeeId }, transaction })
    if (!rows.length) return
    await AssignAdminHrmsAccess.bulkCreate(
      rows.map((row) => ({ employee_id: employeeId, organization_id: row.organization_id, roles_id: row.roles_id, created_by: actorId })),
      { transaction },
    )
  },

  deleteByEmployee: async (employeeId: number, transaction: Transaction) =>
    AssignAdminHrmsAccess.destroy({ where: { employee_id: employeeId }, transaction }),
}
