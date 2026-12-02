import {
  TSort,
  SearchParams,
  TModelsArray,
  TModuleIncluded,
  TWhereClause,
  TModuleIncludedWithExcluded,
  TModuleIncludedWithNested,
} from '@/domain/types/globalTypes'
import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { mysqlDateFormat } from '@/infrastructure/configs/constants/commonConstant'

interface Options {
  attributes: string[]
  order: TSort
  offset: number
  limit: number
  transaction: Transaction
  //where?: TWhereClause
  where?: any
  distinct?: boolean
  subQuery?: boolean
  include?:
  | TModuleIncluded<TModelsArray>
  | TModuleIncludedWithNested<TModelsArray>
  | TModuleIncludedWithExcluded<TModelsArray>
  group?: string | string[]
}
const dateSearch = [
  'proposal_date',
  'updated_at',
  'created_at',
  'lead_date',
  'approved_at',
  'from_date',
  'to_date',
  'credit_note_date',
  'approved_at',
  'rejected_at',
  'send_for_approval_at',
  'is_ready_at',
  'followup_date',
  'report_sign_date',
  'cd_cr_issue_date',
  'emp_join_date',
  'req_date',
  'reviewed_date',
  'start_date',
  'end_date',
  'report_sign_date',
  'value_date',
  'planned_start_date',
  'actual_start_date',
  'last_working_day',
  'date_of_joining',
  'payroll_from',
  'payroll_to'
]

export const searchSortAndPaginate = (
  searchTerms: SearchParams,
  page: number,
  pageSize: number,
  multipleSort: TSort,
  attributes: string[],
  repo: any,
  transaction: Transaction,
  include:
    | TModuleIncluded<TModelsArray>
    | TModuleIncludedWithNested<TModelsArray>
    | TModuleIncludedWithExcluded<TModelsArray>,
  start_date: string = '',
  end_date: string = '',
  date_field: string = '',
  whereClause: TWhereClause = { [Op.and]: [] },
  reportList: any = '',
) => {
  if (searchTerms !== undefined) {
    // if (searchTerms.hasOwnProperty('search') && searchTerms['search']) {
    //   const globalSearchCondition = {
    //     [Op.or]: attributes.map((columnName) => ({
    //       [columnName]: { [Op.like]: `%${searchTerms['search']}%` },
    //     })),
    //   }
    //   whereClause[Op.and].push(globalSearchCondition)
    // }
    Object.keys(searchTerms).forEach((columnName) => {
      if (columnName !== 'search' && attributes.includes(columnName)) {
        const searchTerm = searchTerms[columnName]
        if (searchTerm !== undefined && searchTerm !== null && (!Array.isArray(searchTerm) || searchTerm.length > 0)) {
          let condition
          if (dateSearch.includes(columnName)) {
            const formattedDate = dayjs(searchTerm).format(`${mysqlDateFormat}`)
            const startDay = `${formattedDate} 00:00:00`
            const endDay = `${formattedDate} 23:59:59`

            condition = {
              [columnName]: { [Op.between]: [startDay, endDay] },
            }
          } else {
            // Check if searchTerm contains comma-separated values
            const searchTermStr = String(searchTerm)
            if (searchTermStr.includes(',')) {
              // Handle multiple values
              const values = searchTermStr.split(',').map(val => val.trim())

              // Check if column appears to be an ID field (ends with _id or is named 'id')
              const isIdField = columnName === 'id' || columnName.endsWith('_id')

              if (isIdField) {
                // For ID fields: use Op.in for exact match
                condition = {
                  [columnName]: { [Op.in]: values },
                }
              } else {
                // For text fields: use Op.or with multiple Op.like for partial matches
                condition = {
                  [Op.or]: values.map(value => ({
                    [columnName]: { [Op.like]: `%${value}%` },
                  })),
                }
              }
            } else {
              // Single value - use Op.like for partial match
              condition = {
                [columnName]: { [Op.like]: `%${searchTerm}%` },
              }
            }
          }
          whereClause[Op.and].push(condition)
        }
      }
    })

    if (start_date && end_date && date_field) {
      let leadDateCondition
      // const format =
      //   date_field === 'created_at'
      //     ? `${mysqlDateFormat} ${mysqlTimeFormat}`
      //     : mysqlDateFormat
      const startFormat = `${mysqlDateFormat} 00:00:00`
      const endFormat = `${mysqlDateFormat} 23:59:59`

      // const formattedStartDate = dayjs(start_date).format(mysqlDateFormat)
      // const formattedEndDate = dayjs(end_date).format(mysqlDateFormat)

      if (start_date == end_date) {
        const startDay = dayjs(start_date).format(startFormat)
        const endDay = dayjs(start_date).format(endFormat)

        leadDateCondition = {
          [date_field]: {
            [Op.between]: [startDay, endDay],
          },
        }
      } else {
        const startDay = dayjs(start_date).format(startFormat)
        const endDay = dayjs(end_date).format(endFormat)

        leadDateCondition = {
          [date_field]: {
            [Op.between]: [startDay, endDay],
          },
        }
      }

      whereClause[Op.and].push(leadDateCondition)
    }
  }

  const offset = (page - 1) * pageSize
  const limit = pageSize
  const isWhereClauseEmpty = Object.keys(whereClause[Op.and]).length === 0

  const options: Options = {
    attributes,
    order: multipleSort,
    offset,
    limit,
    transaction,
    distinct: true,
    subQuery: false,
  }

  if (!isWhereClauseEmpty) {
    options.where = whereClause
  }
  if (!multipleSort.length) {
    options.order = [['id', 'DESC']]
  }
  if (include.length > 0) {
    options.include = include
  }
  if (reportList !== '') {
    return reportList(options)
  } else {
    return repo.list(options)
  }
}
