import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { TSProjectDate } from './TSProjectDate'
import { Disbursement } from './Disbursement'
@Table({
  tableName: 'ts_project_date_disbursement',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class TSProjectDateDisbursement extends CommonModelMasters {
  @ForeignKey(() => TSProjectDate)
  @Column({ allowNull: false })
  ts_project_date_id!: number

  @ForeignKey(() => Disbursement)
  @Column({ allowNull: false })
  disbursement_id!: number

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
  
  @BelongsTo(() => TSProjectDate)
  projectDate!: TSProjectDate

  @BelongsTo(() => Disbursement)
  disbursement!: Disbursement

}

