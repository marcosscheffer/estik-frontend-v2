import { useNavigate } from "react-router-dom";
import clsx from "clsx";
import { Building2, Check, Clock, Monitor, Network } from "lucide-react";
import { formatRelative } from "@/lib/format";
import { Tile, TileIcon } from "@/components/ui";
import type { ComputerSummaryResponse } from "@/types/api";

/**
 * Card de computador usado na lista e no detalhe do departamento.
 * Com `onSelect` (modo de seleção para imprimir fichas) o clique marca/desmarca em vez de abrir o computador.
 */
export function ComputerCard({
  computer: c,
  selected,
  onSelect,
}: {
  computer: ComputerSummaryResponse;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const navigate = useNavigate();
  return (
    <Tile
      onClick={onSelect ?? (() => navigate(`/computers/${c.id}`))}
      className={clsx(selected && "bg-brand-500/10! ring-2! ring-brand-500! hover:ring-brand-400!")}
    >
      <div className="flex items-start gap-3">
        {onSelect ? (
          <span
            aria-hidden
            className={clsx(
              "flex size-10 shrink-0 items-center justify-center rounded-lg ring-1",
              selected ? "bg-brand-600 text-white ring-brand-500" : "bg-slate-800 text-transparent ring-white/15",
            )}
          >
            <Check className="size-5" />
          </span>
        ) : (
          <TileIcon icon={Monitor} />
        )}
        <div className="min-w-0">
          <h3 className="truncate font-medium text-slate-100" title={c.name}>{c.name}</h3>
          <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-400">
            <Building2 className="size-3.5 shrink-0 text-slate-500" /> {c.facility?.name ?? "—"}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-400">
            <Network className="size-3.5 shrink-0 text-slate-500" /> {c.departament?.name ?? "—"}
          </p>
        </div>
      </div>
      <p className="mt-auto inline-flex items-center gap-1 text-xs text-slate-500">
        <Clock className="size-3.5" /> Atualizado {formatRelative(c.updatedAt)}
      </p>
    </Tile>
  );
}
