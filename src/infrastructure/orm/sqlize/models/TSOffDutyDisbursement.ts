import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
  HasMany,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { TSOffDutyDate } from './TSOffDutyDate'
import { Disbursement } from './Disbursement'

@Table({
  tableName: 'ts_off_duty_disbursement',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class TSOffDutyDisbursement extends CommonModelMasters {
  @ForeignKey(() => TSOffDutyDate)
  @Column({ allowNull: false })
  ts_off_duty_id!: number

  @ForeignKey(() => Disbursement)
  @Column({ allowNull: false })
  Disbursement_id!: number

  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  remarks?: string

  @Column({
    type: DataType.DECIMAL(18, 2),
    allowNull: false,
  })
  total_amount!: number

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  path!: string
  
  @BelongsTo(() => TSOffDutyDate)
  offDutyDate!: TSOffDutyDate

  @BelongsTo(() => Disbursement)
  disbursement!: Disbursement

}

