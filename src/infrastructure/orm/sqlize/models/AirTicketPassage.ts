import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  PrimaryKey,
} from 'sequelize-typescript'
import { MCountries } from './MCountries'
import { Employee } from './Employee'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'air_ticket_passage',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AirTicketPassage extends CommonModelMasters {
  @ForeignKey(() => MCountries)
  @Column
  from_con_id!: number

  @ForeignKey(() => MCountries)
  @Column
  to_con_id!: number

  @ForeignKey(() => Employee)
  @Column
  emp_id!: number

  @BelongsTo(() => MCountries, { foreignKey: 'from_con_id' })
  fromCountry!: MCountries

  @BelongsTo(() => MCountries, { foreignKey: 'to_con_id' })
  toCountry!: MCountries

  @BelongsTo(() => Employee, { foreignKey: 'emp_id' })
  employee!: Employee
}
