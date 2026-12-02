import { TModelsArray, TModuleIncludedWithNested } from '@/domain/types/globalTypes'
import { SurveyQuestionAssignment } from '@/infrastructure/orm/sqlize/models/SurveyQuestionAssignment'

export type mySqlSurveyQuestionAssignmentRepoPort<T> = {
  listBySurvey: (
    surveyId: number,
    include: TModuleIncludedWithNested<TModelsArray>,
    transaction: T,
  ) => Promise<SurveyQuestionAssignment[]>
  listBySurveys: (
    surveyIds: number[],
    include: TModuleIncludedWithNested<TModelsArray>,
    transaction: T,
  ) => Promise<SurveyQuestionAssignment[]>
  addQuestions: (
    surveyId: number,
    questions: { question_id: number; is_compulsory: number }[],
    startOrder: number,
    createdBy: number | undefined,
    transaction: T,
  ) => Promise<void>
  updateOrder: (surveyId: number, questionIds: number[], transaction: T) => Promise<void>
  setCompulsory: (surveyId: number, questionId: number, isCompulsory: number, transaction: T) => Promise<void>
  remove: (surveyId: number, questionId: number, transaction: T) => Promise<number>
  deleteBySurvey: (surveyId: number, transaction: T) => Promise<number>
  countByQuestion: (questionId: number, transaction: T) => Promise<number>
}
