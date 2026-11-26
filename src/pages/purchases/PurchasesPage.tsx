import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronRight, FilePlus2, FileText, SearchX, Truck } from "lucide-react";
import { useFilters } from "@/hooks/useFilters";
import { useViewMode } from "@/hooks/useViewMode";
import { purchasesService } from "@/services/purchases";
import {
  Button,
  Card,
  CardGrid,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Table,
  Tile,
  TileIcon,
  ViewToggle,
} from "@/components/ui";
import type { PurchaseSummaryResponse } from "@/types/api";
import { PurchaseEntryModal } from "./PurchaseEntryModal";

function SupplierLine({ supplier }: { supplier: PurchaseSummaryResponse["supplier"] }) {
  return supplier ? (
    <span className="flex min-w-0 items-center gap-1.5 text-sm text-slate-300">
      <Truck className="size-3.5 shrink-0 text-slate-500" />
      <span className="truncate">{supplier.name}</span>
    </span>
  ) : (
    <span className="text-sm italic text-slate-500">Sem fornecedor</span>
  );
}

export function PurchasesPage() {
  const navigate = useNavigate();
  const { filters, page, setFilter, setPage } = useFilters({ code: "" });
  const [view, setView] = useViewMode("purchases");
  const [creating, setCreating] = useState(false);

  const query = { ...filters, page, size: 20 };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["purchases", "list", query],
    queryFn: () => purchasesService.list(query),
    placeholderData: keepPreviousData,
  });

  const open = (p: PurchaseSummaryResponse) => navigate(`/stock/purchases/${p.id}`);
  const empty = filters.code ? (
    <EmptyState icon={<SearchX className="size-5" />} title="Nenhuma nota encontrada" message={`Nenhuma nota com o número "${filters.code}".`} />
  ) : (
    <EmptyState
      icon={<FileText className="size-5" />}
      title="Nenhuma nota registrada"
      message="Registre a nota fiscal de uma compra para dar entrada dos itens e guardar o arquivo para garantia."
      action={<Button size="sm" icon={<FilePlus2 className="size-4" />} onClick={() => setCreating(true)}>Nova nota</Button>}
    />
  );

  return (
    <>
      <PageHeader
        title="Notas fiscais"
        description="Compras registradas. Cada nota guarda o fornecedor, o arquivo e os itens que entraram no estoque."
        actions={
          <>
            <ViewToggle value={view} onChange={setView} />
            <Button icon={<FilePlus2 className="size-4" />} onClick={() => setCreating(true)}>Nova nota</Button>
          </>
        }
      />
      <Card>
        <div className="border-b border-slate-800 p-4">
          <div className="w-full sm:w-80">
            <SearchInput value={filters.code} onChange={(v) => setFilter("code", v)} placeholder="Buscar pelo número da nota..." />
          </div>
        </div>
        {error ? (
          <div className="p-4"><ErrorState error={error} /></div>
        ) : view === "grid" ? (
          <CardGrid
            compact
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(p) => p.id}
            empty={empty}
            renderCard={(p) => (
              <Tile onClick={() => open(p)}>
                <div className="flex items-start gap-3">
                  <TileIcon icon={FileText} className="bg-emerald-500/15 text-emerald-400" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Nota fiscal</p>
                    <h3 className="truncate font-semibold tabular-nums text-slate-100" title={p.code}>{p.code}</h3>
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                  <SupplierLine supplier={p.supplier} />
                  <ChevronRight className="size-4 shrink-0 text-slate-600" />
                </div>
              </Tile>
            )}
          />
        ) : (
          <Table
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(p) => p.id}
            onRowClick={open}
            empty={empty}
            columns={[
              {
                header: "Nota",
                cell: (p) => (
                  <span className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400">
                      <FileText className="size-4" />
                    </span>
                    <span className="font-medium tabular-nums text-slate-100">{p.code}</span>
                  </span>
                ),
              },
              { header: "Fornecedor", cell: (p) => <SupplierLine supplier={p.supplier} /> },
              { header: "", className: "w-10", cell: () => <ChevronRight className="size-4 text-slate-600" /> },
            ]}
          />
        )}
        {data && <Pagination page={page} totalPages={data.totalPages} totalItems={data.totalItems} onChange={setPage} />}
      </Card>
      <PurchaseEntryModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
