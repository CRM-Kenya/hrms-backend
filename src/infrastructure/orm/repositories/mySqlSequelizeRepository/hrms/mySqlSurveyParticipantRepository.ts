import { Op, Transaction } from 'sequelize'
import { mySqlSurveyParticipantRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyParticipantRepoPort'
import {
  PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItem,
  PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItemTargetType,
} from '@/domain/types/models/api.schemas'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { MPaygrade } from '@/infrastructure/orm/sqlize/models/MPaygrade'
import { MEmployeeGroup } from '@/infrastructure/orm/sqlize/models/MEmployeeGroup'
import { EmployeeGroupMember } from '@/infrastructure/orm/sqlize/models/EmployeeGroupMember'

const OWNER_TYPE = 'survey_administrations'
const PURPOSE = 'audience'

const referenceSources = {
  employee: { model: Employee, nameColumn: 'employee_name' },
  department: { model: Department, nameColumn: 'name' },
  office: { model: MOffices, nameColumn: 'name' },
  designation: { model: Designation, nameColumn: 'name' },
  job_role: { model: MJobRoles, nameColumn: 'name' },
  paygrade: { model: MPaygrade, nameColumn: 'name' },
  employee_group: { model: MEmployeeGroup, nameColumn: 'name' },
}

export const MySqlSurveyParticipantRepository: mySqlSurveyParticipantRepoPort<Transaction> = {
  listByAdministrations: async (administrationIds: number[], transaction: Transaction) => {
    if (!administrationIds.length) return []
    return HrAudienceTarget.findAll({
      where: { owner_type: OWNER_TYPE, purpose: PURPOSE, owner_id: { [Op.in]: administrationIds } },
      attributes: ['id', 'owner_id', 'target_type', 'target_id'],
      order: [
        ['owner_id', 'ASC'],
        ['target_type', 'ASC'],
        ['target_id', 'ASC'],
      ],
      transaction,
    })
  },

  replace: async (
    administrationId: number,
    participants: PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItem[],
    createdBy: number | undefined,
    transaction: Transaction,
  ) => {
    await HrAudienceTarget.destroy({
      where: { owner_type: OWNER_TYPE, purpose: PURPOSE, owner_id: administrationId },
      transaction,
    })
    if (!participants.length) return
    await HrAudienceTarget.bulkCreate(
      participants.map((p) => ({
        owner_type: OWNER_TYPE,
        owner_id: administrationId,
        purpose: PURPOSE,
        target_type: p.target_type,
        target_id: p.target_id,
        created_by: createdBy,
      })),
      { transaction },
    )
  },

  deleteByAdministrations: async (administrationIds: number[], transaction: Transaction) => {
    if (!administrationIds.length) return 0
    return HrAudienceTarget.destroy({
      where: { owner_type: OWNER_TYPE, owner_id: { [Op.in]: administrationIds } },
      transaction,
    })
  },

  findAdministrationIdsForEmployee: async (employeeId: number, transaction: Transaction) => {
    const employee = await Employee.findByPk(employeeId, {
      attributes: ['id', 'emp_department_id', 'emp_designation_id', 'job_role_id', 'office_id', 'paygrade_id'],
      raw: true,
      transaction,
    })
    if (!employee) return []
    const groups = await EmployeeGroupMember.findAll({
      where: { employee_id: employeeId, is_active: 1 },
      attributes: ['group_id'],
      raw: true,
      transaction,
    })
    const matches = [
      { target_type: 'employee', target_id: employee.id },
      { target_type: 'department', target_id: employee.emp_department_id },
      { target_type: 'designation', target_id: employee.emp_designation_id },
      { target_type: 'job_role', target_id: employee.job_role_id },
      { target_type: 'office', target_id: employee.office_id },
      { target_type: 'paygrade', target_id: employee.paygrade_id },
      ...groups.map((g) => ({ target_type: 'employee_group', target_id: g.group_id })),
    ].filter((m) => m.target_id)
    const rows = await HrAudienceTarget.findAll({
      where: { owner_type: OWNER_TYPE, purpose: PURPOSE, [Op.or]: matches },
      attributes: ['owner_id'],
      raw: true,
      transaction,
    })
    return [...new Set(rows.map((r) => r.owner_id))]
  },

  getEmployeeJobRoleId: async (employeeId: number, transaction: Transaction) => {
    const employee = await Employee.findByPk(employeeId, { attributes: ['job_role_id'], raw: true, transaction })
    return employee?.job_role_id ?? null
  },

  findReferences: async (targetType: PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItemTargetType, targetIds: number[], transaction: Transaction) => {
    const { model, nameColumn } = referenceSources[targetType]
    const rows = await (model as unknown as {
      findAll: (options: object) => Promise<{ id: number; name: string }[]>
    }).findAll({
      where: { id: { [Op.in]: targetIds } },
      attributes: ['id', [nameColumn, 'name']],
      raw: true,
      transaction,
    })
    return rows.map((r) => ({ id: r.id, name: r.name }))
  },
}
