import clsx from "clsx";
import { Router } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { NetworkDevice, NetworkDevicePort } from "@/services/network";

/** Legenda do painel: livre, em uso ou com outro dispositivo ligado. */
export const portLegend = [
  { label: "Livre", swatch: "bg-slate-600" },
  { label: "Em uso", swatch: "bg-emerald-500" },
  { label: "Dispositivo", swatch: "bg-sky-500" },
];

// formato estilizado de RJ45: retângulo com a aba da trava em cima (fileira de cima)
// ou embaixo (fileira de baixo, espelhada como num switch de verdade)
const JACK_TOP = "polygon(0 28%, 28% 28%, 28% 0, 72% 0, 72% 28%, 100% 28%, 100% 100%, 0 100%)";
/** Até esse número de portas o painel usa uma fileira só; acima disso, duas. */
const SINGLE_ROW_MAX = 24;
const JACK_BOTTOM ="polygon(0 0, 100% 0, 100% 72%, 72% 72%, 72% 100%, 28% 100%, 28% 72%, 0 72%)";
/** Até esse número de portas tudo fica numa sequência só (sem quebrar linha); acima disso os blocos quebram. */
const NO_WRAP_MAX = 48;
// largura da porta (px): encolhe até o mínimo pra caber numa linha; abaixo disso rola na horizontal
const JACK_MAX = 28;
const JACK_MIN = 20;
// espaçamentos fixos usados no cálculo da largura (precisam bater com as classes abaixo)
const PORT_PAD = 4; // p-0.5 do botão, dos dois lados
const COL_GAP = 4; // gap-1 entre portas do mesmo grupo
const GROUP_PAD = 12; // px-1.5 do grupo
const GROUP_GAP = 12; // gap-x-3 entre grupos

interface PortProps {
  number: number;
  port?: NetworkDevicePort;
  bottom: boolean;
  selected: boolean;
  onClick?: () => void;
}

