import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Cable, FilterX, Monitor, Router, SearchX } from "lucide-react";
import { useFilters } from "@/hooks/useFilters";
import { interfacesService } from "@/services/network";
import { Button, Card, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Table } from "@/components/ui";
import { InterfaceDetailModal } from "./NetworkModals";

// Um campo de busca só; o seletor diz em qual param do GET /networks/interfaces o texto vai.
type SearchBy = "equipament" | "ip" | "mac";
const searchByOptions: { value: SearchBy; label: string; placeholder: string; notFound: string }[] = [
  { value: "equipament", label: "Equipamento", placeholder: "Buscar pelo nome do equipamento", notFound: "Nenhum equipamento com esse nome." },
  { value: "ip", label: "IP", placeholder: "Buscar por IP (ex.: 10.0.1)", notFound: "Nenhuma interface com esse IP." },
  { value: "mac", label: "MAC", placeholder: "Buscar por MAC (ex.: AA:BB ou aa-bb)", notFound: "Nenhuma interface com esse MAC." },
];

export function InterfacesPage() {
  const [openId, setOpenId] = useState<string | null>(null);
  const { filters, page, setFilters, setPage } = useFilters({ equipament: "", ip: "", mac: "" });
  const [, setParams] = useSearchParams();
  const hasFilters = !!(filters.equipament || filters.ip || filters.mac);

  // O "Buscar por" sai do param que está preenchido na URL, assim recarregar ou compartilhar o link mantém a busca.
  const urlBy: SearchBy = filters.ip ? "ip" : filters.mac ? "mac" : "equipament";
  const [pickedBy, setPickedBy] = useState<SearchBy>(urlBy);
  const by = hasFilters ? urlBy : pickedBy;
  const byOption = searchByOptions.find((o) => o.value === by)!;
  const term = filters[by];

  // Sempre manda só um dos três: limpa os outros e volta pra página 0 (setFilters já apaga o page).
  const search = (nextBy: SearchBy, text: string) =>
    setFilters({ equipament: "", ip: "", mac: "", [nextBy]: text });
  const changeBy = (nextBy: SearchBy) => {
    setPickedBy(nextBy);
    if (term) search(nextBy, term);
  };

  const query = { ...filters, page, size: 20 };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["network", "interfaces", "list", query],
    queryFn: () => interfacesService.list(query),
    placeholderData: keepPreviousData,
  });

  const empty = hasFilters ? (
    <EmptyState
      icon={<SearchX className="size-5" />}
      title="Nenhuma interface encontrada"
      message={byOption.notFound}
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
      message="As interfaces aparecem aqui quando um equipamento é conectado numa porta de dispositivo."
    />
  );

  return (
    <>
      <PageHeader title="Interfaces" description="Todos os equipamentos ligados nos dispositivos de rede, com IP, MAC e ponto de rede." />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-800 p-4">
          <Select
            aria-label="Buscar por"
            className="w-full shrink-0 sm:w-60"
            options={searchByOptions.map(({ value, label }) => ({ value, label: `Buscar por: ${label}` }))}
            value={by}
            onChange={(e) => changeBy(e.target.value as SearchBy)}
          />
          <div className="w-full min-w-56 flex-1">
            <SearchInput value={term} onChange={(v) => search(by, v)} placeholder={byOption.placeholder} />
          </div>
          {hasFilters && (
            <Button
              variant="ghost"
              icon={<FilterX className="size-4" />}
              onClick={() => {
                setPickedBy("equipament");
                setParams(new URLSearchParams(), { replace: true });
              }}
            >
              Limpar
            </Button>
          )}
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
                cell: (i) =>
                  i.linkedDevice ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <Router className="size-4 shrink-0 text-sky-400" />
                      <Link
                        to={`/network/devices/${i.linkedDevice.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="truncate font-medium text-sky-300 hover:underline"
                        title={`Dispositivo: ${i.linkedDevice.name}`}
                      >
                        {i.linkedDevice.name}
                      </Link>
                    </span>
                  ) : (
                    <span className="flex min-w-0 items-center gap-2">
                      {i.computer ? <Monitor className="size-4 shrink-0 text-emerald-400" /> : <Cable className="size-4 shrink-0 text-slate-400" />}
                      <span className="truncate font-medium text-slate-100" title={i.equipament}>{i.equipament}</span>
                    </span>
                  ),
              },
              {
                header: "Dispositivo",
                cell: (i) =>
                  i.networkDevice ? (
                    <Link
                      to={`/network/devices/${i.networkDevice.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-teal-300 hover:underline"
                    >
                      {i.networkDevice.name}
                    </Link>
                  ) : (
                    "—"
                  ),
              },
              { header: "Porta", cell: (i) => <span className="font-mono tabular-nums">{i.port ?? "—"}</span> },
              { header: "IP", cell: (i) => <span className="font-mono">{i.ip}</span> },
              { header: "MAC", cell: (i) => <span className="font-mono text-slate-400">{i.mac}</span> },
              { header: "Ponto", cell: (i) => i.point || "—" },
              { header: "Ramal", cell: (i) => i.ramal || "—" },
              { header: "Unidade", cell: (i) => <span className="text-slate-400">{i.networkDevice?.facility?.name ?? "—"}</span> },
            ]}
          />
        )}
        {data && <Pagination page={page} totalPages={data.totalPages} totalItems={data.totalItems} onChange={setPage} />}
      </Card>
      <InterfaceDetailModal interfaceId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
