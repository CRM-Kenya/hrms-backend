import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrCompanyFolder } from './HrCompanyFolder'

/** A file in a company documents folder; the file itself is stored in S3 (`path` is the key) */
@Table({ tableName: 'hr_company_documents', timestamps: true, underscored: true })
export class HrCompanyDocument extends CommonModel {
  @ForeignKey(() => HrCompanyFolder)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  folder_id: number

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string

  /** S3 key */
  @Column({ type: DataType.TEXT, allowNull: false })
  path: string

  @Column({ type: DataType.STRING(255), allowNull: true })
  file_name: string | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  file_size: number | null

  /** employees have to confirm they read it */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  requires_acknowledgement: number

  /** the document is due for review on this date */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  review_date: string | null

  /** day HR was last reminded that the document is due for review */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  review_reminded_on: string | null

  /** day the employees who have not acknowledged it were last reminded, and how many reminders went out */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  ack_reminded_on: string | null

  @Column({ type: DataType.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 })
  ack_reminder_count: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => HrCompanyFolder, 'folder_id')
  folder: HrCompanyFolder
}
