import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ExternalLink, FileImage, FileText, FileX2, Package, Trash2, Truck } from "lucide-react";
import { purchasesService } from "@/services/purchases";
import { stockService } from "@/services/stock";
import { fileSrc } from "@/services/chats";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useApiMutation } from "@/hooks/useApiMutation";
import { Button, Card, ConfirmDialog, ErrorState, PageHeader, PageLoader, Table } from "@/components/ui";

/** Um número/infos do resumo da nota. */
function Fact({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-400">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <div className="truncate text-sm font-medium text-slate-100">{children}</div>
      </div>
    </div>
  );
}

function fileKind(type: string, name: string) {
  if (type === "application/pdf" || name.toLowerCase().endsWith(".pdf")) return { label: "PDF", icon: FileText, cls: "bg-red-500/15 text-red-300" };
  if (type.startsWith("image/")) return { label: "Imagem", icon: FileImage, cls: "bg-sky-500/15 text-sky-300" };
  return { label: name.split(".").pop()?.toUpperCase() || "Arquivo", icon: FileText, cls: "bg-slate-700 text-slate-300" };
}

export function PurchaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ["purchases", "detail", id],
    queryFn: () => purchasesService.get(id!),
    enabled: !!id,
  });
  // itens da nota = movimentações de entrada com esse purchaseId (uma por linha da nota)
  const items = useQuery({
    queryKey: ["stock", "movements", { purchaseId: id }],
    queryFn: () => stockService.movements({ purchaseId: id, page: 0, size: 100 }),
    enabled: !!id,
  });
  const remove = useApiMutation({
    mutationFn: () => purchasesService.remove(id!),
    invalidate: [["purchases"], ["stock", "movements"]],
    success: "Nota apagada",
    onSuccess: () => navigate("/stock/purchases", { replace: true }),
  });

  if (isLoading) return <PageLoader />;
  if (error || !data) return <ErrorState error={error ?? new Error("Nota não encontrada")} />;

  const totalUnits = items.data?.items.reduce((sum, m) => sum + m.quantity, 0) ?? 0;
  const kind = data.file ? fileKind(data.file.fileType ?? "", data.file.fileName) : null;

  return (
    <>
      <PageHeader
        back="/stock/purchases"
        title={`Nota ${data.code}`}
        description="Compra registrada e itens que entraram no estoque por ela."
        actions={
          <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={() => setConfirming(true)}>
            Apagar nota
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="grid gap-5 sm:grid-cols-2">
            <Fact icon={Truck} label="Fornecedor">
              {data.supplier ? (
                <Link to="/stock/suppliers" className="hover:text-emerald-300 hover:underline">{data.supplier.name}</Link>
              ) : (
                <span className="italic text-slate-500">Sem fornecedor</span>
              )}
            </Fact>
            <Fact icon={CalendarDays} label="Registrada em">{formatDateTime(data.createdAt)}</Fact>
            <Fact icon={Package} label="Itens diferentes">
              {items.isLoading ? "…" : formatNumber(items.data?.totalItems ?? 0)}
            </Fact>
            <Fact icon={Package} label="Unidades no total">
              {items.isLoading ? "…" : formatNumber(totalUnits)}
            </Fact>
          </div>
        </Card>

        <Card className="flex flex-col p-5">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">Arquivo da nota</p>
          {data.file && kind ? (
            <a
              href={fileSrc(data.file.fileUrl)}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-1 items-center gap-3 rounded-lg bg-slate-800/50 p-3 ring-1 ring-white/[0.06] transition hover:bg-slate-800 hover:ring-white/15"
            >
              <span className={`flex size-11 shrink-0 flex-col items-center justify-center rounded-lg ${kind.cls}`}>
                <kind.icon className="size-5" />
                <span className="text-[9px] font-bold leading-none">{kind.label}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-100">{data.file.fileName}</span>
                <span className="text-xs text-slate-500 group-hover:text-emerald-300">Abrir em nova aba</span>
              </span>
              <ExternalLink className="size-4 shrink-0 text-slate-500 group-hover:text-slate-300" />
            </a>
          ) : (
            <div className="flex flex-1 items-center gap-3 rounded-lg border border-dashed border-slate-700 p-3 text-sm text-slate-500">
              <FileX2 className="size-5 shrink-0" />
              Esta nota foi registrada sem arquivo.
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <div className="border-b border-slate-800 px-4 py-3">
          <h3 className="text-sm font-medium text-slate-200">Itens da nota</h3>
        </div>
        {items.error ? (
          <div className="p-4"><ErrorState error={items.error} /></div>
        ) : (
          <Table
            rows={items.data?.items}
            loading={items.isLoading}
            rowKey={(m) => m.id}
            empty="Nenhum item ligado a esta nota."
            columns={[
              {
                header: "Item",
                cell: (m) => (
                  <span className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-amber-500/15 text-amber-300">
                      <Package className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-100">{m.item.name}</span>
                      {m.item.sku && <span className="block text-xs text-slate-500">{m.item.sku}</span>}
                    </span>
                  </span>
                ),
              },
              { header: "Unidade", cell: (m) => <span className="text-slate-400">{(m.facilityDestination ?? m.facilitySource)?.name ?? "—"}</span> },
              {
                header: "Quantidade",
                className: "text-right",
                cell: (m) => <span className="font-semibold tabular-nums text-emerald-300">+{formatNumber(m.quantity)}</span>,
              },
            ]}
          />
        )}
      </Card>

      <ConfirmDialog
        open={confirming}
        title="Apagar nota"
        danger
        confirmLabel="Apagar nota"
        loading={remove.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() => remove.mutate()}
        message={
          <p>
            Apagar a nota <strong className="text-slate-200">{data.code}</strong>? Os itens que entraram por ela{" "}
            <strong className="text-slate-200">continuam no estoque</strong>, só deixam de estar ligados a esta nota.
          </p>
        }
      />
    </>
  );
}
