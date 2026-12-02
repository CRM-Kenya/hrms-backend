import { TModelsArray, TModuleIncluded } from "@/domain/types/globalTypes";
import {PutApiV1EmpAdvanceIdBody , PostApiV1EmpAdvanceBody } from "@/domain/types/models/api.schemas";
import { EmpAdvances } from "@/infrastructure/orm/sqlize/models/EmpAdvances";

export type MySqlEmpAdvanceRepoPort<T> = {

  create: (input: PostApiV1EmpAdvanceBody, transaction: T) => Promise<void>
  edit: (id: number, input: PutApiV1EmpAdvanceIdBody, transaction: T) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpAdvances[]; count: number }>
  getSingleAdvances: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpAdvances>
}