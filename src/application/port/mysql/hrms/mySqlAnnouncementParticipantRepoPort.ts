import {
  PostApiV1HrmsAnnouncementsBodyParticipantsItem,
  PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType,
} from '@/domain/types/models/api.schemas'
import { AnnouncementParticipant } from '@/infrastructure/orm/sqlize/models/AnnouncementParticipant'

export type mySqlAnnouncementParticipantRepoPort<T> = {
  listByAnnouncement: (announcementId: number, transaction: T) => Promise<AnnouncementParticipant[]>
  replace: (
    announcementId: number,
    participants: PostApiV1HrmsAnnouncementsBodyParticipantsItem[],
    createdBy: number | undefined,
    transaction: T,
  ) => Promise<void>
  /** The active employees an announcement reaches: everyone, or the employees / departments / locations / regions / groups chosen */
  findAudienceEmployeeIds: (audienceType: string, participants: { filter_type: string; reference_id: number }[], transaction: T) => Promise<number[]>
  findAnnouncementIdsForEmployee: (employeeId: number, transaction: T) => Promise<number[]>
  findReferences: (
    filterType: PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType,
    referenceIds: number[],
    transaction: T,
  ) => Promise<{ id: number; name: string }[]>
}
