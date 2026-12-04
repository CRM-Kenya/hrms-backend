import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_leave_request_type',
  timestamps: false,
})
export class MLeaveRequestType extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public is_active: number
}
