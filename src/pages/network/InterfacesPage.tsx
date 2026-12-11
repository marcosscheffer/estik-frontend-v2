import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { Cable, FilterX, Monitor, SearchX } from "lucide-react";
import { useFilters } from "@/hooks/useFilters";
import { interfacesService, type NetworkInterface } from "@/services/network";
import { Button, Card, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Table } from "@/components/ui";
import { InterfaceDetailModal } from "./NetworkModals";

export function InterfacesPage() {
  const [openId, setOpenId] = useState<string | null>(null);
  const { filters, page, setFilter, setPage } = useFilters({ equipament: "" });
  const [, setParams] = useSearchParams();
  const hasFilters = !!filters.equipament;

  const query = { ...filters, page, size: 20 };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["network", "interfaces", "list", query],
    queryFn: () => interfacesService.list(query),
    placeholderData: keepPreviousData,
  });

  // NetworkInterfaceSummaryResponse só tem id, equipamento e switch. Porta, IP, MAC, ponto e ramal
  // vêm do detalhe de cada linha (no máximo 20 por página), que também alimenta o modal.
  const detailQueries = useQueries({
    queries: (data?.items ?? []).map((i) => ({
      queryKey: ["network", "interface", i.id],
      queryFn: () => interfacesService.get(i.id),
      staleTime: 60_000,
    })),
  });
  const details = new Map<string, NetworkInterface>();
  detailQueries.forEach((q) => q.data && details.set(q.data.id, q.data));
  const pending = (v: React.ReactNode, id: string) => (details.has(id) ? v : <span className="text-slate-500">…</span>);

  const empty = hasFilters ? (
    <EmptyState
      icon={<SearchX className="size-5" />}
      title="Nenhuma interface encontrada"
      message="Nenhum equipamento com esse nome."
      action={
        <Button size="sm" variant="secondary" icon={<FilterX className="size-4" />} onClick={() => setParams(new URLSearchParams(), { replace: true })}>
          Limpar busca
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={<Cable className="size-5" />}
      title="Nenhuma interface cadastrada"
      message="As interfaces aparecem aqui quando um equipamento é conectado numa porta de switch."
    />
  );

  return (
    <>
      <PageHeader title="Interfaces" description="Todos os equipamentos ligados nos switches, com IP, MAC e ponto de rede." />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-800 p-4">
          <div className="w-full min-w-56 flex-1">
            <SearchInput value={filters.equipament} onChange={(v) => setFilter("equipament", v)} placeholder="Buscar pelo nome do equipamento" />
          </div>
        </div>
        {error ? (
          <div className="p-4"><ErrorState error={error} /></div>
        ) : (
          <Table
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(i) => i.id}
            onRowClick={(i) => setOpenId(i.id)}
            empty={empty}
            columns={[
              {
                header: "Equipamento",
                className: "sm:w-full sm:max-w-0",
                cell: (i) => {
                  const d = details.get(i.id);
                  return (
                    <span className="flex min-w-0 items-center gap-2">
                      {d?.computer ? <Monitor className="size-4 shrink-0 text-emerald-400" /> : <Cable className="size-4 shrink-0 text-sky-400" />}
                      <span className="truncate font-medium text-slate-100" title={i.equipament}>{i.equipament}</span>
                    </span>
                  );
                },
              },
              {
                header: "Switch",
                cell: (i) =>
                  i.networkSwitch ? (
                    <Link
                      to={`/network/switches/${i.networkSwitch.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-teal-300 hover:underline"
                    >
                      {i.networkSwitch.name}
                    </Link>
                  ) : (
                    "—"
                  ),
              },
              { header: "Porta", cell: (i) => pending(<span className="font-mono tabular-nums">{details.get(i.id)?.networkSwitchPort?.port ?? "—"}</span>, i.id) },
              { header: "IP", cell: (i) => pending(<span className="font-mono">{details.get(i.id)?.ip}</span>, i.id) },
              { header: "MAC", cell: (i) => pending(<span className="font-mono text-slate-400">{details.get(i.id)?.mac || "—"}</span>, i.id) },
              { header: "Ponto", cell: (i) => pending(details.get(i.id)?.point, i.id) },
              { header: "Ramal", cell: (i) => pending(details.get(i.id)?.ramal || "—", i.id) },
              { header: "Unidade", cell: (i) => <span className="text-slate-400">{i.networkSwitch?.facility?.name ?? "—"}</span> },
            ]}
          />
        )}
        {data && <Pagination page={page} totalPages={data.totalPages} totalItems={data.totalItems} onChange={setPage} />}
      </Card>
      <InterfaceDetailModal interfaceId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
