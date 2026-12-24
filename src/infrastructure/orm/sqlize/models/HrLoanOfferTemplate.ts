import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** B201 Loan Management: the offer letter text an employee receives when a loan is approved ({full name}, {loan amount} ...) */
@Table({ tableName: 'hr_loan_offer_templates', timestamps: true, underscored: true })
export class HrLoanOfferTemplate extends CommonModel {
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  /** empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.TEXT('long'), allowNull: true })
  content: string | null

  /** letterhead or attachment in S3 */
  @Column({ type: DataType.STRING(500), allowNull: true })
  file_path: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
