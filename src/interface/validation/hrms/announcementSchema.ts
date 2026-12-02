import { joi } from '@/infrastructure/helpers/validator'
import {
  PostApiV1HrmsAnnouncementsBodyAction,
  PostApiV1HrmsAnnouncementsBodyAudienceType,
  PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType,
} from '@/domain/types/models/api.schemas'

const flag = joi.number().valid(0, 1)

export const announcementSchema = joi.object({
  id: joi.number(),
  title: joi.string().trim().max(255).required(),
  summary: joi.string().trim().required(),
  content: joi.string().trim().required(),
  action: joi.string().valid(...Object.values(PostApiV1HrmsAnnouncementsBodyAction)),
  external_link: joi.when('action', {
    is: PostApiV1HrmsAnnouncementsBodyAction.external_link,
    then: joi.string().trim().uri({ scheme: ['http', 'https'] }).max(500).required(),
    otherwise: joi.string().allow('', null),
  }),
  audience_type: joi.string().valid(...Object.values(PostApiV1HrmsAnnouncementsBodyAudienceType)),
  participants: joi.when('audience_type', {
    is: PostApiV1HrmsAnnouncementsBodyAudienceType.category,
    then: joi
      .array()
      .items(
        joi.object({
          filter_type: joi.string().valid(...Object.values(PostApiV1HrmsAnnouncementsBodyParticipantsItemFilterType)).required(),
          reference_id: joi.number().integer().positive().required(),
        }),
      )
      .min(1)
      .required(),
    // ignored when the announcement is for all staff
    otherwise: joi.array(),
  }),
  is_published: flag,
  receive_email_notification: flag,
  receive_in_app_notification: flag,
  expiry_date: joi.date().format('YYYY-MM-DD').required(),
  is_active: flag,
  created_by: joi.number(),
  updated_by: joi.number(),
})
