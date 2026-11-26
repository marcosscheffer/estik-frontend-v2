import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, FileText, Info } from "lucide-react";
import { purchasesService } from "@/services/purchases";
import { fileSrc } from "@/services/chats";
import { formatDateTime } from "@/lib/format";
import { Card, ErrorState, PageHeader, PageLoader } from "@/components/ui";

export function PurchaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error } = useQuery({
    queryKey: ["purchases", "detail", id],
    queryFn: () => purchasesService.get(id!),
    enabled: !!id,
  });

  if (isLoading) return <PageLoader />;
  if (error || !data) return <ErrorState error={error ?? new Error("Nota não encontrada")} />;

  return (
    <>
      <PageHeader back="/stock/purchases" title={`Nota ${data.code}`} description={data.supplier?.name ?? "Fornecedor não informado"} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            <dt className="text-slate-500">Número</dt>
            <dd className="font-medium text-slate-100">{data.code}</dd>
            <dt className="text-slate-500">Fornecedor</dt>
            <dd className="text-slate-200">{data.supplier?.name ?? "—"}</dd>
            <dt className="text-slate-500">Registrada em</dt>
            <dd className="text-slate-200">{formatDateTime(data.createdAt)}</dd>
          </dl>
        </Card>
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-medium text-slate-300">Arquivo da nota</h3>
          {data.file ? (
            <a
              href={fileSrc(data.file.fileUrl)}
              target="_blank"
              rel="noreferrer"
              title="Abrir em nova aba"
              className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-800/50 px-3 py-2.5 text-sm text-slate-200 hover:bg-slate-800"
            >
              <FileText className="size-5 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1 truncate">{data.file.fileName}</span>
              <ExternalLink className="size-4 shrink-0 text-slate-400" />
            </a>
          ) : (
            <p className="text-sm text-slate-500">Esta nota foi registrada sem arquivo.</p>
          )}
        </Card>
      </div>
      <div className="mt-4 flex gap-3 rounded-lg bg-slate-800/40 p-3 text-sm text-slate-400">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>Os itens desta nota aparecem em Movimentações como entradas. A lista de itens aqui depende de o backend filtrar movimentações por nota.</p>
      </div>
    </>
  );
}
