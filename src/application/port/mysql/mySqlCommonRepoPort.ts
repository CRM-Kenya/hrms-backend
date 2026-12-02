export type MySqlRepositoryPort<WorkUnitCtx> = {
  wrapInWorkUnitCtx: <X>(
    fn: (workUnitCtx: WorkUnitCtx) => Promise<X>,
  ) => Promise<X>
}
