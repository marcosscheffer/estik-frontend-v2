import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Cable, EthernetPort, Monitor, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { access } from "@/lib/permissions";
import { useApiMutation } from "@/hooks/useApiMutation";
import { interfacesService, switchesService, type NetworkInterface, type NetworkSwitchPort } from "@/services/network";
import { formatDateTime } from "@/lib/format";
import { Button, Card, CardHeader, ConfirmDialog, ErrorState, PageHeader, PageLoader, Table } from "@/components/ui";
import { SwitchFaceplate, portLegend } from "./SwitchFaceplate";
import { ConnectPortModal, InterfaceDetailModal } from "./NetworkModals";

export function SwitchDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuth().can(access.networkWrite);
  const [connectPort, setConnectPort] = useState<NetworkSwitchPort | null>(null);
  const [openInterface, setOpenInterface] = useState<string | null>(null);
  const [selectedPortId, setSelectedPortId] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: sw, isLoading, error } = useQuery({
    queryKey: ["network", "switch", id],
    queryFn: () => switchesService.get(id),
  });

  const ports = useMemo(() => [...(sw?.ports ?? [])].sort((a, b) => a.port - b.port), [sw]);
  const occupied = ports.filter((p) => p.networkInterface);

  // O resumo da porta só traz o nome do equipamento. IP, MAC e se é computador vêm do detalhe
  // de cada interface (GET /networks/interfaces/{id}), que fica no cache para o modal.
  const detailQueries = useQueries({
    queries: occupied.map((p) => ({
      queryKey: ["network", "interface", p.networkInterface!.id],
      queryFn: () => interfacesService.get(p.networkInterface!.id),
      staleTime: 60_000,
    })),
  });
  const details = new Map<string, NetworkInterface>();
  detailQueries.forEach((q) => q.data && details.set(q.data.id, q.data));

  const remove = useApiMutation({
    mutationFn: () => switchesService.remove(id),
    invalidate: [["network", "switches"]],
    success: "Switch apagado",
    onSuccess: () => navigate("/network/switches", { replace: true }),
  });

  if (isLoading) return <PageLoader />;
  if (error || !sw) return <ErrorState error={error ?? new Error("Switch não encontrado")} />;

  const onPortClick = (port: NetworkSwitchPort) => {
    setSelectedPortId(port.id);
    if (port.networkInterface) setOpenInterface(port.networkInterface.id);
    else if (canWrite) setConnectPort(port);
  };
  const usedPct = sw.quantityPorts ? Math.round((occupied.length / sw.quantityPorts) * 100) : 0;
  const counts = {
    computer: occupied.filter((p) => details.get(p.networkInterface!.id)?.computer).length,
    free: ports.length - occupied.length,
  };

  return (
    <>
      <PageHeader
        back="/network/switches"
        title={sw.name}
        description={`${sw.facility?.name ?? "Sem unidade"} · ${sw.quantityPorts} portas · cadastrado em ${formatDateTime(sw.createdAt)}`}
        titleActions={
          canWrite && (
            <Button
              variant="ghost"
              size="sm"
              aria-label="Apagar switch"
              title={occupied.length ? "Desconecte todas as portas antes de apagar" : "Apagar switch"}
              icon={<Trash2 className="size-4" />}
              onClick={() => setConfirmDelete(true)}
            />
          )
        }
      />

      {/* resumo de ocupação */}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Em uso" icon={Cable} value={`${occupied.length} de ${sw.quantityPorts}`}>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" style={{ width: `${usedPct}%` }} />
          </div>
        </Stat>
        <Stat label="Livres" icon={EthernetPort} value={String(counts.free)} />
        <Stat label="Computadores do inventário" icon={Monitor} value={String(counts.computer)} />
      </div>

      <Card className="mb-6">
        <CardHeader
          title="Painel frontal"
          description={canWrite ? "Clique numa porta ocupada para ver os detalhes, ou numa livre para conectar um equipamento." : "Clique numa porta ocupada para ver os detalhes."}
        />
        <div className="px-3 py-6 sm:px-5">
          <SwitchFaceplate
            sw={{ ...sw, ports }}
            details={details}
            selectedPortId={selectedPortId}
            onPortClick={onPortClick}
            canConnectFree={canWrite}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-800 px-5 py-3 text-xs text-slate-400">
          {portLegend.map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5">
              <span className={clsx("size-2.5 rounded-sm", l.swatch)} /> {l.label}
            </span>
          ))}
          <span className="ml-auto text-slate-500">Ímpares em cima, pares embaixo</span>
        </div>
      </Card>

      <Card>
        <CardHeader title="Conexões" description="Tudo o que está ligado neste switch, por porta." />
        <Table
          rows={occupied}
          rowKey={(p) => p.id}
          onRowClick={(p) => onPortClick(p)}
          empty="Nenhuma porta em uso ainda."
          columns={[
            { header: "Porta", cell: (p) => <span className="font-mono tabular-nums text-slate-200">{p.port}</span> },
            {
              header: "Equipamento",
              className: "sm:w-full sm:max-w-0",
              cell: (p) => {
                const d = details.get(p.networkInterface!.id);
                return (
                  <span className="flex min-w-0 items-center gap-2">
                    {d?.computer ? <Monitor className="size-4 shrink-0 text-emerald-400" /> : <Cable className="size-4 shrink-0 text-sky-400" />}
                    <span className="truncate font-medium text-slate-100" title={p.networkInterface!.equipament}>{p.networkInterface!.equipament}</span>
                  </span>
                );
              },
            },
            { header: "IP", cell: (p) => <Mono value={details.get(p.networkInterface!.id)?.ip} /> },
            { header: "MAC", cell: (p) => <Mono value={details.get(p.networkInterface!.id)?.mac} /> },
            { header: "Ponto", cell: (p) => details.get(p.networkInterface!.id)?.point ?? "…" },
            { header: "Ramal", cell: (p) => details.get(p.networkInterface!.id)?.ramal || "—" },
          ]}
        />
      </Card>

      <ConnectPortModal open={!!connectPort} onClose={() => setConnectPort(null)} sw={sw} port={connectPort} />
      <InterfaceDetailModal interfaceId={openInterface} onClose={() => setOpenInterface(null)} showSwitchLink={false} />
      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Apagar switch?"
        message={
          occupied.length ? (
            <>
              <strong className="text-slate-200">{sw.name}</strong> ainda tem {occupied.length}{" "}
              {occupied.length === 1 ? "equipamento ligado" : "equipamentos ligados"}. O servidor só deixa apagar depois de desconectar todas as portas.
            </>
          ) : (
            <>
              <strong className="text-slate-200">{sw.name}</strong> e as {sw.quantityPorts} portas dele serão apagados. Não dá para desfazer.
            </>
          )
        }
        confirmLabel="Apagar switch"
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}

function Stat({ label, value, icon: Icon, children }: { label: string; value: string; icon: React.ComponentType<{ className?: string }>; children?: React.ReactNode }) {
  return (
    <Card className="px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <Icon className="size-3.5" />
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-slate-100">{value}</p>
      {children}
    </Card>
  );
}

function Mono({ value }: { value?: string | null }) {
  return value === undefined ? <span className="text-slate-500">…</span> : <span className="font-mono text-slate-300">{value || "—"}</span>;
}
