import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Building2, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Router, Workflow } from "lucide-react";
import { devicesService, type NetworkDevice, type NetworkDeviceSummary } from "@/services/network";
import { Button, Card, EmptyState, ErrorState, PageHeader } from "@/components/ui";

/*
 * Topologia: árvore montada a partir dos dispositivos e das portas com linkedDevice.
 * Requisições: 1 (ou mais, de 100 em 100) para a lista + 1 detalhe por dispositivo (GET /networks/devices/{id}).
 * O detalhe usa a mesma chave de cache da página do dispositivo, então abrir um nó depois não busca de novo.
 * O back não tem um endpoint de "árvore" nem filtro de interfaces só com linkedDevice; com algumas dezenas
 * de dispositivos isso é tranquilo.
 */

interface TreeNode {
  device: NetworkDeviceSummary;
  /** porta do pai em que este dispositivo está ligado (null = raiz) */
  port: number | null;
  used: number | null;
  children: TreeNode[];
}

interface FacilityGroup {
  id: string;
  name: string;
  roots: TreeNode[];
  count: number;
}

function buildTree(devices: NetworkDeviceSummary[], details: Map<string, NetworkDevice>) {
  const byId = new Map(devices.map((d) => [d.id, d]));
  // pai → filhos (porta + id), e quem tem pai
  const links = new Map<string, { port: number; childId: string }[]>();
  const hasParent = new Set<string>();
  for (const parent of details.values()) {
    for (const p of parent.ports) {
      const child = p.networkInterface?.linkedDevice;
      if (!child || !byId.has(child.id)) continue;
      hasParent.add(child.id);
      const list = links.get(parent.id) ?? [];
      list.push({ port: p.port, childId: child.id });
      links.set(parent.id, list);
    }
  }

  const visited = new Set<string>();
  const make = (id: string, port: number | null): TreeNode => {
    visited.add(id);
    const detail = details.get(id);
    const children = (links.get(id) ?? [])
      .filter((l) => !visited.has(l.childId)) // evita loop se alguém ligou A em B e B em A
      .sort((a, b) => a.port - b.port)
      .map((l) => make(l.childId, l.port));
    return {
      device: byId.get(id)!,
      port,
      used: detail ? detail.ports.filter((p) => p.networkInterface).length : null,
      children,
    };
  };

  const byName = (a: NetworkDeviceSummary, b: NetworkDeviceSummary) => a.name.localeCompare(b.name, "pt-BR");
  const roots = devices.filter((d) => !hasParent.has(d.id)).sort(byName).map((d) => make(d.id, null));
  // sobrou alguém (ciclo)? entra como raiz para não sumir da tela
  for (const d of [...devices].sort(byName)) if (!visited.has(d.id)) roots.push(make(d.id, null));

  const groups = new Map<string, FacilityGroup>();
  const count = (n: TreeNode): number => 1 + n.children.reduce((s, c) => s + count(c), 0);
  for (const r of roots) {
    const key = r.device.facility?.id ?? "none";
    const g = groups.get(key) ?? { id: key, name: r.device.facility?.name ?? "Sem unidade", roots: [], count: 0 };
    g.roots.push(r);
    g.count += count(r);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export function TopologyPage() {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const list = useQuery({
    queryKey: ["network", "devices", "all"],
    queryFn: () => devicesService.listAll(),
  });
  const devices = useMemo(() => list.data ?? [], [list.data]);

  const detailQueries = useQueries({
    queries: devices.map((d) => ({
      queryKey: ["network", "device", d.id],
      queryFn: () => devicesService.get(d.id),
    })),
  });
  const loaded = detailQueries.filter((q) => q.data).length;
  const detailError = detailQueries.find((q) => q.error)?.error;
  const detailsKey = detailQueries.map((q) => q.dataUpdatedAt).join(",");

  const groups = useMemo(() => {
    const details = new Map<string, NetworkDevice>();
    for (const q of detailQueries) if (q.data) details.set(q.data.id, q.data);
    return buildTree(devices, details);
    // detailQueries muda de identidade a cada render; detailsKey só quando algum detalhe chega
  }, [devices, detailsKey]);

  const parentIds = useMemo(() => {
    const ids: string[] = [];
    const walk = (n: TreeNode) => {
      if (n.children.length) ids.push(n.device.id);
      n.children.forEach(walk);
    };
    groups.forEach((g) => g.roots.forEach(walk));
    return ids;
  }, [groups]);

  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const loadingDetails = devices.length > 0 && loaded < devices.length && !detailError;

  return (
    <>
      <PageHeader
        title="Topologia"
        description="Como os dispositivos estão ligados uns nos outros: no topo os que não estão em porta nenhuma (ex.: MikroTik), embaixo o que está em cada porta."
        actions={
          parentIds.length > 0 && (
            <>
              <Button variant="secondary" icon={<ChevronsUpDown className="size-4" />} onClick={() => setCollapsed(new Set())}>
                Expandir tudo
              </Button>
              <Button variant="secondary" icon={<ChevronsDownUp className="size-4" />} onClick={() => setCollapsed(new Set(parentIds))}>
                Recolher tudo
              </Button>
            </>
          )
        }
      />

      {list.error ? (
        <ErrorState error={list.error} />
      ) : list.isLoading ? (
        <Card className="space-y-3 p-5" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-800/60" style={{ marginLeft: i * 24 }} />
          ))}
        </Card>
      ) : !devices.length ? (
        <Card>
          <EmptyState
            icon={<Workflow className="size-5" />}
            title="Nenhum dispositivo cadastrado"
            message="Cadastre os dispositivos e ligue uns nas portas dos outros para ver a topologia aqui."
            action={
              <Link to="/network/devices" className="text-sm text-teal-300 hover:underline">
                Ir para Dispositivos
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {detailError ? (
            <ErrorState error={detailError} />
          ) : loadingDetails ? (
            <p className="text-xs text-slate-500" aria-live="polite">
              Carregando portas… {loaded} de {devices.length} dispositivos
            </p>
          ) : null}
          {groups.map((g) => (
            <Card key={g.id}>
              <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-3">
                <Building2 className="size-4 text-slate-500" />
                <h2 className="text-sm font-medium text-slate-200">{g.name}</h2>
                <span className="ml-auto text-xs tabular-nums text-slate-500">
                  {g.count} {g.count === 1 ? "dispositivo" : "dispositivos"}
                </span>
              </div>
              <ul className="px-3 py-3 sm:px-4">
                {g.roots.map((r) => (
                  <Node key={r.device.id} node={r} facilityId={g.id} collapsed={collapsed} onToggle={toggle} />
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

function Node({
  node,
  facilityId,
  collapsed,
  onToggle,
}: {
  node: TreeNode;
  /** unidade do grupo: só mostra a unidade do nó quando for outra */
  facilityId: string;
  collapsed: Set<string>;
  onToggle: (id: string) => void;
}) {
  const { device, port, used, children } = node;
  const open = !collapsed.has(device.id);
  const pct = used != null && device.quantityPorts ? Math.round((used / device.quantityPorts) * 100) : 0;
  const otherFacility = device.facility && device.facility.id !== facilityId ? device.facility.name : null;

  return (
    <li>
      <div className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-2 hover:bg-slate-800/40">
        {children.length ? (
          <button
            type="button"
            onClick={() => onToggle(device.id)}
            aria-expanded={open}
            aria-label={open ? `Recolher ${device.name}` : `Expandir ${device.name}`}
            className="rounded p-0.5 text-slate-400 hover:bg-white/5 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-brand-400"
          >
            {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
          </button>
        ) : (
          <span className="w-5 shrink-0" aria-hidden />
        )}
        {port != null && (
          <span className="shrink-0 rounded bg-sky-500/10 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-sky-300 ring-1 ring-inset ring-sky-500/25">
            porta {port}
          </span>
        )}
        <Router className={clsx("size-4 shrink-0", port == null ? "text-teal-400" : "text-sky-400")} />
        <Link to={`/network/devices/${device.id}`} className="min-w-0 truncate font-medium text-slate-100 hover:text-teal-300 hover:underline" title={device.name}>
          {device.name}
        </Link>
        {otherFacility && <span className="hidden truncate text-xs text-slate-500 sm:inline">· {otherFacility}</span>}
        {children.length > 0 && !open && (
          <span className="shrink-0 text-xs text-slate-500">
            +{children.length} {children.length === 1 ? "ligado" : "ligados"}
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-2 pl-2" title={used != null ? `${used} de ${device.quantityPorts} portas em uso` : undefined}>
          <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-800 sm:block">
            <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
          </span>
          <span className="text-xs tabular-nums text-slate-400">
            {used ?? "…"}/{device.quantityPorts}
          </span>
        </span>
      </div>
      {children.length > 0 && open && (
        <ul className="ml-[17px] border-l border-slate-800 pl-3">
          {children.map((c) => (
            <Node key={c.device.id} node={c} facilityId={facilityId} collapsed={collapsed} onToggle={onToggle} />
          ))}
        </ul>
      )}
    </li>
  );
}
