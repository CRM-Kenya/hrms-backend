import { Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { AssignAdminHrmsAccess } from './AssignAdminHrmsAccess'

@Table({
  tableName: 'm_hrms_roles',
  timestamps: true,
  underscored: true,
})
export class MHrmsRoles extends CommonModel {
  @Column
  name: string

  @Column(DataType.TEXT)
  description: string

  @Column
  is_active: number

  @HasMany(() => AssignAdminHrmsAccess)
  adminAccess: AssignAdminHrmsAccess[]
}
