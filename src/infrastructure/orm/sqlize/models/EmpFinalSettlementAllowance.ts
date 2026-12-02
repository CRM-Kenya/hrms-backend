import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { EmpFinalSettlement } from './EmpFinalSettlement'
import { Allowance } from './Allowance'

@Table({
  tableName: 'emp_final_settlement_allowance',
  timestamps: false,
})
export class EmpFinalSettlementAllowance extends CommonModelMasters {
  @ForeignKey(() => EmpFinalSettlement)
  @Column
  final_settlement_id!: number

  @ForeignKey(() => Allowance)
  @Column
  allowance_id!: number

  @Column
  amount!: number

  @BelongsTo(() => EmpFinalSettlement)
  finalSettlement!: EmpFinalSettlement

  @BelongsTo(() => Allowance)
  allowance!: Allowance
}
