import { Transaction } from 'sequelize'
import { InventoryAssetType } from '@/infrastructure/orm/sqlize/models/InventoryAssetType'
import { InventorySupplier } from '@/infrastructure/orm/sqlize/models/InventorySupplier'
import { InventorySubAssetType } from '@/infrastructure/orm/sqlize/models/InventorySubAssetType'
import { AssignAssetTypeSupplier } from '@/infrastructure/orm/sqlize/models/AssignAssetTypeSupplier'
import { ScheduleMaster } from '@/infrastructure/orm/sqlize/models/ScheduleMaster'
import { AssignScheduleInventory } from '@/infrastructure/orm/sqlize/models/AssignScheduleInventory'
import { ScheduleInventoryReplacement } from '@/infrastructure/orm/sqlize/models/ScheduleInventoryReplacement'
import { ScheduleSummary } from '@/infrastructure/orm/sqlize/models/ScheduleSummary'

export const mysqlInventoryRepository = {
  assetType: {
    create: async (input: any, transaction: Transaction) =>
      InventoryAssetType.create(input, { transaction }),
    update: async (id: number, input: any, transaction: Transaction) =>
      InventoryAssetType.update(input, { where: { id }, transaction }),
    list: (options: any) => InventoryAssetType.findAndCountAll(options),
    findAndCountAll: (options: any) => InventoryAssetType.findAndCountAll(options),
    findByPk: (id: number, options?: any) => InventoryAssetType.findByPk(id, options),
    destroy: async (id: number, transaction: Transaction) =>
      InventoryAssetType.destroy({ where: { id }, transaction }),
  },
  supplier: {
    create: async (input: any, transaction: Transaction) =>
      InventorySupplier.create(input, { transaction }),
    update: async (id: number, input: any, transaction: Transaction) =>
      InventorySupplier.update(input, { where: { id }, transaction }),
    list: (options: any) => InventorySupplier.findAndCountAll(options),
    findAndCountAll: (options: any) => InventorySupplier.findAndCountAll(options),
    findByPk: (id: number, options?: any) => InventorySupplier.findByPk(id, options),
    destroy: async (id: number, transaction: Transaction) =>
      InventorySupplier.destroy({ where: { id }, transaction }),
  },
  subAssetType: {
    create: async (input: any, transaction: Transaction) =>
      InventorySubAssetType.create(input, { transaction }),
    update: async (id: number, input: any, transaction: Transaction) =>
      InventorySubAssetType.update(input, { where: { id }, transaction }),
    list: (options: any) => InventorySubAssetType.findAndCountAll(options),
    findAndCountAll: (options: any) => InventorySubAssetType.findAndCountAll(options),
    findByPk: (id: number, options?: any) => InventorySubAssetType.findByPk(id, options),
    destroy: async (id: number, transaction: Transaction) =>
      InventorySubAssetType.destroy({ where: { id }, transaction }),
  },
  assignAssetTypeSupplier: {
    create: async (input: any, transaction: Transaction) =>
      AssignAssetTypeSupplier.create(input, { transaction }),
    update: async (id: number, input: any, transaction: Transaction) =>
      AssignAssetTypeSupplier.update(input, { where: { id }, transaction }),
    list: (options: any) => AssignAssetTypeSupplier.findAndCountAll(options),
    findAndCountAll: (options: any) => AssignAssetTypeSupplier.findAndCountAll(options),
    findByPk: (id: number, options?: any) => AssignAssetTypeSupplier.findByPk(id, options),
    destroy: async (id: number, transaction: Transaction) =>
      AssignAssetTypeSupplier.destroy({ where: { id }, transaction }),
  },
  scheduleMaster: {
    create: async (input: any, transaction: Transaction) =>
      ScheduleMaster.create(input, { transaction }),
    update: async (id: number, input: any, transaction: Transaction) =>
      ScheduleMaster.update(input, { where: { id }, transaction }),
    list: (options: any) => ScheduleMaster.findAndCountAll(options),
    findAndCountAll: (options: any) => ScheduleMaster.findAndCountAll(options),
    findByPk: (id: number, options?: any) => ScheduleMaster.findByPk(id, options),
    destroy: async (id: number, transaction: Transaction) =>
      ScheduleMaster.destroy({ where: { id }, transaction }),
  },
  assignScheduleInventory: {
    create: async (input: any, transaction: Transaction) =>
      AssignScheduleInventory.create(input, { transaction }),
    update: async (id: number, input: any, transaction: Transaction) =>
      AssignScheduleInventory.update(input, { where: { id }, transaction }),
    list: (options: any) => AssignScheduleInventory.findAndCountAll(options),
    findAndCountAll: (options: any) => AssignScheduleInventory.findAndCountAll(options),
    findByPk: (id: number, options?: any) => AssignScheduleInventory.findByPk(id, options),
    destroy: async (id: number, transaction: Transaction) =>
      AssignScheduleInventory.destroy({ where: { id }, transaction }),
  },
  scheduleInventoryReplacement: {
    create: async (input: any, transaction: Transaction) =>
      ScheduleInventoryReplacement.create(input, { transaction }),
    update: async (id: number, input: any, transaction: Transaction) =>
      ScheduleInventoryReplacement.update(input, { where: { id }, transaction }),
    list: (options: any) => ScheduleInventoryReplacement.findAndCountAll(options),
    findAndCountAll: (options: any) => ScheduleInventoryReplacement.findAndCountAll(options),
    findByPk: (id: number, options?: any) =>
      ScheduleInventoryReplacement.findByPk(id, options),
    destroy: async (id: number, transaction: Transaction) =>
      ScheduleInventoryReplacement.destroy({ where: { id }, transaction }),
  },
  scheduleSummary: {
    create: async (input: any, transaction: Transaction) =>
      ScheduleSummary.create(input, { transaction }),
    update: async (id: number, input: any, transaction: Transaction) =>
      ScheduleSummary.update(input, { where: { id }, transaction }),
    list: (options: any) => ScheduleSummary.findAndCountAll(options),
    findAndCountAll: (options: any) => ScheduleSummary.findAndCountAll(options),
    findByPk: (id: number, options?: any) => ScheduleSummary.findByPk(id, options),
    destroy: async (id: number, transaction: Transaction) =>
      ScheduleSummary.destroy({ where: { id }, transaction }),
  },
}
