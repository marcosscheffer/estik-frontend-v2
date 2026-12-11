import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Building2, Clock, EthernetPort, FilterX, Plus, Router, SearchX } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { access } from "@/lib/permissions";
import { useFilters } from "@/hooks/useFilters";
import { useViewMode } from "@/hooks/useViewMode";
import { devicesService, type NetworkDeviceSummary } from "@/services/network";
import { formatDateTime, formatRelative } from "@/lib/format";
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
import { FacilitySelect } from "@/components/LookupSelects";
import { CreateDeviceModal } from "./NetworkModals";

function DeviceCard({ sw }: { sw: NetworkDeviceSummary }) {
  const navigate = useNavigate();
  return (
    <Tile onClick={() => navigate(`/network/devices/${sw.id}`)}>
      <div className="flex items-start gap-3">
        <TileIcon icon={Router} className="bg-teal-500/15 text-teal-300" />
        <div className="min-w-0">
          <h3 className="truncate font-medium text-slate-100" title={sw.name}>{sw.name}</h3>
          <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-400">
            <Building2 className="size-3.5 shrink-0 text-slate-500" /> {sw.facility?.name ?? "—"}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
            <EthernetPort className="size-3.5 shrink-0 text-slate-500" /> {sw.quantityPorts} portas
          </p>
        </div>
      </div>
      {/* miniatura das portas, só decorativa */}
      <div className="flex flex-wrap gap-0.5 rounded bg-zinc-950/60 p-1.5 ring-1 ring-inset ring-black/40" aria-hidden>
        {Array.from({ length: Math.min(sw.quantityPorts, 48) }).map((_, i) => (
          <span key={i} className="h-1.5 w-2 rounded-[1px] bg-zinc-600" />
        ))}
      </div>
      <p className="mt-auto inline-flex items-center gap-1 text-xs text-slate-500">
        <Clock className="size-3.5" /> Cadastrado {formatRelative(sw.createdAt)}
      </p>
    </Tile>
  );
}

export function DevicesPage() {
  const { can } = useAuth();
  const canWrite = can(access.networkWrite);
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const [view, setView] = useViewMode("devices");
  const { filters, page, setFilter, setPage } = useFilters({ name: "", facilityId: "" });
  const [, setParams] = useSearchParams();
  const hasFilters = !!(filters.name || filters.facilityId);
  const clearFilters = () => setParams(new URLSearchParams(), { replace: true });

  const query = { ...filters, page, size: 20 };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["network", "devices", "list", query],
    queryFn: () => devicesService.list(query),
    placeholderData: keepPreviousData,
  });

  const empty = hasFilters ? (
    <EmptyState
      icon={<SearchX className="size-5" />}
      title="Nenhum dispositivo encontrado"
      message="Nenhum dispositivo bate com esses filtros."
      action={<Button size="sm" variant="secondary" icon={<FilterX className="size-4" />} onClick={clearFilters}>Limpar filtros</Button>}
    />
  ) : (
    <EmptyState
      icon={<Router className="size-5" />}
      title="Nenhum dispositivo cadastrado"
      message={canWrite ? "Cadastre os dispositivos de cada unidade (MikroTik, switches...) para mapear o que está ligado em cada porta." : "Ainda não há dispositivos cadastrados."}
      action={canWrite ? <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setCreateOpen(true)}>Novo dispositivo</Button> : undefined}
    />
  );

  return (
    <>
      <PageHeader
        title="Dispositivos"
        description="Dispositivos de rede por unidade (MikroTik, switches...). Abra um para ver as portas e o que está ligado nelas."
        actions={
          <>
            <ViewToggle value={view} onChange={setView} />
            {canWrite && <Button icon={<Plus className="size-4" />} onClick={() => setCreateOpen(true)}>Novo dispositivo</Button>}
          </>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-800 p-4">
          <div className="w-full min-w-56 flex-1">
            <SearchInput value={filters.name} onChange={(v) => setFilter("name", v)} placeholder="Buscar dispositivo pelo nome" />
          </div>
          <FacilitySelect
            filter
            className="w-full sm:w-56"
            placeholder="Todas as unidades"
            value={filters.facilityId}
            onChange={(e) => setFilter("facilityId", e.target.value)}
          />
          {hasFilters && (
            <Button variant="ghost" icon={<FilterX className="size-4" />} onClick={clearFilters}>
              Limpar
            </Button>
          )}
        </div>
        {error ? (
          <div className="p-4"><ErrorState error={error} /></div>
        ) : view === "grid" ? (
          <CardGrid rows={data?.items} loading={isLoading || isFetching} rowKey={(s) => s.id} empty={empty} renderCard={(s) => <DeviceCard sw={s} />} />
        ) : (
          <Table
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(s) => s.id}
            onRowClick={(s) => navigate(`/network/devices/${s.id}`)}
            empty={empty}
            columns={[
              { header: "Nome", className: "w-full max-w-0", cell: (s) => <span className="block truncate font-medium text-slate-100" title={s.name}>{s.name}</span> },
              { header: "Unidade", cell: (s) => <span className="text-slate-400">{s.facility?.name ?? "—"}</span> },
              { header: "Portas", cell: (s) => <span className="tabular-nums text-slate-400">{s.quantityPorts}</span> },
              { header: "Cadastrado", cell: (s) => <span className="text-slate-400" title={formatDateTime(s.createdAt)}>{formatRelative(s.createdAt)}</span> },
            ]}
          />
        )}
        {data && <Pagination page={page} totalPages={data.totalPages} totalItems={data.totalItems} onChange={setPage} />}
      </Card>
      <CreateDeviceModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(s) => navigate(`/network/devices/${s.id}`)} />
    </>
  );
}
