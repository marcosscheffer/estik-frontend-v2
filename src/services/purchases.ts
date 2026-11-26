import { api } from "@/lib/api";
import { cleanParams } from "@/lib/format";
import type {
  EntryPurchaseRequest,
  PageParams,
  PageResult,
  PurchaseResponse,
  PurchaseSummaryResponse,
  StockMovementResponse,
  SupplierRequest,
  SupplierResponse,
  UUID,
} from "@/types/api";

export interface SupplierFilters extends PageParams {
  name?: string;
}
export interface PurchaseFilters extends PageParams {
  code?: string;
}

// /suppliers/** e /purchases/** pedem STOCK_MANAGE no SecurityConfig (inclusive os GET).
export const suppliersService = {
  list: (params: SupplierFilters) =>
    api.get<PageResult<SupplierResponse>>("/suppliers", { params: cleanParams(params) }).then((r) => r.data),
  get: (id: UUID) => api.get<SupplierResponse>(`/suppliers/${id}`).then((r) => r.data),
  create: (body: SupplierRequest) => api.post<SupplierResponse>("/suppliers", body).then((r) => r.data),
  /** As notas desse fornecedor ficam sem fornecedor (FK ON DELETE SET NULL). */
  remove: (id: UUID) => api.delete<void>(`/suppliers/${id}`).then((r) => r.data),
};

export const purchasesService = {
  list: (params: PurchaseFilters) =>
    api
      .get<PageResult<PurchaseSummaryResponse>>("/purchases", { params: cleanParams(params) })
      .then((r) => r.data),
  get: (id: UUID) => api.get<PurchaseResponse>(`/purchases/${id}`).then((r) => r.data),
  /** As entradas continuam no estoque, só perdem o vínculo com a nota (purchase_id vira null). */
  remove: (id: UUID) => api.delete<void>(`/purchases/${id}`).then((r) => r.data),

  /**
   * Cria a nota e já dá entrada de todos os itens (uma transação no backend).
   * Multipart: parte "request" (JSON) + parte "files" (o arquivo da nota, opcional).
   */
  entry: (body: EntryPurchaseRequest, file?: File | null) => {
    const form = new FormData();
    form.append("request", new Blob([JSON.stringify(body)], { type: "application/json" }));
    if (file) form.append("files", file, file.name);
    return api.post<StockMovementResponse[]>("/stock/movements/entry/purchase", form).then((r) => r.data);
  },
};
