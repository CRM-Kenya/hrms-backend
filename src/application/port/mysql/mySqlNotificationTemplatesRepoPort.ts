import { TModelsArray, TModuleIncluded } from "@/domain/types/globalTypes";
import { PostApiV1NotificationTemplateBody, PutApiV1NotificationTemplateIdBody } from "@/domain/types/models/api.schemas";
import { NotificationTemplates } from "@/infrastructure/orm/sqlize/models/NotificationTemplates";

export type mySqlNotificationTemplatesRepoPort<T> = {

  create: (input: PostApiV1NotificationTemplateBody, transaction: T) => Promise<void>
  edit: (id: number, input: PutApiV1NotificationTemplateIdBody, transaction: T) => Promise<void>
  list: (options: {}) => Promise<{ rows: NotificationTemplates[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<NotificationTemplates>
  getTemplate: (moduleId: number,activity:string,transaction: T, status: string| null) => Promise<NotificationTemplates>
}