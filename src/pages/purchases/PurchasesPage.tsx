import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useFilters } from "@/hooks/useFilters";
import { purchasesService } from "@/services/purchases";
import { Button, Card, ErrorState, PageHeader, Pagination, SearchInput, Table } from "@/components/ui";
import { PurchaseEntryModal } from "./PurchaseEntryModal";

export function PurchasesPage() {
  const navigate = useNavigate();
  const { filters, page, setFilter, setPage } = useFilters({ code: "" });
  const [creating, setCreating] = useState(false);

  const query = { ...filters, page, size: 20 };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["purchases", "list", query],
    queryFn: () => purchasesService.list(query),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Notas fiscais"
        description="Cada nota registra de qual fornecedor os itens vieram. Útil para pedir garantia."
        actions={<Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Nova nota</Button>}
      />
      <Card>
        <div className="border-b border-slate-800 p-4">
          <div className="sm:max-w-sm">
            <SearchInput value={filters.code} onChange={(v) => setFilter("code", v)} placeholder="Buscar pelo número da nota" />
          </div>
        </div>
        {error ? <div className="p-4"><ErrorState error={error} /></div> : (
          <Table
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(p) => p.id}
            onRowClick={(p) => navigate(`/stock/purchases/${p.id}`)}
            empty="Nenhuma nota registrada ainda."
            columns={[
              { header: "Nota", cell: (p) => <span className="font-medium text-slate-100">{p.code}</span> },
              { header: "Fornecedor", cell: (p) => p.supplier?.name ?? "—" },
            ]}
          />
        )}
        {data && <Pagination page={page} totalPages={data.totalPages} totalItems={data.totalItems} onChange={setPage} />}
      </Card>
      <PurchaseEntryModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
