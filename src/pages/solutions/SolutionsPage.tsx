import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BookOpenCheck, ChevronRight, Plus, SearchX } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFilters } from "@/hooks/useFilters";
import { useSpecializationOptions } from "@/hooks/useLookups";
import { access } from "@/lib/permissions";
import { formatDate, formatRelative } from "@/lib/format";
import { solutionPostsService } from "@/services/solutions";
import { Avatar } from "@/pages/tickets/ChatParts";
import { Button, Card, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select } from "@/components/ui";
import { SolutionPostModal } from "./SolutionParts";

export function SolutionsPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const canWrite = can(access.solutionWrite);
  const { filters, page, setFilter, setPage, reset } = useFilters({ title: "", specializationId: "" });
  const [creating, setCreating] = useState(false);
  const areas = useSpecializationOptions();

  const query = { ...filters, page, size: 20 };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["solutions", "posts", query],
    queryFn: () => solutionPostsService.list(query),
    placeholderData: keepPreviousData,
  });
  // o backend não ordena: os mais novos primeiro
  const rows = data?.items.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const filtering = !!(filters.title || filters.specializationId);

  const newButton = canWrite && (
    <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Novo problema</Button>
  );

  return (
    <>
      <PageHeader
        title="Banco de soluções"
        description="Problemas que a equipe já enfrentou e como foram resolvidos. Antes de abrir um chamado, procure aqui."
        actions={newButton}
      />
      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-slate-800 p-4">
          <div className="w-full sm:w-80">
            <SearchInput value={filters.title} onChange={(v) => setFilter("title", v)} placeholder="Buscar pelo título..." />
          </div>
          <Select
            aria-label="Área"
            className="w-full sm:w-56"
            placeholder="Todas as áreas"
            options={areas.data ?? []}
            value={filters.specializationId}
            onChange={(e) => setFilter("specializationId", e.target.value)}
          />
        </div>

        {error ? (
          <div className="p-4"><ErrorState error={error} /></div>
        ) : isLoading && !data ? (
          <ul className="divide-y divide-slate-800" aria-busy="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-4">
                <span className="size-8 animate-pulse rounded-full bg-slate-800" />
                <span className="h-4 flex-1 animate-pulse rounded bg-slate-800" />
              </li>
            ))}
          </ul>
        ) : !rows?.length ? (
          filtering ? (
            <EmptyState
              icon={<SearchX className="size-5" />}
              title="Nenhum problema encontrado"
              message="A busca diferencia maiúsculas de minúsculas. Tente outra palavra ou outra área."
              action={<Button size="sm" variant="secondary" onClick={reset}>Limpar filtros</Button>}
            />
          ) : (
            <EmptyState
              icon={<BookOpenCheck className="size-5" />}
              title="Nenhum problema publicado ainda"
              message="Quando alguém resolver algo que pode voltar a acontecer, publique aqui o problema e a solução."
              action={canWrite && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Novo problema</Button>}
            />
          )
        ) : (
          <ul className={isFetching ? "divide-y divide-slate-800 opacity-60" : "divide-y divide-slate-800"}>
            {rows.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/solutions/${p.id}`}
                  className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-slate-800/40 focus-visible:bg-slate-800/40 focus-visible:outline-none"
                >
                  <Avatar id={p.author.id} name={p.author.username} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-100 group-hover:text-sky-200">{p.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span className="text-slate-400">{p.author.username}</span>
                      <span aria-hidden>·</span>
                      <time dateTime={p.createdAt} title={formatDate(p.createdAt)}>{formatRelative(p.createdAt)}</time>
                    </p>
                  </div>
                  {p.specialization ? (
                    <span className="hidden shrink-0 rounded-md bg-sky-500/10 px-2 py-0.5 text-xs text-sky-300 ring-1 ring-inset ring-sky-500/25 sm:inline">
                      {p.specialization.name}
                    </span>
                  ) : (
                    <span className="hidden shrink-0 text-xs text-slate-600 sm:inline">Sem área</span>
                  )}
                  <ChevronRight className="size-4 shrink-0 text-slate-600 group-hover:text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination page={page} totalPages={data.totalPages} totalItems={data.totalItems} onChange={setPage} />}
      </Card>
      <SolutionPostModal open={creating} onClose={() => setCreating(false)} onSaved={(p) => navigate(`/solutions/${p.id}`)} />
    </>
  );
}
