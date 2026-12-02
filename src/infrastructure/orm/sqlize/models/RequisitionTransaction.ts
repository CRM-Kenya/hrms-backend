import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Currency } from './Currency'
import { RequisitionRequest } from './RequisitionRequest'

/**
 * B203 - Requisition Management
 * Transaction Records: payments made for approved expense / overtime requisitions.
 */
@Table({
  tableName: 'requisition_transactions',
  timestamps: true,
  underscored: true,
})
export class RequisitionTransaction extends CommonModel {
  /** Requisition paid */
  @ForeignKey(() => RequisitionRequest)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  requisition_request_id: number

  /** Amount paid */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: false })
  amount: number

  /** Currency */
  @ForeignKey(() => Currency)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  currency_id: number

  /** Exchange rate to KES */
  @Column({ type: DataType.DECIMAL(10,4), allowNull: true })
  exchange_rate: number | null

  /** Disbursement method */
  @Column({ type: DataType.ENUM('payroll', 'off_payroll'), allowNull: false })
  payment_method: 'payroll' | 'off_payroll'

  /** Bank / payroll reference */
  @Column({ type: DataType.STRING(100), allowNull: true })
  payment_reference: string | null

  /** Payroll month when paid through payroll */
  @Column({ type: DataType.STRING(20), allowNull: true })
  effective_month: string | null

  /** Payment time */
  @Column({ type: DataType.DATE, allowNull: true })
  paid_at: Date | null

  /** Transaction status */
  @Column({ type: DataType.ENUM('pending', 'paid', 'failed', 'reversed'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'paid' | 'failed' | 'reversed'

  @BelongsTo(() => RequisitionRequest, 'requisition_request_id')
  requisition_request: RequisitionRequest

  @BelongsTo(() => Currency, 'currency_id')
  currency: Currency
}
