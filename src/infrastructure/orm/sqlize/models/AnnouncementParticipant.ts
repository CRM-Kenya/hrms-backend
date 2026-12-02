import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Announcement } from './Announcement'
import { PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType } from '@/domain/types/models/api.schemas'

@Table({
  tableName: 'announcement_participants',
  timestamps: true,
  underscored: true,
})
export class AnnouncementParticipant extends CommonModel {
  @ForeignKey(() => Announcement)
  @Column
  announcement_id: number

  @Column(DataType.STRING)
  filter_type: PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType

  @Column
  reference_id: number

  @BelongsTo(() => Announcement, 'announcement_id')
  announcement: Announcement
}
