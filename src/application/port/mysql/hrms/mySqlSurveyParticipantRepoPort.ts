import {
  PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItem,
  PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItemTargetType,
} from '@/domain/types/models/api.schemas'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'

/**
 * Participants of a survey administration, stored in hr_audience_targets
 * (owner_type = 'survey_administrations', purpose = 'audience').
 */
export type mySqlSurveyParticipantRepoPort<T> = {
  listByAdministrations: (administrationIds: number[], transaction: T) => Promise<HrAudienceTarget[]>
  replace: (
    administrationId: number,
    participants: PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItem[],
    createdBy: number | undefined,
    transaction: T,
  ) => Promise<void>
  deleteByAdministrations: (administrationIds: number[], transaction: T) => Promise<number>
  findAdministrationIdsForEmployee: (employeeId: number, transaction: T) => Promise<number[]>
  getEmployeeJobRoleId: (employeeId: number, transaction: T) => Promise<number | null>
  findReferences: (
    targetType: PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItemTargetType,
    targetIds: number[],
    transaction: T,
  ) => Promise<{ id: number; name: string }[]>
}
