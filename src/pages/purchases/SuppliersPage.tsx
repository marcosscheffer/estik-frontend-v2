import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";
import { useFilters } from "@/hooks/useFilters";
import { useApiMutation } from "@/hooks/useApiMutation";
import { suppliersService } from "@/services/purchases";
import { formatDate } from "@/lib/format";
import { Button, Card, ErrorState, Input, Modal, PageHeader, Pagination, SearchInput, Table } from "@/components/ui";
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

export function SuppliersPage() {
  const { filters, page, setFilter, setPage } = useFilters({ name: "" });
  const [creating, setCreating] = useState(false);

  const query = { ...filters, page, size: 20 };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["suppliers", "list", query],
    queryFn: () => suppliersService.list(query),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title="Fornecedores" description="De quem o estoque compra. Cada nota fiscal aponta para um fornecedor."
        actions={<Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>Novo fornecedor</Button>} />
      <Card>
        <div className="border-b border-slate-800 p-4">
          <div className="sm:max-w-sm">
            <SearchInput value={filters.name} onChange={(v) => setFilter("name", v)} placeholder="Buscar por nome" />
          </div>
        </div>
        {error ? <div className="p-4"><ErrorState error={error} /></div> : (
          <Table
            rows={data?.items}
            loading={isLoading || isFetching}
            rowKey={(s) => s.id}
            columns={[
              { header: "Nome", cell: (s) => <span className="font-medium text-slate-100">{s.name}</span> },
              { header: "Cadastrado em", cell: (s) => formatDate(s.createdAt) },
            ]}
          />
        )}
        {data && <Pagination page={page} totalPages={data.totalPages} totalItems={data.totalItems} onChange={setPage} />}
      </Card>
      <SupplierModal open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
