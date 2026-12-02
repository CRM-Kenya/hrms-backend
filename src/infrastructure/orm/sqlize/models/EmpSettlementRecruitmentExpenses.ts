import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { EmpFinalSettlement } from './EmpFinalSettlement'

@Table({
  tableName: 'emp_settlement_recruitment_expenses',
  timestamps: false,
})
export class EmpSettlementRecruitmentExpenses extends CommonModelMasters {
  @ForeignKey(() => EmpFinalSettlement)
  @Column
  final_settlement_id!: number

  @Column
  description!: string

  @Column
  amount!: number

  @BelongsTo(() => EmpFinalSettlement)
  finalSettlement!: EmpFinalSettlement
}
