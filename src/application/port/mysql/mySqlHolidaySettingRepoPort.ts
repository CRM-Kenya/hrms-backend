import { TModelsArray, TModuleIncluded } from "@/domain/types/globalTypes";
import { PostApiV1MasterHolidaySettingBody, PutApiV1MasterHolidaySettingIdBody } from "@/domain/types/models/api.schemas";
import { HolidaySetting } from "@/infrastructure/orm/sqlize/models/HolidaySetting";

export type mySqlHolidaySettingRepoPort<T> = {
  create: (input: PostApiV1MasterHolidaySettingBody, transaction: T) => Promise<void>
  edit: (id: number, input: PutApiV1MasterHolidaySettingIdBody, transaction: T) => Promise<void>
  list: (options: {}) => Promise<{ rows: HolidaySetting[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<HolidaySetting>
}