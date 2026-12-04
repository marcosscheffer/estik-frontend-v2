import { access } from "@/lib/permissions";
import { useAuth } from "@/contexts/AuthContext";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Check, FilterX, Monitor, Plus, Printer, SearchX, X } from "lucide-react";
import clsx from "clsx";
import type { ComputerSummaryResponse } from "@/types/api";
import { useFilters } from "@/hooks/useFilters";
import { useViewMode } from "@/hooks/useViewMode";
import { computersService } from "@/services/computers";
import { formatDateTime, formatRelative } from "@/lib/format";
import { Button, Card, CardGrid, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Table, ViewToggle } from "@/components/ui";
import { ComputerCard } from "./ComputerCard";
import { DepartamentSelect, FacilitySelect } from "@/components/LookupSelects";
import { CreateComputerModal } from "./ComputerModals";

export function ComputersPage() {
  // só quem pode alterar vê os botões de criar/editar (o backend também bloqueia)
  const { can } = useAuth();
  const canWrite = can(access.computerWrite);
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  // modo de seleção para imprimir várias fichas numa folha A4 (a seleção vale entre páginas e filtros)
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  const printSelected = () => {
    // a página de fichas abre em outra aba, busca cada computador e encaixa 9 por folha A4
    window.open(`/computers/fichas?ids=${[...selected].join(",")}`, "_blank");
  };
  const [view, setView] = useViewMode("computers");
  const { filters, page, setFilter, setPage } = useFilters({ name: "", facilityId: "", departamentId: "" });

  const [, setParams] = useSearchParams();
  const hasFilters = !!(filters.name || filters.facilityId || filters.departamentId);
  const clearFilters = () => setParams(new URLSearchParams(), { replace: true });
  const empty = hasFilters ? (
    <EmptyState
      icon={<SearchX className="size-5" />}
      title="Nenhum computador encontrado"
      message="Nenhum computador bate com esses filtros."
      action={<Button size="sm" variant="secondary" icon={<FilterX className="size-4" />} onClick={clearFilters}>Limpar filtros</Button>}
    />
  ) : (
    <EmptyState
      icon={<Monitor className="size-5" />}
      title="Nenhum computador cadastrado"
      message={canWrite ? "Cadastre as máquinas de cada unidade e departamento para acompanhar o inventário." : "Ainda não há computadores cadastrados."}
      action={canWrite ? <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setCreateOpen(true)}>Novo computador</Button> : undefined}
    />
  );

  const query = { ...filters, page, size: 20 };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["computers", "list", query],
    queryFn: () => computersService.list(query),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Computadores"
        description="Inventário de máquinas por unidade e departamento."
        actions={
          <>
            <ViewToggle value={view} onChange={setView} />
            {!selecting && (
              <Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => setSelecting(true)}>
                Imprimir fichas
              </Button>
            )}
            {canWrite && <Button icon={<Plus className="size-4" />} onClick={() => setCreateOpen(true)}>Novo computador</Button>}
          </>
        }
      />
      <Card>
        {selecting && (
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-800 bg-brand-500/10 px-4 py-3">
            <p className="min-w-0 flex-1 text-sm text-slate-300">
              {selected.size === 0
                ? "Clique nos computadores para escolher quais fichas imprimir."
                : `${selected.size} ${selected.size === 1 ? "selecionado" : "selecionados"} · ${Math.ceil(selected.size / 9)} ${Math.ceil(selected.size / 9) === 1 ? "folha A4" : "folhas A4"} (cabem 9 por folha)`}
            </p>
            {!!data?.items.length && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Check className="size-4" />}
                onClick={() => setSelected((prev) => new Set([...prev, ...data.items.map((c) => c.id)]))}
              >
                Marcar a página
              </Button>
            )}
            <Button size="sm" variant="ghost" icon={<X className="size-4" />} onClick={stopSelecting}>
              Cancelar
            </Button>
            <Button size="sm" icon={<Printer className="size-4" />} disabled={selected.size === 0} onClick={printSelected}>
              Imprimir {selected.size > 0 ? `(${selected.size})` : ""}
            </Button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-800 p-4">
          <div className="w-full min-w-56 flex-1">
            <SearchInput value={filters.name} onChange={(v) => setFilter("name", v)} placeholder="Buscar por nome ou patrimônio" />
          </div>
          <FacilitySelect
            className="w-full sm:w-52"
            placeholder="Todas as unidades"
            value={filters.facilityId}
            onChange={(e) => {
              setFilter("facilityId", e.target.value);
              setFilter("departamentId", "");
            }}
          />
          <DepartamentSelect
            className="w-full sm:w-60"
            placeholder="Todos os departamentos"
            facilityId={filters.facilityId}
            value={filters.departamentId}
            onChange={(e) => setFilter("departamentId", e.target.value)}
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
          <CardGrid
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(c) => c.id}
            empty={empty}
            renderCard={(c) =>
              selecting ? (
                <ComputerCard computer={c} selected={selected.has(c.id)} onSelect={() => toggle(c.id)} />
              ) : (
                <ComputerCard computer={c} />
              )
            }
          />
        ) : (
          <Table
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(c) => c.id}
            onRowClick={(c) => (selecting ? toggle(c.id) : navigate(`/computers/${c.id}`))}
            rowClassName={(c) => selecting && selected.has(c.id) && "bg-brand-500/10"}
            empty={empty}
            columns={[
              ...(selecting
                ? [{
                    header: " ",
                    cell: (c: ComputerSummaryResponse) => (
                      <span
                        aria-hidden
                        className={clsx(
                          "flex size-5 items-center justify-center rounded ring-1",
                          selected.has(c.id) ? "bg-brand-600 text-white ring-brand-500" : "text-transparent ring-white/25",
                        )}
                      >
                        <Check className="size-3.5" />
                      </span>
                    ),
                  }]
                : []),
              { header: "Nome", className: "w-full max-w-0", cell: (c) => <span className="block truncate font-medium text-slate-100" title={c.name}>{c.name}</span> },
              { header: "Unidade", cell: (c) => <span className="text-slate-400">{c.facility?.name ?? "—"}</span> },
              { header: "Departamento", cell: (c) => <span className="text-slate-400">{c.departament?.name ?? "—"}</span> },
              { header: "Atualizado", cell: (c) => <span className="text-slate-400" title={formatDateTime(c.updatedAt)}>{formatRelative(c.updatedAt)}</span> },
            ]}
          />
        )}
        {data && <Pagination page={page} totalPages={data.totalPages} totalItems={data.totalItems} onChange={setPage} />}
      </Card>
      <CreateComputerModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(c) => navigate(`/computers/${c.id}`)} />
    </>
  );
}
