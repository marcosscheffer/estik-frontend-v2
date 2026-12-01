import { useEffect, useState } from "react";
import clsx from "clsx";
import { Timer } from "lucide-react";
import { Badge } from "@/components/ui";
import { formatDateTime, formatRelative } from "@/lib/format";
import { slaLabel, slaTone, type Tone } from "@/lib/labels";
import type { TicketSlaResponse } from "@/types/api";

const barColor: Record<Tone, string> = {
  gray: "bg-slate-500",
  blue: "bg-sky-500",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  violet: "bg-violet-500",
};

/** Atualiza a cada minuto para a barra e o "vence em" andarem sozinhos. */
function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/**
 * Prazo (SLA) do chamado. O status vem pronto do backend (slaPolicy);
 * aqui só mostramos as datas e uma barra de quanto do prazo já passou.
 */
export function SlaPanel({ sla }: { sla: TicketSlaResponse }) {
  const now = useNow();
  const status = sla.slaPolicy;
  const tone = slaTone[status];
  const running = status === "ON_TIME" || status === "AT_RISK" || status === "OVERDUE";

  const start = new Date(sla.slaStartAt).getTime();
  const due = new Date(sla.dueAt).getTime();
  const warn = new Date(sla.slaWarnAt).getTime();
  const total = Math.max(due - start, 1);
  const end = running ? now : new Date(sla.resolvedAt ?? sla.cancelledAt ?? now).getTime();
  const used = Math.min(Math.max(((end - start) / total) * 100, 0), 100);
  const warnAt = Math.min(Math.max(((warn - start) / total) * 100, 0), 100);

  let detail: string;
  if (status === "OVERDUE") detail = `Venceu ${formatRelative(sla.dueAt)}`;
  else if (running) detail = `Vence ${formatRelative(sla.dueAt)}`;
  else if (status === "NONE") detail = "Chamado cancelado, o prazo não conta";
  else detail = `Resolvido em ${formatDateTime(sla.resolvedAt)}`;

  return (
    <div className="rounded-lg bg-slate-900/60 px-4 py-3 ring-1 ring-inset ring-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="flex items-center gap-2 text-xs text-slate-500">
          <Timer className="size-3.5" aria-hidden />
          Prazo (SLA)
          <Badge tone={tone}>{slaLabel[status]}</Badge>
        </span>
        <span className={clsx("text-sm", status === "OVERDUE" || status === "BREACHED" ? "text-red-300" : "text-slate-200")}>
          {detail}
        </span>
      </div>

      {status !== "NONE" && (
        <>
          <div
            className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800"
            role="progressbar"
            aria-label="Tempo do prazo já usado"
            aria-valuenow={Math.round(used)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className={clsx("h-full rounded-full", barColor[tone])} style={{ width: `${used}%` }} />
            {/* marca dos 80%: a partir daqui o chamado fica "em risco" */}
            <span className="absolute top-0 h-full w-px bg-slate-400/60" style={{ left: `${warnAt}%` }} aria-hidden />
          </div>
          <div className="mt-1.5 flex justify-between gap-3 text-xs text-slate-500">
            <span>Início {formatDateTime(sla.slaStartAt)}</span>
            <span>Prazo {formatDateTime(sla.dueAt)}</span>
          </div>
        </>
      )}
    </div>
  );
}
