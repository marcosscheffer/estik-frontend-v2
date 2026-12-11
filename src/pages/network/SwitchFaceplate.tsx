import clsx from "clsx";
import type { NetworkInterface, NetworkSwitch, NetworkSwitchPort } from "@/services/network";

/** Legenda do painel: só livre ou em uso. */
export const portLegend = [
  { label: "Livre", swatch: "bg-slate-600" },
  { label: "Em uso", swatch: "bg-emerald-500" },
];

// formato estilizado de RJ45: retângulo com a aba da trava em cima (fileira de cima)
// ou embaixo (fileira de baixo, espelhada como num switch de verdade)
const JACK_TOP = "polygon(0 28%, 28% 28%, 28% 0, 72% 0, 72% 28%, 100% 28%, 100% 100%, 0 100%)";
const JACK_BOTTOM = "polygon(0 0, 100% 0, 100% 72%, 72% 72%, 72% 100%, 28% 100%, 28% 72%, 0 72%)";

interface PortProps {
  number: number;
  port?: NetworkSwitchPort;
  detail?: NetworkInterface;
  bottom: boolean;
  selected: boolean;
  onClick?: () => void;
}

function Port({ number, port, detail, bottom, selected, onClick }: PortProps) {
  const name = port?.networkInterface?.equipament;
  const used = !!name;

  // LED + número ficam do lado de fora da fileira (em cima das portas de cima, embaixo das de baixo)
  const label = (
    <div className="flex h-3 items-center justify-center gap-1">
      <span
        aria-hidden
        className={clsx("size-1.5 rounded-full", used ? "bg-emerald-400" : "bg-slate-950 ring-1 ring-white/5")}
      />
      <span className="font-mono text-[9px] leading-none tabular-nums text-slate-400">{number}</span>
    </div>
  );

  return (
    <div className={clsx("group relative flex flex-col items-center gap-1", !port && "opacity-40")}>
      {!bottom && label}
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        aria-label={`Porta ${number} - ${used ? `em uso: ${name}` : "livre"}`}
        className={clsx(
          "block rounded-sm p-0.5 transition",
          "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-400",
          onClick ? "cursor-pointer" : "cursor-default",
          selected && "ring-2 ring-brand-400",
        )}
      >
        <span
          aria-hidden
          style={{ clipPath: bottom ? JACK_BOTTOM : JACK_TOP }}
          className={clsx(
            "block h-6 w-7 transition-[filter,background-color]",
            used
              ? "bg-emerald-500 shadow-[inset_0_-3px_0_rgba(0,0,0,0.22)]"
              : "bg-slate-600 shadow-[inset_0_-3px_0_rgba(0,0,0,0.3)]",
            onClick && "group-hover:brightness-125",
          )}
        />
      </button>
      {bottom && label}

      {/* dica ao passar o mouse */}
      {port && (
        <div
          role="tooltip"
          className={clsx(
            "pointer-events-none absolute left-1/2 z-20 hidden w-max max-w-56 -translate-x-1/2 rounded-lg bg-slate-950 px-3 py-2 text-left text-xs shadow-xl ring-1 ring-white/10 group-hover:block group-focus-within:block",
            bottom ? "top-full mt-1.5" : "bottom-full mb-1.5",
          )}
        >
          <p className="font-medium text-slate-100">Porta {number}</p>
          {used ? (
            <>
              <p className="mt-0.5 truncate text-slate-300">{name}</p>
              {detail ? (
                <p className="font-mono text-slate-400">{detail.ip}</p>
              ) : (
                <p className="text-slate-500">Carregando…</p>
              )}
            </>
          ) : (
            <p className="mt-0.5 text-slate-400">Livre{onClick ? " · clique para conectar" : ""}</p>
          )}
        </div>
      )}
    </div>
  );
}

/** Orelha de rack: só uma faixa com dois furos. */
function RackEar({ side }: { side: "left" | "right" }) {
  return (
    <div aria-hidden className={clsx("hidden w-6 shrink-0 flex-col items-center justify-between bg-slate-950/25 py-3 sm:flex", side === "left" ? "rounded-l-lg" : "rounded-r-lg")}>
      <span className="h-2 w-2.5 rounded-full bg-slate-950 ring-1 ring-white/5" />
      <span className="h-2 w-2.5 rounded-full bg-slate-950 ring-1 ring-white/5" />
    </div>
  );
}

interface FaceplateProps {
  sw: NetworkSwitch;
  details: Map<string, NetworkInterface>;
  selectedPortId?: string;
  onPortClick: (port: NetworkSwitchPort) => void;
  /** sem permissão de gerenciar: porta livre não é clicável */
  canConnectFree: boolean;
}

/** Painel frontal do switch: chassi, LED de energia e portas RJ45 em duas fileiras. */
export function SwitchFaceplate({ sw, details, selectedPortId, onPortClick, canConnectFree }: FaceplateProps) {
  const byNumber = new Map(sw.ports.map((p) => [p.port, p]));
  const total = Math.max(sw.quantityPorts, ...sw.ports.map((p) => p.port), 0);

  // colunas: ímpar em cima, par embaixo (como nos switches de verdade)
  const columns: [number, number | null][] = [];
  for (let n = 1; n <= total; n += 2) columns.push([n, n + 1 <= total ? n + 1 : null]);
  // blocos de 6 colunas (12 portas), com um respiro entre eles
  const blocks: (typeof columns)[] = [];
  for (let i = 0; i < columns.length; i += 6) blocks.push(columns.slice(i, i + 6));

  const renderPort = (n: number, bottom: boolean) => {
    const port = byNumber.get(n);
    const iface = port?.networkInterface;
    const clickable = !!port && (!!iface || canConnectFree);
    return (
      <Port
        key={n}
        number={n}
        port={port}
        detail={iface ? details.get(iface.id) : undefined}
        bottom={bottom}
        selected={!!port && port.id === selectedPortId}
        onClick={clickable ? () => onPortClick(port!) : undefined}
      />
    );
  };

  return (
    <div className="flex overflow-visible rounded-lg bg-linear-to-b from-slate-800 to-slate-900 ring-1 ring-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_10px_24px_-12px_rgba(0,0,0,0.6)]">
      <RackEar side="left" />
      <div className="flex min-w-0 flex-1 flex-col gap-4 border-white/5 px-4 py-4 sm:flex-row sm:items-center sm:gap-6 sm:border-x">
        {/* identificação + energia */}
        <div className="flex shrink-0 items-center gap-3 sm:w-32 sm:flex-col sm:items-start sm:gap-2">
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-semibold uppercase tracking-wider text-slate-200" title={sw.name}>
              {sw.name}
            </p>
            <p className="text-[11px] text-slate-500">{total} portas</p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500 sm:ml-0">
            <span aria-hidden className="size-1.5 rounded-full bg-emerald-400" />
            Power
          </span>
        </div>

        {/* portas */}
        <div className="flex flex-wrap gap-x-5 gap-y-4">
          {blocks.map((block, i) => (
            <div key={i} className="flex gap-1 rounded-md bg-slate-950/40 px-1.5 py-1.5 ring-1 ring-white/5">
              {block.map(([top, bottom]) => (
                <div key={top} className="flex flex-col gap-1">
                  {renderPort(top, false)}
                  {bottom != null ? renderPort(bottom, true) : <div className="h-11 w-8" />}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <RackEar side="right" />
    </div>
  );
}
