import { useEffect, useState } from "react";
import clsx from "clsx";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, SearchX, Trash2, Truck } from "lucide-react";
import { useViewMode } from "@/hooks/useViewMode";
import { useFilters } from "@/hooks/useFilters";
import { useApiMutation } from "@/hooks/useApiMutation";
import { suppliersService } from "@/services/purchases";
import { formatDate } from "@/lib/format";
import {
  Button,
  Card,
  CardGrid,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Table,
  Tile,
  ViewToggle,
} from "@/components/ui";
import type { SupplierResponse } from "@/types/api";

const schema = z.object({
  // a coluna suppliers.name é VARCHAR(100)
  name: z.string().trim().min(1, "Informe o nome").max(100, "No máximo 100 caracteres"),
});
type FormData = z.infer<typeof schema>;

/** Cadastro de fornecedor. Também é aberto de dentro do formulário da nota. */
export function SupplierModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (s: SupplierResponse) => void;
}) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (open) reset({ name: "" });
  }, [open, reset]);

  const save = useApiMutation({
    mutationFn: (d: FormData) => suppliersService.create(d),
    invalidate: [["suppliers"], ["lookup", "suppliers"]],
    success: "Fornecedor cadastrado",
    onSuccess: (s) => {
      onCreated?.(s);
      onClose();
    },
  });

  return (
    <Modal open={open} onClose={onClose} title="Novo fornecedor"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button form="supplier-form" type="submit" loading={save.isPending}>Salvar</Button></>}>
      <form id="supplier-form" onSubmit={(e) => { e.stopPropagation(); handleSubmit((d) => save.mutate(d))(e); }} className="space-y-4">
        <Input label="Nome" autoFocus {...register("name")} error={errors.name?.message} />
      </form>
    </Modal>
  );
}

/** Cores fixas por fornecedor (mesmo nome = mesma cor). */
const AVATAR_COLORS = [
  "bg-emerald-500/15 text-emerald-300",
  "bg-sky-500/15 text-sky-300",
  "bg-amber-500/15 text-amber-300",
  "bg-violet-500/15 text-violet-300",
  "bg-pink-500/15 text-pink-300",
  "bg-teal-500/15 text-teal-300",
];

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter((w) => w.length > 2 || /^[A-Z0-9]/.test(w));
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || name.slice(0, 2).toUpperCase();
}

function SupplierAvatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  return (
    <span
      className={clsx(
        "flex shrink-0 items-center justify-center rounded-lg font-semibold",
        size === "md" ? "size-10 text-sm" : "size-8 text-xs",
        AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length],
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function SuppliersPage() {
  const { filters, page, setFilter, setPage } = useFilters({ name: "" });
  const [view, setView] = useViewMode("suppliers");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<SupplierResponse | null>(null);
  const remove = useApiMutation({
    mutationFn: (id: string) => suppliersService.remove(id),
    invalidate: [["suppliers"], ["lookup", "suppliers"], ["purchases"]],
    success: "Fornecedor apagado",
    onSuccess: () => setDeleting(null),
  });

  const query = { ...filters, page, size: 20 };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["suppliers", "list", query],
    queryFn: () => suppliersService.list(query),
    placeholderData: keepPreviousData,
  });

  const deleteButton = (s: SupplierResponse) => (
    <Button
      size="sm"
      variant="ghost"
      className="text-slate-500 hover:text-red-300"
      icon={<Trash2 className="size-4" />}
      onClick={(e) => {
        e.stopPropagation();
        setDeleting(s);
      }}
      aria-label={`Apagar ${s.name}`}
      title="Apagar fornecedor"
    />
  );

  const empty = filters.name ? (
    <EmptyState icon={<SearchX className="size-5" />} title="Nenhum fornecedor encontrado" message={`Nenhum fornecedor com "${filters.name}".`} />
  ) : (
    <EmptyState
      icon={<Truck className="size-5" />}
      title="Nenhum fornecedor ainda"
      message="Cadastre as lojas de quem vocês compram. Toda nota fiscal aponta para um fornecedor."
      action={<Button size="sm" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Novo fornecedor</Button>}
    />
  );

  return (
    <>
      <PageHeader
        title="Fornecedores"
        description="Lojas e empresas de quem o estoque compra. Cada nota fiscal aponta para um fornecedor."
        actions={
          <>
            <ViewToggle value={view} onChange={setView} />
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Novo fornecedor</Button>
          </>
        }
      />
      <Card>
        <div className="border-b border-slate-800 p-4">
          <div className="w-full sm:w-80">
            <SearchInput value={filters.name} onChange={(v) => setFilter("name", v)} placeholder="Buscar fornecedor..." />
          </div>
        </div>
        {error ? (
          <div className="p-4"><ErrorState error={error} /></div>
        ) : view === "grid" ? (
          <CardGrid
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(s) => s.id}
            empty={empty}
            renderCard={(s) => (
              <Tile className="group">
                <div className="flex items-start gap-3">
                  <SupplierAvatar name={s.name} />
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 font-medium leading-snug text-slate-100" title={s.name}>{s.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">Desde {formatDate(s.createdAt)}</p>
                  </div>
                  <div className="-mr-2 -mt-1 opacity-60 transition group-hover:opacity-100">{deleteButton(s)}</div>
                </div>
              </Tile>
            )}
          />
        ) : (
          <Table
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(s) => s.id}
            empty={empty}
            columns={[
              {
                header: "Fornecedor",
                cell: (s) => (
                  <span className="flex items-center gap-3">
                    <SupplierAvatar name={s.name} size="sm" />
                    <span className="font-medium text-slate-100">{s.name}</span>
                  </span>
                ),
              },
              { header: "Cadastrado em", cell: (s) => <span className="text-slate-400">{formatDate(s.createdAt)}</span> },
              { header: "", className: "w-12 text-right", cell: deleteButton },
            ]}
          />
        )}
        {data && <Pagination page={page} totalPages={data.totalPages} totalItems={data.totalItems} onChange={setPage} />}
      </Card>
      <SupplierModal open={creating} onClose={() => setCreating(false)} />
      <ConfirmDialog
        open={!!deleting}
        title="Apagar fornecedor"
        danger
        confirmLabel="Apagar fornecedor"
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        message={
          <p>
            Apagar <strong className="text-slate-200">{deleting?.name}</strong>? As notas desse fornecedor continuam
            existindo, mas ficam como "Sem fornecedor".
          </p>
        }
      />
    </>
  );
}