function Port({ number, port, bottom, selected, onClick }: PortProps) {
  const name = port?.networkInterface?.equipament;
  const ip = port?.networkInterface?.ip;
  const linked = port?.networkInterface?.linkedDevice ?? null;
  const used = !!name;

  // a dica vai pro body (position: fixed) pra não ser cortada pela rolagem horizontal do painel
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [tip, setTip] = useState<CSSProperties | null>(null);
  const showTip = () => {
    const r = buttonRef.current?.getBoundingClientRect();
    if (!r || !port) return;
    const half = 112; // metade do max-w-56
    const left = Math.min(Math.max(r.left + r.width / 2, half + 8), window.innerWidth - half - 8);
    setTip(bottom ? { left, top: r.bottom + 6 } : { left, bottom: window.innerHeight - r.top + 6 });
  };
  const hideTip = () => setTip(null);
  useEffect(() => {
    if (!tip) return;
    window.addEventListener("scroll", hideTip, true);
    window.addEventListener("resize", hideTip);
    return () => {
      window.removeEventListener("scroll", hideTip, true);
      window.removeEventListener("resize", hideTip);
    };
  }, [tip]);

  // LED + número ficam do lado de fora da fileira (em cima das portas de cima, embaixo das de baixo)
  const label = (
    <div className="flex h-3 items-center justify-center gap-1">
      <span
        aria-hidden
        className={clsx("size-1.5 rounded-full", linked ? "bg-sky-400" : used ? "bg-emerald-400" : "bg-slate-950 ring-1 ring-white/5")}
      />
      <span className="font-mono text-[10px] leading-none tabular-nums text-slate-400">{number}</span>
    </div>
  );

  return (
    <div
      className={clsx("group relative flex flex-col items-center gap-1", !port && "opacity-40")}
      onMouseEnter={showTip}
      onMouseLeave={hideTip}
      onFocus={showTip}
      onBlur={hideTip}
    >
      {!bottom && label}
      <button
        ref={buttonRef}
        type="button"
        onClick={onClick}
        disabled={!onClick}
        aria-label={`Porta ${number} - ${linked ? `dispositivo: ${linked.name}` : used ? `em uso: ${name}` : "livre"}`}
        className={clsx(
          "relative block rounded-sm p-0.5 transition",
          "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-400",
          onClick ? "cursor-pointer" : "cursor-default",
          selected && "ring-2 ring-brand-400",
        )}
      >
        <span
          aria-hidden
          style={{ clipPath: bottom ? JACK_BOTTOM : JACK_TOP, width: `var(--jack, ${JACK_MAX}px)` }}
          className={clsx(
            "block aspect-7/6 transition-[filter,background-color]",
            linked
              ? "bg-sky-500 shadow-[inset_0_-3px_0_rgba(0,0,0,0.22)]"
              : used
                ? "bg-emerald-500 shadow-[inset_0_-3px_0_rgba(0,0,0,0.22)]"
                : "bg-slate-600 shadow-[inset_0_-3px_0_rgba(0,0,0,0.3)]",
            onClick && "group-hover:brightness-125",
          )}
        />
        {/* uplink: outro dispositivo ligado aqui */}
        {linked && (
          <Router
            aria-hidden
            strokeWidth={2.5}
            className={clsx("pointer-events-none absolute left-1/2 size-3 -translate-x-1/2 text-sky-950", bottom ? "top-1" : "bottom-1")}
          />
        )}
      </button>
      {bottom && label}

      {/* dica ao passar o mouse / focar */}
      {port && tip && createPortal(
        <div
          role="tooltip"
          style={tip}
          className="pointer-events-none fixed z-50 w-max max-w-56 -translate-x-1/2 rounded-lg bg-slate-950 px-3 py-2 text-left text-xs shadow-xl ring-1 ring-white/10"
        >
          <p className="font-medium text-slate-100">
            Porta {number}
            {linked && <span className="text-sky-300"> → {linked.name}</span>}
          </p>
          {linked ? (
            <p className="mt-0.5 text-slate-400">
              Dispositivo{linked.facility ? ` · ${linked.facility.name}` : ""}
              {onClick ? " · clique para abrir" : ""}
            </p>
          ) : used ? (
            <>
              <p className="mt-0.5 truncate text-slate-300">{name}</p>
              {ip && <p className="font-mono text-slate-400">{ip}</p>}
            </>
          ) : (
            <p className="mt-0.5 text-slate-400">Livre{onClick ? " · clique para conectar" : ""}</p>
          )}
        </div>,
        document.body,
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
  device: NetworkDevice;
  selectedPortId?: string;
  onPortClick: (port: NetworkDevicePort) => void;
  /** sem permissão de gerenciar: porta livre não é clicável */
  canConnectFree: boolean;
}

/** Painel frontal do dispositivo: chassi, LED de energia e portas RJ45 (uma fileira até 24, duas acima disso). */
export function DeviceFaceplate({ device: sw, selectedPortId, onPortClick, canConnectFree }: FaceplateProps) {
  const byNumber = new Map(sw.ports.map((p) => [p.port, p]));
  const total = Math.max(sw.quantityPorts, ...sw.ports.map((p) => p.port), 0);

  // até 24 portas: uma fileira só, 1..N lado a lado
  const singleRow = total <= SINGLE_ROW_MAX;
  // grupos da fileira única: tudo junto até 8; senão de 8 em 8 (ou de 6 em 6 se encaixar melhor, ex.: 12, 18)
  const groupSize = total <= 8 ? Math.max(total, 1) : total % 8 !== 0 && total % 6 === 0 ? 6 : 8;
  const groups: number[][] = [];
  if (singleRow) {
    for (let n = 1; n <= total; n += groupSize) {
      groups.push(Array.from({ length: Math.min(groupSize, total - n + 1) }, (_, i) => n + i));
    }
  }

  // mais de 24: colunas com ímpar em cima, par embaixo (como nos switches de verdade)
  const columns: [number, number | null][] = [];
  if (!singleRow) for (let n = 1; n <= total; n += 2) columns.push([n, n + 1 <= total ? n + 1 : null]);
  // blocos de 6 colunas (12 portas), com um respiro entre eles
  const blocks: (typeof columns)[] = [];
  for (let i = 0; i < columns.length; i += 6) blocks.push(columns.slice(i, i + 6));

  // até 48 portas: tudo numa linha só. A largura da porta é calculada a partir da largura do painel
  // (container query): encolhe de 28px até 20px; se nem assim couber, o painel rola na horizontal.
  const noWrap = total <= NO_WRAP_MAX;
  const sizes = singleRow ? groups.map((g) => g.length) : blocks.map((b) => b.length);
  const cols = sizes.reduce((a, b) => a + b, 0);
  const fixed = cols * PORT_PAD + sizes.reduce((a, n) => a + (n - 1) * COL_GAP + GROUP_PAD, 0) + Math.max(sizes.length - 1, 0) * GROUP_GAP;
  const portsStyle = noWrap && cols > 0
    ? ({ containerType: "inline-size", "--jack": `clamp(${JACK_MIN}px, calc((100cqw - ${fixed}px) / ${cols}), ${JACK_MAX}px)` } as CSSProperties)
    : undefined;

  const renderPort = (n: number, bottom: boolean) => {
    const port = byNumber.get(n);
    const iface = port?.networkInterface;
    const clickable = !!port && (!!iface || canConnectFree);
    return (
      <Port
        key={n}
        number={n}
        port={port}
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
        <div
          style={portsStyle}
          className={clsx("flex min-w-0 flex-1 gap-x-3", noWrap ? "flex-nowrap overflow-x-auto pb-1" : "flex-wrap gap-y-4")}
        >
          {groups.map((group) => (
            <div key={group[0]} className="flex shrink-0 gap-1 rounded-md bg-slate-950/40 px-1.5 py-1.5 ring-1 ring-white/5 ring-inset">
              {group.map((n) => renderPort(n, false))}
            </div>
          ))}
          {blocks.map((block, i) => (
            <div key={i} className="flex shrink-0 gap-1 rounded-md bg-slate-950/40 px-1.5 py-1.5 ring-1 ring-white/5 ring-inset">
              {block.map(([top, bottom]) => (
                <div key={top} className="flex flex-col gap-1">
                  {renderPort(top, false)}
                  {bottom != null && renderPort(bottom, true)}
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
