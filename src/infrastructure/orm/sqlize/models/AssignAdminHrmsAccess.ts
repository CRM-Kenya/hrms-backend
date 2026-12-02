import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { MHrmsRoles } from './MHrmsRoles'
import { Organization } from './Organization'

@Table({
  tableName: 'assign_admin_hrms_access',
  timestamps: true,
  underscored: true,
})
export class AssignAdminHrmsAccess extends CommonModel {
  @ForeignKey(() => Employee)
  @Column
  employee_id: number

  /** company the role applies to (System Control assigns roles per company) */
  @ForeignKey(() => Organization)
  @Column(DataType.INTEGER.UNSIGNED)
  organization_id: number | null

  @ForeignKey(() => MHrmsRoles)
  @Column
  roles_id: number

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => MHrmsRoles, 'roles_id')
  role: MHrmsRoles

  @BelongsTo(() => Organization, 'organization_id')
  organization: Organization
}
