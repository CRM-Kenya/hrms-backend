import {
  PostApiV1HrmsSurveysIdAdministrationsBody,
  PutApiV1HrmsSurveysIdAdministrationsAdministrationIdBody,
} from '@/domain/types/models/api.schemas'
import { SurveyAdministration } from '@/infrastructure/orm/sqlize/models/SurveyAdministration'

type TAdministrationStatus = SurveyAdministration['status']

export type mySqlSurveyAdministrationRepoPort<T> = {
  create: (
    surveyId: number,
    input: PostApiV1HrmsSurveysIdAdministrationsBody,
    status: TAdministrationStatus,
    transaction: T,
  ) => Promise<SurveyAdministration>
  edit: (
    id: number,
    input: PutApiV1HrmsSurveysIdAdministrationsAdministrationIdBody,
    status: TAdministrationStatus,
    transaction: T,
  ) => Promise<void>
  getSingle: (id: number, transaction: T) => Promise<SurveyAdministration | null>
  getSingleWithSurvey: (id: number, transaction: T) => Promise<SurveyAdministration | null>
  listBySurvey: (surveyId: number, transaction: T) => Promise<SurveyAdministration[]>
  listForEmployee: (
    administrationIds: number[],
    search: string,
    page: number,
    pageSize: number,
    transaction: T,
  ) => Promise<{ rows: SurveyAdministration[]; count: number }>
  delete: (id: number, transaction: T) => Promise<number>
  deleteBySurvey: (surveyId: number, transaction: T) => Promise<number>
}
