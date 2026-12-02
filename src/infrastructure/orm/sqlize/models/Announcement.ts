import { Column, Table, BelongsTo, DataType, HasMany } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { AnnouncementParticipant } from './AnnouncementParticipant'
import {
  PostApiV1HrmsAnnouncementsBodyAction,
  PostApiV1HrmsAnnouncementsBodyAudienceType,
} from '@/domain/types/models/api.schemas'

@Table({
  tableName: 'announcement',
  timestamps: true,
})
export class Announcement extends CommonModel  {
  @Column
  public title: string

  @Column(DataType.TEXT('long'))
  public summary: string

  @Column(DataType.TEXT('long'))
  public content: string

  @Column(DataType.STRING)
  public action: PostApiV1HrmsAnnouncementsBodyAction

  @Column
  public external_link?: string

  @Column(DataType.STRING)
  public audience_type: PostApiV1HrmsAnnouncementsBodyAudienceType

  @Column
  public is_published: number

  @Column
  public published_at?: Date

  @Column
  public receive_email_notification: number

  @Column
  public receive_in_app_notification: number

  @Column(DataType.DATEONLY)
  public expiry_date?: string

  @Column
  public is_active: number

  @BelongsTo(() => Employee, 'created_by')
  public employee: Employee

  @HasMany(() => AnnouncementParticipant, 'announcement_id')
  public participants: AnnouncementParticipant[]
}
