import {
  AutoIncrement,
  Column,
  CreatedAt,
  DataType,
  Model,
  PrimaryKey,
  UpdatedAt,
} from 'sequelize-typescript'

export class CommonModel extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column
  public id: number

  @Column(DataType.NOW)
  @CreatedAt
  public created_at: Date

  @Column
  public created_by: number

  @Column(DataType.NOW)
  @UpdatedAt
  public updated_at: number

  @Column
  public updated_by: number
}

export class CommonModelMasters extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column
  public id: number
}
