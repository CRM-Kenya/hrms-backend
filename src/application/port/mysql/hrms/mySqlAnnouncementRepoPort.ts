import { FindAndCountOptions } from 'sequelize'
import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsAnnouncementsBody,
  PutApiV1HrmsAnnouncementsIdBody,
} from '@/domain/types/models/api.schemas'
import { Announcement } from '@/infrastructure/orm/sqlize/models/Announcement'

/** Announcement columns: the request body without participants, plus the server managed publish time */
type TAnnouncementColumns<B> = Omit<B, 'participants'> & { published_at: Date | null }

export type mySqlAnnouncementRepoPort<T> = {
  create: (input: TAnnouncementColumns<PostApiV1HrmsAnnouncementsBody>, transaction: T) => Promise<Announcement>
  list: (options: FindAndCountOptions) => Promise<{ rows: Announcement[]; count: number }>
  edit: (id: number, input: TAnnouncementColumns<PutApiV1HrmsAnnouncementsIdBody>, transaction: T) => Promise<void>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<Announcement | null>
}
