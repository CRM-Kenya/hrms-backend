import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { LeaveRequest } from './LeaveRequest'
import { MAirlines } from './MAirlines'
import { AirTicketPassage } from './AirTicketPassage'

@Table({
  tableName: 'air_ticket_details',
  timestamps: false,
})
export class AirTicketDetails extends CommonModelMasters {
  @ForeignKey(() => LeaveRequest)
  @Column
  leave_req_id!: number

  @Column({
    type: DataType.ENUM('Company', 'Own'),
    allowNull: false,
  })
  ticket_by!: 'Company' | 'Own'

  @Column({
    type: DataType.ENUM('Self', 'Family', 'Both'),
    allowNull: false,
  })
  ticket_for!: 'Self' | 'Family' | 'Both'

  @Column(DataType.INTEGER)
  shortage_days?: number

  @Column(DataType.INTEGER)
  entitled_tickets?: number

  @Column(DataType.STRING(50))
  entitled_sectore?: string

  @ForeignKey(() => MAirlines)
  @Column
  airline_id!: number

  @ForeignKey(() => AirTicketPassage)
  @Column
  passage?: number

  @BelongsTo(() => LeaveRequest, {
    foreignKey: 'leave_req_id',
    as: 'leaveRequest',
  })
  leaveRequest!: LeaveRequest

  @BelongsTo(() => MAirlines, { foreignKey: 'airline_id', as: 'airline' })
  airline!: MAirlines

  @BelongsTo(() => AirTicketPassage, {
    foreignKey: 'passage',
    as: 'ticketPassage',
  })
  ticketPassage!: AirTicketPassage
}
