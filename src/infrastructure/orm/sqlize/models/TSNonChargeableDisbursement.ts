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
import { TSNonChargeableDate } from './TSNonChargeableDate'
import { Disbursement } from './Disbursement'

@Table({
  tableName: 'ts_non_chargeable_disbursement',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class TSNonChargeableDisbursement extends CommonModelMasters {
  @ForeignKey(() => TSNonChargeableDate)
  @Column({ allowNull: false })
  ts_non_chargeable_id!: number

  @ForeignKey(() => Disbursement)
  @Column({ allowNull: false })
  disbursement_id!: number

  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  remarks?: string

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  path!: string

  @Column({
    type: DataType.DECIMAL(18, 2),
    allowNull: false,
  })
  total_amount!: number

  @BelongsTo(() => TSNonChargeableDate)
  nonChargeableDate!: TSNonChargeableDate

  @BelongsTo(() => Disbursement)
  disbursement!: Disbursement
}
