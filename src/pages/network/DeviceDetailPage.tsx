import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowUpRight, Cable, EthernetPort, Monitor, Router, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { access } from "@/lib/permissions";
import { useApiMutation } from "@/hooks/useApiMutation";
import { devicesService, type NetworkDevicePort } from "@/services/network";
import { formatDateTime } from "@/lib/format";
import { Button, Card, CardHeader, ConfirmDialog, ErrorState, PageHeader, PageLoader, Table } from "@/components/ui";
import { DeviceFaceplate, portLegend } from "./DeviceFaceplate";
import { ConnectPortModal, InterfaceDetailModal } from "./NetworkModals";

export function DeviceDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuth().can(access.networkWrite);
  const [connectPort, setConnectPort] = useState<NetworkDevicePort | null>(null);
  const [openInterface, setOpenInterface] = useState<string | null>(null);
  const [selectedPortId, setSelectedPortId] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: device, isLoading, error } = useQuery({
    queryKey: ["network", "device", id],
    queryFn: () => devicesService.get(id),
  });

  // onde este dispositivo está ligado (porta de outro dispositivo); ver devicesService.findUplink
  const uplink = useQuery({
    queryKey: ["network", "device", id, "uplink"],
    queryFn: () => devicesService.findUplink(device!),
    enabled: !!device,
  });

  const ports = useMemo(() => [...(device?.ports ?? [])].sort((a, b) => a.port - b.port), [device]);
  const occupied = ports.filter((p) => p.networkInterface);

  // O resumo de cada porta já traz IP, MAC, ponto, ramal, o computador e o dispositivo ligado; o detalhe
  // (GET /networks/interfaces/{id}) só é buscado pelo modal quando clica numa porta.

  const remove = useApiMutation({
    mutationFn: () => devicesService.remove(id),
    invalidate: [["network", "devices"]],
    success: "Dispositivo apagado",
    onSuccess: () => navigate("/network/devices", { replace: true }),
  });

  if (isLoading) return <PageLoader />;
  if (error || !device) return <ErrorState error={error ?? new Error("Dispositivo não encontrado")} />;

  /** Tabela: sempre abre o detalhe da interface (lá dá para desconectar). */
  const openPort = (port: NetworkDevicePort) => {
    setSelectedPortId(port.id);
    if (port.networkInterface) setOpenInterface(port.networkInterface.id);
    else if (canWrite) setConnectPort(port);
  };
  /** Painel: porta com dispositivo ligado leva para a página dele. */
  const onFaceplateClick = (port: NetworkDevicePort) => {
    const linked = port.networkInterface?.linkedDevice;
    if (linked) navigate(`/network/devices/${linked.id}`);
    else openPort(port);
  };
  const usedPct = device.quantityPorts ? Math.round((occupied.length / device.quantityPorts) * 100) : 0;
  const counts = {
    computer: occupied.filter((p) => p.networkInterface!.computer).length,
    device: occupied.filter((p) => p.networkInterface!.linkedDevice).length,
    free: ports.length - occupied.length,
  };
  const parent = uplink.data?.networkDevice;

  return (
    <>
      <PageHeader
        back="/network/devices"
        title={device.name}
        description={`${device.facility?.name ?? "Sem unidade"} · ${device.quantityPorts} portas · cadastrado em ${formatDateTime(device.createdAt)}`}
        titleActions={
          canWrite && (
            <Button
              variant="ghost"
              size="sm"
              aria-label="Apagar dispositivo"
              title={occupied.length ? "Desconecte todas as portas antes de apagar" : "Apagar dispositivo"}
              icon={<Trash2 className="size-4" />}
              onClick={() => setConfirmDelete(true)}
            />
          )
        }
      />

      {/* uplink: em qual porta de outro dispositivo este aqui está ligado */}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-slate-400">
        <ArrowUpRight className="size-4 text-sky-400" />
        <span>Conectado em:</span>
        {uplink.isLoading ? (
          <span className="h-4 w-40 animate-pulse rounded bg-slate-800" aria-busy="true" />
        ) : parent ? (
          <>
            <Link to={`/network/devices/${parent.id}`} className="font-medium text-sky-300 hover:underline">
              {parent.name}
            </Link>
            <span>porta <span className="font-mono tabular-nums text-slate-200">{uplink.data!.port}</span></span>
            {parent.facility && parent.facility.id !== device.facility?.id && (
              <span className="text-slate-500">· {parent.facility.name}</span>
            )}
          </>
        ) : uplink.error ? (
          <span className="text-slate-500">não foi possível verificar</span>
        ) : (
          <span className="text-slate-500">nenhum dispositivo (topo da rede)</span>
        )}
      </div>

      {/* resumo de ocupação */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Em uso" icon={Cable} value={`${occupied.length} de ${device.quantityPorts}`}>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" style={{ width: `${usedPct}%` }} />
          </div>
        </Stat>
        <Stat label="Livres" icon={EthernetPort} value={String(counts.free)} />
        <Stat label="Computadores do inventário" icon={Monitor} value={String(counts.computer)} />
        <Stat label="Dispositivos ligados" icon={Router} value={String(counts.device)} />
      </div>

      <Card className="mb-6">
        <CardHeader
          title="Painel frontal"
          description={
            canWrite
              ? "Clique numa porta ocupada para ver os detalhes, numa livre para conectar, ou numa azul para abrir o dispositivo ligado nela."
              : "Clique numa porta ocupada para ver os detalhes, ou numa azul para abrir o dispositivo ligado nela."
          }
        />
        <div className="px-3 py-6 sm:px-5">
          <DeviceFaceplate
            device={{ ...device, ports }}
            selectedPortId={selectedPortId}
            onPortClick={onFaceplateClick}
            canConnectFree={canWrite}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-800 px-5 py-3 text-xs text-slate-400">
          {portLegend.map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5">
              <span className={clsx("size-2.5 rounded-sm", l.swatch)} /> {l.label}
            </span>
          ))}
          {device.quantityPorts > 24 && <span className="ml-auto text-slate-500">Ímpares em cima, pares embaixo</span>}
        </div>
      </Card>

      <Card>
        <CardHeader title="Conexões" description="Tudo o que está ligado neste dispositivo, por porta." />
        <Table
          rows={occupied}
          rowKey={(p) => p.id}
          onRowClick={(p) => openPort(p)}
          empty="Nenhuma porta em uso ainda."
          columns={[
            { header: "Porta", cell: (p) => <span className="font-mono tabular-nums text-slate-200">{p.port}</span> },
            {
              header: "Equipamento",
              className: "sm:w-full sm:max-w-0",
              cell: (p) => {
                const i = p.networkInterface!;
                if (i.linkedDevice) {
                  return (
                    <span className="flex min-w-0 items-center gap-2">
                      <Router className="size-4 shrink-0 text-sky-400" />
                      <Link
                        to={`/network/devices/${i.linkedDevice.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="truncate font-medium text-sky-300 hover:underline"
                        title={i.linkedDevice.name}
                      >
                        {i.linkedDevice.name}
                      </Link>
                    </span>
                  );
                }
                return (
                  <span className="flex min-w-0 items-center gap-2">
                    {i.computer ? <Monitor className="size-4 shrink-0 text-emerald-400" /> : <Cable className="size-4 shrink-0 text-slate-400" />}
                    <span className="truncate font-medium text-slate-100" title={i.equipament}>{i.equipament}</span>
                  </span>
                );
              },
            },
            { header: "IP", cell: (p) => <Mono value={p.networkInterface!.ip} /> },
            { header: "MAC", cell: (p) => <Mono value={p.networkInterface!.mac} /> },
            { header: "Ponto", cell: (p) => p.networkInterface!.point || "—" },
            { header: "Ramal", cell: (p) => p.networkInterface!.ramal || "—" },
          ]}
        />
      </Card>

      <ConnectPortModal open={!!connectPort} onClose={() => setConnectPort(null)} device={device} port={connectPort} />
      <InterfaceDetailModal interfaceId={openInterface} onClose={() => setOpenInterface(null)} showDeviceLink={false} />
      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Apagar dispositivo?"
        message={
          occupied.length ? (
            <>
              <strong className="text-slate-200">{device.name}</strong> ainda tem {occupied.length}{" "}
              {occupied.length === 1 ? "equipamento ligado" : "equipamentos ligados"}. O servidor só deixa apagar depois de desconectar todas as portas.
            </>
          ) : parent ? (
            <>
              <strong className="text-slate-200">{device.name}</strong> está ligado na porta {uplink.data!.port} do {parent.name}. O servidor só deixa
              apagar depois de desconectar de lá.
            </>
          ) : (
            <>
              <strong className="text-slate-200">{device.name}</strong> e as {device.quantityPorts} portas dele serão apagados. Não dá para desfazer.
            </>
          )
        }
        confirmLabel="Apagar dispositivo"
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
  return <span className="font-mono text-slate-300">{value || "—"}</span>;
}
