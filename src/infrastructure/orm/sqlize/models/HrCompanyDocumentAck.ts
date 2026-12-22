import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript'
import { HrCompanyDocument } from './HrCompanyDocument'

/** An employee confirmed they have read a company document */
@Table({ tableName: 'hr_company_document_acks', timestamps: false, underscored: true })
export class HrCompanyDocumentAck extends Model {
  @ForeignKey(() => HrCompanyDocument)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  document_id: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @Column({ type: DataType.DATE, allowNull: false, defaultValue: DataType.NOW })
  acknowledged_at: Date
}
