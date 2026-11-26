import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Info, Trash2 } from "lucide-react";
import { useApiMutation } from "@/hooks/useApiMutation";
import { categoriesService, itemsService } from "@/services/catalog";
import { stockService } from "@/services/stock";
import { formatNumber } from "@/lib/format";
import { Button, Modal } from "@/components/ui";
import type { UUID } from "@/types/api";

interface Target {
  id: UUID;
  name: string;
}

interface Props {
  kind: "item" | "category";
  target: Target | null;
  onClose: () => void;
  /** chamado depois de apagar (ex.: voltar para Saldos ao apagar a categoria aberta) */
  onDeleted?: () => void;
}

/**
 * Desde a V32 do backend, items.category_id, stock_balance.item_id e stock_movement.item_id são
 * ON DELETE RESTRICT: o banco recusa (409) apagar categoria que ainda tem itens, ou item que já tem
 * saldo/movimentação. Aqui checamos antes e só liberamos o botão quando não tem nada ligado.
 */
export function DeleteCatalogDialog({ kind, target, onClose, onDeleted }: Props) {
  const open = !!target;
  const isCategory = kind === "category";

  // categoria: quantos itens tem
  const categoryInfo = useQuery({
    queryKey: ["delete-impact", "category", target?.id],
    enabled: open && isCategory,
    queryFn: () => itemsService.list({ categoryId: target!.id, size: 1 }).then((r) => r.totalItems),
  });

  // item: em quantos lugares tem saldo (saldo só nasce de movimentação, então sem saldo = sem histórico)
  const itemInfo = useQuery({
    queryKey: ["delete-impact", "item", target?.id],
    enabled: open && !isCategory,
    queryFn: () => stockService.balances({ itemId: target!.id, size: 1 }).then((r) => r.totalItems),
  });

  const info = isCategory ? categoryInfo : itemInfo;
  const linked = info.data ?? 0;
  const blocked = info.isSuccess && linked > 0;

  const remove = useApiMutation({
    mutationFn: () => (isCategory ? categoriesService.remove(target!.id) : itemsService.remove(target!.id)),
    invalidate: [["items"], ["categories"], ["lookup", "items"], ["lookup", "categories"], ["stock"]],
    success: isCategory ? "Categoria apagada" : "Item apagado",
    onSuccess: () => {
      onClose();
      onDeleted?.();
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Apagar ${isCategory ? "a categoria" : "o item"} ${target?.name ?? ""}`}
      description={blocked ? undefined : "Esta ação não pode ser desfeita."}
      footer={
        blocked ? (
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={remove.isPending}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 className="size-4" />}
              loading={remove.isPending}
              disabled={!info.isSuccess}
              onClick={() => remove.mutate()}
            >
              Apagar {isCategory ? "categoria" : "item"}
            </Button>
          </>
        )
      }
    >
      {target && (
        <div className="space-y-4 text-sm text-slate-400">
          {info.isLoading && <p>Verificando o que está ligado a {isCategory ? "esta categoria" : "este item"}…</p>}
          {info.isError && <p>Não deu para verificar agora. Se tiver algo ligado, o servidor vai recusar.</p>}

          {blocked ? (
            <div className="flex gap-3 rounded-lg border border-amber-900/60 bg-amber-950/40 p-3 text-amber-200">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-400" />
              <div className="space-y-1.5">
                {isCategory ? (
                  <>
                    <p className="font-medium">
                      Esta categoria tem {formatNumber(linked)} {linked === 1 ? "item" : "itens"}.
                    </p>
                    <p className="text-amber-200/90">
                      Para apagar, primeiro apague os itens ou mova cada um para outra categoria (editar o item).
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-medium">
                      Este item tem saldo em {formatNumber(linked)} {linked === 1 ? "local" : "locais"}.
                    </p>
                    <p className="text-amber-200/90">
                      Itens com saldo ou histórico de movimentações não podem ser apagados, para não perder o
                      histórico do estoque (inclusive das notas). Se só quer corrigir o nome, use o lápis (editar).
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : (
            info.isSuccess && (
              <div className="flex gap-3 rounded-lg bg-slate-800/60 p-3 text-slate-300">
                <Info className="mt-0.5 size-5 shrink-0 text-slate-400" />
                <p>
                  {isCategory
                    ? "A categoria está vazia. Só ela será apagada."
                    : "O item não tem saldo nem movimentações. Só ele será apagado."}
                </p>
              </div>
            )
          )}
        </div>
      )}
    </Modal>
  );
}
