import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { User } from './User' // Import the User model
import { MCity } from './MCity' // Import the MCity model
import { MCountries } from './MCountries' // Import the MCountries model
import { MState } from './MState' // Import the MState model
import { Employee } from './Employee'

@Table({
  tableName: 'm_offices',
  schema: CRM_SCHEMA,
})
export class MOffices extends CommonModel {
  @Column
  public name: string

  @Column
  public short_name: string

  @Column
  public address: string

  @ForeignKey(() => MCountries)
  @Column
  country_id?: number

  @ForeignKey(() => MState)
  @Column
  public state_id: number

  @ForeignKey(() => MCity)
  @Column
  public city_id: number

  @Column
  public tel_no: string

  @Column
  public fax: string

  @Column
  public is_active: number

  @ForeignKey(() => User)
  @Column
  public created_by: number

  @ForeignKey(() => Employee)
  @Column
  public updated_by: number

  @BelongsTo(() => MCountries)
  public country: MCountries

  @BelongsTo(() => MState)
  public state: MState

  @BelongsTo(() => MCity)
  public city: MCity

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdByEmployee',
  })
  createdByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'updated_by',
    as: 'updatedByEmployee',
  })
  updatedByEmployee: Employee
}
