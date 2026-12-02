import { Op } from 'sequelize'

/**
 * @param ms
 * @returns
 */
export const sleep = (ms: number) => {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
// export const generateWhereClause = (
//   columnName: string,
//   searchValue: string | undefined,
// ): any => {
//   if (searchValue) {
//     return {
//       [Op.or]: [{ [columnName]: { [Op.like]: `%${searchValue}%` } }],
//     }
//   }
//   return undefined
// }

export const generateWhereClause = (
  columnName: string,
  searchValue: string | string[] | number | undefined,
): any => {
  if (Array.isArray(searchValue)) {
    return {
      [columnName]: {
        [Op.in]: searchValue,
      },
    }
  } else if (typeof searchValue === 'number') {
    return {
      [columnName]: {
        [Op.eq]: searchValue,
      },
    }
  } else if (searchValue) {
    // Check if searchValue contains comma-separated values
    const searchValueStr = String(searchValue)
    if (searchValueStr.includes(',')) {
      // Handle multiple values
      const values = searchValueStr.split(',').map(val => val.trim())
      
      // Check if column appears to be an ID field (ends with _id or is named 'id')
      const isIdField = columnName === 'id' || columnName.endsWith('_id')
      
      if (isIdField) {
        // For ID fields: use Op.in for exact match
        return {
          [columnName]: {
            [Op.in]: values,
          },
        }
      } else {
        // For text fields: use Op.or with multiple Op.like for partial matches
        return {
          [Op.or]: values.map(value => ({
            [columnName]: { [Op.like]: `%${value}%` },
          })),
        }
      }
    } else {
      // Single value - use Op.like for partial match
      return {
        [columnName]: {
          [Op.like]: `%${searchValue}%`,
        },
      }
    }
  }
  return undefined
}
