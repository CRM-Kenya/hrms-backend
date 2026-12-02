import { Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlPublicHolidayRepoPort } from '@/application/port/mysql/hrms/mySqlPublicHolidayRepoPort'
import { HolidaySetting } from '@/infrastructure/orm/sqlize/models/HolidaySetting'
import { MLocation } from '@/infrastructure/orm/sqlize/models/MLocation'

const locationInclude = { model: MLocation, as: 'location', attributes: ['id', 'name'] }

export const MySqlPublicHolidayRepository: mySqlPublicHolidayRepoPort<Transaction> = {
  list: async (query, transaction: Transaction) => {
    const conditions: WhereOptions[] = [{ is_active: 1 }]
    // recurring holidays apply to every year
    if (query.year) conditions.push({ [Op.or]: [{ year: query.year }, { is_recurring: 1 }] })
    if (query.search) conditions.push({ name: { [Op.like]: `%${query.search}%` } })
    return HolidaySetting.findAndCountAll({
      where: { [Op.and]: conditions },
      include: [locationInclude],
      order: [['holiday_from', 'ASC'], ['id', 'ASC']],
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
      transaction,
    })
  },

  getSingle: async (id: number, transaction: Transaction) =>
    HolidaySetting.findOne({ where: { id, is_active: 1 }, include: [locationInclude], transaction }),

  create: async (values, transaction: Transaction) => HolidaySetting.create({ ...values, is_active: 1 }, { transaction }),

  update: async (id: number, values, transaction: Transaction) => {
    await HolidaySetting.update(values, { where: { id }, transaction })
  },

  locationExists: async (id: number, transaction: Transaction) => (await MLocation.count({ where: { id }, transaction })) > 0,
}
