import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_review_request_items', timestamps: true, underscored: true })
export class CpReviewRequestItem extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  request_id: number

  @Column({ type: DataType.INTEGER, allowNull: false })
  competency_id: number
}
