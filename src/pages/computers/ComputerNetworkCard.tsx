import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plug, Unplug } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useApiMutation } from "@/hooks/useApiMutation";
import { access } from "@/lib/permissions";
import { interfacesService, type NetworkInterfaceSummary } from "@/services/network";
import { Button, Card, CardHeader, ConfirmDialog, DetailList, EmptyState, ErrorState } from "@/components/ui";
import { ConnectPortModal } from "@/pages/network/NetworkModals";

/** Mais que isso no resumo de UM computador = backend ignorando o filtro computerId. */
const MAX_PER_COMPUTER = 5;
let warnedIgnoredFilter = false;

/**
 * Seção "Rede" do detalhe do computador: em qual porta de dispositivo ele está ligado.
 * Só aparece com NETWORK_READ (quem chama decide); conectar/desconectar pede NETWORK_MANAGE.
 */
export function ComputerNetworkCard({
  computer,
}: {
  computer: { id: string; name: string; facility?: { id: string } | null };
}) {
  const canWrite = useAuth().can(access.networkWrite);
  const [connectOpen, setConnectOpen] = useState(false);
  const [toRemove, setToRemove] = useState<NetworkInterfaceSummary | null>(null);

  // GET /networks/interfaces?computerId= — normalmente 0 ou 1 interface por computador.
  // O resumo já traz porta, dispositivo, IP, MAC, ponto, ramal e o computador, então não precisa do detalhe.
  const filter = { computerId: computer.id, size: MAX_PER_COMPUTER };
  const list = useQuery({
    queryKey: ["network", "interfaces", "list", filter],
    queryFn: () => interfacesService.list(filter),
  });

  const remove = useApiMutation({
    mutationFn: (id: string) => interfacesService.remove(id),
    invalidate: [["network"]],
    success: "Computador desconectado",
    onSuccess: () => setToRemove(null),
  });

  // Se o backend ignorar o computerId, a lista vem com interfaces de qualquer um.
  // Lista "grande demais" para um computador → trata como vazio; senão só mostra as deste computador.
  const filterIgnored = (list.data?.totalItems ?? 0) > MAX_PER_COMPUTER;
  const items = filterIgnored ? [] : (list.data?.items ?? []);
  const matched = items.filter((i) => i.computer?.id === computer.id);
  const noneMatched = items.length > 0 && matched.length === 0;

  useEffect(() => {
    if ((filterIgnored || noneMatched) && !warnedIgnoredFilter) {
      warnedIgnoredFilter = true;
      console.warn(
        "[ComputerNetworkCard] GET /networks/interfaces parece ignorar o filtro computerId: " +
          "vieram interfaces de outros computadores. Mostrando só as deste computador.",
      );
    }
  }, [filterIgnored, noneMatched]);

  let body: React.ReactNode;
  if (list.isLoading) {
    body = <div className="m-5 h-24 animate-pulse rounded-lg bg-slate-800/60" aria-busy="true" />;
  } else if (list.error) {
    body = <div className="p-4"><ErrorState error={list.error} /></div>;
  } else if (!matched.length) {
    body = (
      <EmptyState
        icon={<Unplug className="size-5" />}
        message="Este computador não está conectado a nenhuma porta."
        action={
          canWrite ? (
            <Button size="sm" icon={<Plug className="size-4" />} onClick={() => setConnectOpen(true)}>
              Conectar
            </Button>
          ) : undefined
        }
      />
    );
  } else {
    body = matched.map((i, idx) => {
      const sw = i.networkDevice;
      return (
        <section key={i.id} className={idx ? "border-t border-slate-800" : undefined}>
          <div className="flex items-center justify-between gap-3 px-5 pt-4">
            <h3 className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {i.port != null ? `Porta ${i.port}` : "Interface"}
              {sw ? ` · ${sw.name}` : ""}
            </h3>
            {canWrite && (
              <Button size="sm" variant="ghost" icon={<Unplug className="size-4" />} onClick={() => setToRemove(i)}>
                Desconectar
              </Button>
            )}
          </div>
          <DetailList
            items={[
              {
                label: "Dispositivo",
                value: sw ? (
                  <Link to={`/network/devices/${sw.id}`} className="text-teal-300 hover:underline">
                    {sw.name}
                  </Link>
                ) : (
                  "—"
                ),
              },
              { label: "Porta", value: <span className="font-mono tabular-nums">{i.port ?? "—"}</span> },
              { label: "IP", value: <span className="font-mono">{i.ip}</span> },
              { label: "MAC", value: <span className="font-mono">{i.mac}</span> },
              { label: "Ponto de rede", value: i.point || "—" },
              { label: "Ramal", value: i.ramal || "—" },
              { label: "Unidade", value: sw?.facility?.name ?? "—" },
            ]}
          />
        </section>
      );
    });
  }

  return (
    <Card>
      <CardHeader title="Rede" description="Porta de dispositivo de rede onde este computador está ligado." />
      {body}

      <ConnectPortModal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        computer={{ id: computer.id, name: computer.name }}
        facilityId={computer.facility?.id}
      />
      <ConfirmDialog
        open={!!toRemove}
        danger
        title="Desconectar computador?"
        message={
          <>
            <strong className="text-slate-200">{computer.name}</strong> sai da porta {toRemove?.port}
            {toRemove?.networkDevice ? ` do ${toRemove.networkDevice.name}` : ""} e a porta fica
            livre. O registro da interface (IP, MAC, ponto) é apagado.
          </>
        }
        confirmLabel="Desconectar"
        loading={remove.isPending}
        onConfirm={() => toRemove && remove.mutate(toRemove.id)}
        onClose={() => setToRemove(null)}
      />
    </Card>
  );
}
