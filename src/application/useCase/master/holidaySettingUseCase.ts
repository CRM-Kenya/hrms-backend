import { Op,Transaction } from "sequelize"
import { searchSortAndPaginate } from "@/application/utils/common/searchSortAndPaginate"
import { SearchParams, TModelsArray, TModuleIncluded, TSort } from "@/domain/types/globalTypes"
import { HolidaySetting } from "@/infrastructure/orm/sqlize/models/HolidaySetting";
import { removedColumnsFromList } from "@/infrastructure/configs/constants/commonConstant"
import { PostApiV1MasterHolidaySettingBody, PutApiV1MasterHolidaySettingIdBody } from "@/domain/types/models/api.schemas";
import { mySqlHolidaySettingRepoPort } from "@/application/port/mysql/mySqlHolidaySettingRepoPort"
import { MLocation } from "@/infrastructure/orm/sqlize/models/MLocation"
import dayjs from "dayjs"
import advancedFormat from "dayjs/plugin/advancedFormat"

dayjs.extend(advancedFormat)

/** B107 Public Holidays list: "27th of May Every year" for recurring holidays, otherwise the date (range) */
export const holidayDisplayDate = (holiday: Pick<HolidaySetting, 'holiday_from' | 'holiday_to' | 'is_recurring'>) => {
  if (!holiday.holiday_from) return null
  const from = dayjs(holiday.holiday_from)
  const to = holiday.holiday_to ? dayjs(holiday.holiday_to) : from
  if (holiday.is_recurring) {
    const day = (d: dayjs.Dayjs) => `${d.format('Do')} of ${d.format('MMMM')}`
    return `${from.isSame(to, 'day') ? day(from) : `${day(from)} - ${day(to)}`} Every year`
  }
  return from.isSame(to, 'day') ? from.format('DD MMM YYYY') : `${from.format('DD MMM YYYY')} - ${to.format('DD MMM YYYY')}`
}


export const holidaySettingCreateUseCase = async (
  input: PostApiV1MasterHolidaySettingBody,
  holidaySettingRepo: Pick<mySqlHolidaySettingRepoPort<Transaction>, 'create'>,
  transaction: Transaction,
) => {
  await holidaySettingRepo.create(input, transaction)
  return { success: true }
}

export const holidaySettingEditUseCase = async (
  id: number,
  input: PutApiV1MasterHolidaySettingIdBody,
  holidaySettingRepo: Pick<mySqlHolidaySettingRepoPort<Transaction>, 'edit'>,
  transaction: Transaction,
) => {
  await holidaySettingRepo.edit(id, input, transaction)
  return { success: true }
}

export const holidaySettingListUseCase = async (
    page: number,
    pageSize: number,
    searchQueryByColumn: {},
    sortDirection: string,
    holidaySettingRepo: Pick<mySqlHolidaySettingRepoPort<Transaction>, 'list'>,
    transaction: Transaction,
    is_active: string,
  ) => {
    const whereClause: any = {
      [Op.and]: [],
    }
    if (is_active !== '') {
      const isActiveCondition = {
        is_active: Number(is_active),
      }
      whereClause[Op.and].push(isActiveCondition)
    }
    let parsedSearch: SearchParams = {}
    let multipleSort: TSort = []

    if (searchQueryByColumn) {
      parsedSearch = JSON.parse(searchQueryByColumn as string)
    }
    if (sortDirection) {
      multipleSort = JSON.parse(sortDirection)
    }

    const updatedList: string[] = Object.keys(HolidaySetting.getAttributes()).filter(
      (column: string) => !removedColumnsFromList.includes(column),
    )

    const include: TModuleIncluded<TModelsArray> = [{ model: MLocation, as: 'location', attributes: ['id', 'name'] }]
    let start_date = ''
    let end_date = ''
    let date_field = ''
    const result = await searchSortAndPaginate(
      parsedSearch,
      page,
      pageSize,
      multipleSort,
      updatedList,
      holidaySettingRepo,
      transaction,
      include,
      start_date,
      end_date,
      date_field,
      whereClause,
    )
    return {
      ...result,
      rows: result.rows.map((holiday: HolidaySetting) => ({
        ...holiday.toJSON(),
        display_date: holidayDisplayDate(holiday),
        region: holiday.location?.name ?? 'All',
      })),
    }
  }

  export const getSingleHolidaySettingUseCase = async (
    id: number,
    holidaySettingRepo: Pick<mySqlHolidaySettingRepoPort<Transaction>, 'getSingle'>,
    transaction: Transaction,
  ) => {
    let include: TModuleIncluded<TModelsArray> = []    
    const data = await holidaySettingRepo.getSingle(id, include, transaction)
    return data || 'Not found with this id'
  }