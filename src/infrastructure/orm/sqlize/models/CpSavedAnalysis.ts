import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_saved_analyses', timestamps: true, underscored: true })
export class CpSavedAnalysis extends CommonModel {
  @Column({ type: DataType.STRING(120), allowNull: false })
  title: string

  @Column({ type: DataType.JSON, allowNull: false })
  employee_ids: number[]
}
