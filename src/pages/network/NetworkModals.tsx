import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Check, ExternalLink, Monitor, Router, Search, Unplug, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { access } from "@/lib/permissions";
import { useApiMutation } from "@/hooks/useApiMutation";
import { useDebounce } from "@/hooks/useDebounce";
import { computersService } from "@/services/computers";
import {
  devicesService,
  interfacesService,
  type NetworkDevice,
  type NetworkDevicePort,
  type NetworkInterface,
} from "@/services/network";
import { formatDateTime } from "@/lib/format";
import { Button, ConfirmDialog, DetailList, ErrorState, Input, Modal, PageLoader, Select, Tabs, buttonClass } from "@/components/ui";
import { FacilitySelect } from "@/components/LookupSelects";

const required = (msg: string) => z.string().trim().min(1, msg);

/* As mesmas regras do CreateInterfaceRequest (@Pattern), para avisar antes de ir ao servidor. */
const MAC_RE = /^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/;
const IP_RE = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$/;

/* ---------------- Novo dispositivo ---------------- */
const deviceSchema = z.object({
  name: required("Informe o nome"),
  facilityId: required("Selecione a unidade"),
  quantityPorts: z.coerce.number<number>().int("Use um número inteiro").min(1, "Pelo menos 1 porta"),
});

type DeviceData = z.infer<typeof deviceSchema>;

export function CreateDeviceModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (d: NetworkDevice) => void;
}) {
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<DeviceData>({
    resolver: zodResolver(deviceSchema),
  });
  useEffect(() => {
    if (open) reset({ name: "", facilityId: "", quantityPorts: 24 });
  }, [open, reset]);

  const save = useApiMutation({
    mutationFn: devicesService.create,
    invalidate: [["network"]],
    success: "Dispositivo cadastrado",
    onSuccess: (s) => {
      onCreated?.(s);
      onClose();
    },
  });
  const ports = watch("quantityPorts");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo dispositivo"
      description="MikroTik, switch ou outro equipamento com portas. As portas são criadas junto, numeradas de 1 até a quantidade."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button form="device-create" type="submit" loading={save.isPending}>Cadastrar dispositivo</Button>
        </>
      }
    >
      <form id="device-create" onSubmit={handleSubmit((d) => save.mutate(d))} className="grid gap-4 sm:grid-cols-2">
        <Input label="Nome" placeholder="SW-TI-01, MK-Matriz" className="sm:col-span-2" {...register("name")} error={errors.name?.message} />
        <FacilitySelect label="Unidade" {...register("facilityId")} error={errors.facilityId?.message} />
        <Input
          label="Quantidade de portas"
          type="number"
          min={1}
          inputMode="numeric"
          {...register("quantityPorts")}
          error={errors.quantityPorts?.message}
        />
        <div className="flex flex-wrap gap-1.5 sm:col-span-2">
          {["5", "8", "16", "24", "48"].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setValue("quantityPorts", Number(n), { shouldValidate: true })}
              className={clsx(
                "rounded-md px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-colors",
                String(ports) === n ? "bg-brand-500/15 text-brand-200 ring-brand-500/40" : "text-slate-400 ring-slate-700 hover:text-slate-200",
              )}
            >
              {n} portas
            </button>
          ))}
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Conectar equipamento numa porta livre ---------------- */
const connectSchema = z
  .object({
    mode: z.enum(["computer", "device", "equipament"]),
    computerId: z.string(),
    linkedDeviceId: z.string(),
    equipament: z.string().trim(),
    ip: required("Informe o IP").regex(IP_RE, "IP inválido (ex.: 192.168.0.10)"),
    mac: required("Informe o MAC").regex(MAC_RE, "MAC inválido (ex.: AA:BB:CC:DD:EE:FF)"),
    point: z.string().trim(),
    ramal: z.string().trim(),
    /* dispositivo e porta: já vêm preenchidos quando o modal abre a partir de uma porta do dispositivo */
    // optional: o RHF devolve undefined para select desabilitado (dispositivo sem porta livre)
    deviceId: z.string().optional(),
    portId: z.string().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.mode === "computer" && !d.computerId) ctx.addIssue({ code: "custom", path: ["computerId"], message: "Escolha o computador" });
    if (d.mode === "device" && !d.linkedDeviceId) ctx.addIssue({ code: "custom", path: ["linkedDeviceId"], message: "Escolha o dispositivo" });
    if (d.mode === "equipament" && !d.equipament) ctx.addIssue({ code: "custom", path: ["equipament"], message: "Informe o equipamento" });
    if (!d.deviceId) ctx.addIssue({ code: "custom", path: ["deviceId"], message: "Escolha o dispositivo" });
    else if (!d.portId) ctx.addIssue({ code: "custom", path: ["portId"], message: "Escolha uma porta livre" });
  });
type ConnectData = z.infer<typeof connectSchema>;
type PickedComputer = { id: string; name: string };

/** Busca de computador para ligar na porta (GET /computers?name=). */
function ComputerPicker({
  value,
  onChange,
  error,
  locked,
}: {
  value: PickedComputer | null;
  onChange: (c: PickedComputer | null) => void;
  error?: string;
  /** computador fixo (modal aberto pela página do computador): sem botão de trocar */
  locked?: boolean;
}) {
  const [text, setText] = useState("");
  const q = useDebounce(text.trim());
  const { data, isFetching } = useQuery({
    queryKey: ["computers", "list", { name: q, size: 8 }],
    queryFn: () => computersService.list({ name: q, size: 8 }),
    enabled: !value,
  });

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-lg bg-emerald-500/10 px-3 py-2 ring-1 ring-inset ring-emerald-500/30">
        <Monitor className="size-4 text-emerald-300" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-100">{value.name}</span>
        {!locked && <button type="button" onClick={() => onChange(null)} className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-slate-100" aria-label="Trocar computador">
          <X className="size-4" />
        </button>}
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-slate-300" htmlFor="computer-search">Computador</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          id="computer-search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Buscar por nome ou patrimônio"
          className={clsx(
            "block h-10 w-full rounded-lg border-0 bg-slate-900 pl-9 pr-3 text-sm text-slate-100 ring-1 ring-inset placeholder:text-slate-500 focus:ring-2 focus:ring-inset focus:ring-brand-600",
            error ? "ring-red-500" : "ring-slate-700",
          )}
        />
      </div>
      <ul className="max-h-44 overflow-y-auto rounded-lg ring-1 ring-inset ring-slate-800">
        {data?.items.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onChange({ id: c.id, name: c.name })}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-800/70"
            >
              <Monitor className="size-4 shrink-0 text-cyan-400" />
              <span className="min-w-0 flex-1 truncate text-slate-200">{c.name}</span>
              <span className="truncate text-xs text-slate-500">{c.departament?.name}</span>
            </button>
          </li>
        ))}
        {!isFetching && data && !data.items.length && <li className="px-3 py-3 text-sm text-slate-500">Nenhum computador encontrado.</li>}
        {isFetching && !data && <li className="px-3 py-3 text-sm text-slate-500">Buscando…</li>}
      </ul>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

/**
 * Conecta um equipamento numa porta livre. Dois jeitos de abrir:
 * - pelo dispositivo: `device` + `port` já escolhidos, escolhe-se o que ligar (computador, outro dispositivo ou equipamento avulso);
 * - pelo computador: `computer` fixo, escolhe-se aqui o dispositivo (da unidade do PC, se informada) e a porta livre.
 */
export function ConnectPortModal({
  open,
  onClose,
  device,
  port,
  computer: fixedComputer,
  facilityId,
}: {
  open: boolean;
  onClose: () => void;
  device?: NetworkDevice;
  port?: NetworkDevicePort | null;
  computer?: PickedComputer;
  /** unidade do computador: a lista de dispositivos começa filtrada por ela */
  facilityId?: string;
}) {
  const canListComputers = useAuth().can(access.computers);
  const pickPort = !device;
  const [computer, setComputer] = useState<PickedComputer | null>(null);
  const [allFacilities, setAllFacilities] = useState(false);
  const [allLinkFacilities, setAllLinkFacilities] = useState(false);
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<ConnectData>({
    resolver: zodResolver(connectSchema),
  });
  const mode = watch("mode");
  const deviceId = watch("deviceId");
  const portId = watch("portId");

  const fixedId = fixedComputer?.id;
  const fixedName = fixedComputer?.name;
  useEffect(() => {
    if (open) {
      setComputer(fixedId ? { id: fixedId, name: fixedName ?? "" } : null);
      setAllFacilities(false);
      setAllLinkFacilities(false);
      reset({
        mode: fixedId || canListComputers ? "computer" : "equipament",
        computerId: fixedId ?? "",
        linkedDeviceId: "",
        equipament: "",
        ip: "",
        mac: "",
        point: "",
        ramal: "",
        deviceId: device?.id ?? "",
        portId: port?.id ?? "",
      });
    }
  }, [open, reset, canListComputers, fixedId, fixedName, device?.id, port?.id]);

  // só quando o dispositivo é escolhido aqui dentro
  const deviceFilter = { facilityId: allFacilities ? undefined : facilityId, size: 100 };
  const devices = useQuery({
    queryKey: ["network", "devices", "list", deviceFilter],
    queryFn: () => devicesService.list(deviceFilter),
    enabled: open && pickPort,
  });
  const chosen = useQuery({
    queryKey: ["network", "device", deviceId],
    queryFn: () => devicesService.get(deviceId!),
    enabled: open && pickPort && !!deviceId,
  });
  const freePorts = (chosen.data?.ports ?? []).filter((p) => !p.networkInterface).sort((a, b) => a.port - b.port);
  const portNumber = port?.port ?? freePorts.find((p) => p.id === portId)?.port;

  // aba "Dispositivo": lista para escolher o que vai ligado na porta (primeiro os da mesma unidade)
  const ownerFacilityId = device?.facility?.id;
  const linkFilter = { facilityId: allLinkFacilities ? undefined : ownerFacilityId, size: 100 };
  const linkable = useQuery({
    queryKey: ["network", "devices", "list", linkFilter],
    queryFn: () => devicesService.list(linkFilter),
    enabled: open && !!device && mode === "device",
  });
  // fora o próprio dono da porta e os que já estão ligados nele
  const alreadyHere = new Set((device?.ports ?? []).map((p) => p.networkInterface?.linkedDevice?.id).filter(Boolean));
  const linkOptions = (linkable.data?.items ?? []).filter((d) => d.id !== device?.id && !alreadyHere.has(d.id));

  const save = useApiMutation({
    mutationFn: interfacesService.create,
    invalidate: [["network"]],
    success: (i) => `${i.equipament} conectado na porta ${i.networkDevicePort?.port ?? portNumber ?? ""}`,
    onSuccess: onClose,
  });

  const submit = (d: ConnectData) => {
    save.mutate({
      networkDevicePortId: d.portId!,
      ...(d.mode === "computer"
        ? { computerId: d.computerId }
        : d.mode === "device"
          ? { linkedDeviceId: d.linkedDeviceId }
          : { equipament: d.equipament }),
      ip: d.ip.trim(),
      // mesmo formato da CHECK do banco: AA:BB:CC:DD:EE:FF
      mac: d.mac.trim().toUpperCase().replace(/-/g, ":"),
      point: d.point || undefined,
      ramal: d.ramal || undefined,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={device ? `Conectar na porta ${port?.port ?? ""}` : fixedComputer ? `Conectar ${fixedComputer.name}` : "Conectar equipamento"}
      description={device ? `${device.name}${device.facility ? ` · ${device.facility.name}` : ""}` : "Escolha o dispositivo e uma porta livre."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button form="port-connect" type="submit" loading={save.isPending}>Conectar</Button>
        </>
      }
    >
      <form id="port-connect" onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2">
        {!fixedComputer && (
          <div className="sm:col-span-2">
            <Tabs
              className="mb-0"
              value={mode ?? "computer"}
              onChange={(k) => setValue("mode", k, { shouldValidate: false })}
              tabs={[
                ...(canListComputers ? [{ key: "computer" as const, label: "Computador" }] : []),
                ...(device ? [{ key: "device" as const, label: "Dispositivo" }] : []),
                { key: "equipament" as const, label: "Outro equipamento" },
              ]}
            />
          </div>
        )}
        {pickPort && (
          <>
            <Select
              key={devices.isLoading ? "loading" : "ready"}
              label="Dispositivo"
              placeholder={devices.isLoading ? "Carregando..." : "Selecione o dispositivo"}
              options={(devices.data?.items ?? []).map((s) => ({
                value: s.id,
                label: facilityId && !allFacilities ? s.name : `${s.name}${s.facility ? ` · ${s.facility.name}` : ""}`,
              }))}
              {...register("deviceId", { onChange: () => setValue("portId", "") })}
              error={errors.deviceId?.message}
              hint={
                devices.data && !devices.data.items.length
                  ? facilityId && !allFacilities
                    ? "Nenhum dispositivo na unidade deste computador."
                    : "Nenhum dispositivo cadastrado."
                  : undefined
              }
            />
            <Select
              key={`${deviceId}-${chosen.isLoading ? "loading" : "ready"}`}
              label="Porta livre"
              disabled={!deviceId || chosen.isLoading || !freePorts.length}
              placeholder={
                !deviceId ? "Escolha o dispositivo primeiro" : chosen.isLoading ? "Carregando..." : freePorts.length ? "Selecione a porta" : "Nenhuma porta livre"
              }
              options={freePorts.map((p) => ({ value: p.id, label: `Porta ${p.port}` }))}
              {...register("portId")}
              error={errors.portId?.message}
              hint={chosen.data ? `${freePorts.length} de ${chosen.data.quantityPorts} portas livres` : undefined}
            />
            {facilityId && (
              <label className="flex items-center gap-2 text-sm text-slate-400 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={allFacilities}
                  onChange={(e) => {
                    setAllFacilities(e.target.checked);
                    setValue("deviceId", "");
                    setValue("portId", "");
                  }}
                  className="size-4 rounded border-slate-600 bg-slate-900 text-brand-600 focus:ring-brand-600"
                />
                Mostrar dispositivos de outras unidades
              </label>
            )}
          </>
        )}
        <div className="sm:col-span-2">
          {mode === "computer" ? (
            <ComputerPicker
              value={computer}
              locked={!!fixedComputer}
              onChange={(c) => {
                setComputer(c);
                setValue("computerId", c?.id ?? "", { shouldValidate: !!c });
              }}
              error={errors.computerId?.message}
            />
          ) : mode === "device" ? (
            <div className="space-y-2">
              <Select
                key={`link-${allLinkFacilities}-${linkable.isLoading ? "loading" : "ready"}`}
                label="Dispositivo ligado nesta porta"
                placeholder={linkable.isLoading ? "Carregando..." : linkOptions.length ? "Selecione o dispositivo" : "Nenhum dispositivo disponível"}
                disabled={linkable.isLoading || !linkOptions.length}
                options={linkOptions.map((d) => ({
                  value: d.id,
                  label: allLinkFacilities || !ownerFacilityId ? `${d.name}${d.facility ? ` · ${d.facility.name}` : ""}` : d.name,
                }))}
                {...register("linkedDeviceId")}
                error={errors.linkedDeviceId?.message}
                hint={
                  linkable.data && !linkOptions.length
                    ? ownerFacilityId && !allLinkFacilities
                      ? "Nenhum outro dispositivo nesta unidade."
                      : "Nenhum outro dispositivo cadastrado."
                    : "Ex.: o switch que recebe rede desta porta. Um dispositivo só pode estar ligado em uma porta."
                }
              />
              {ownerFacilityId && (
                <label className="flex items-center gap-2 text-sm text-slate-400">
                  <input
                    type="checkbox"
                    checked={allLinkFacilities}
                    onChange={(e) => {
                      setAllLinkFacilities(e.target.checked);
                      setValue("linkedDeviceId", "");
                    }}
                    className="size-4 rounded border-slate-600 bg-slate-900 text-brand-600 focus:ring-brand-600"
                  />
                  Mostrar dispositivos de outras unidades
                </label>
              )}
            </div>
          ) : (
            <Input
              label="Equipamento"
              placeholder="Impressora RH, telefone IP, access point…"
              {...register("equipament")}
              error={errors.equipament?.message}
            />
          )}
        </div>
        <Input label="IP" placeholder="192.168.0.10" inputMode="decimal" {...register("ip")} error={errors.ip?.message} />
        <Input
          label="MAC"
          placeholder="AA:BB:CC:DD:EE:FF"
          {...register("mac")}
          error={errors.mac?.message}
          hint="Pode usar : ou -"
        />
        <Input
          label="Ponto de rede (opcional)"
          placeholder="P-12"
          {...register("point")}
          error={errors.point?.message}
          hint="Etiqueta da tomada na parede. Deixe vazio se o cabo vai direto ao rack."
        />
        <Input label="Ramal (opcional)" placeholder="2031" {...register("ramal")} error={errors.ramal?.message} />
      </form>
    </Modal>
  );
}

/* ---------------- Detalhe da interface ---------------- */
export function InterfaceDetailModal({
  interfaceId,
  onClose,
  showDeviceLink = true,
}: {
  interfaceId: string | null;
  onClose: () => void;
  /** no próprio dispositivo o link "Ver no dispositivo" não faz sentido */
  showDeviceLink?: boolean;
}) {
  const canWrite = useAuth().can(access.networkWrite);
  const canSeeComputers = useAuth().can(access.computers);
  const [confirm, setConfirm] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ["network", "interface", interfaceId],
    queryFn: () => interfacesService.get(interfaceId!),
    enabled: !!interfaceId,
  });

  const remove = useApiMutation({
    mutationFn: (id: string) => interfacesService.remove(id),
    invalidate: [["network"]],
    success: "Equipamento desconectado",
    onSuccess: () => {
      setConfirm(false);
      onClose();
    },
  });

  const sw = data?.networkDevicePort?.networkDevice;

  return (
    <>
      <Modal
        open={!!interfaceId}
        onClose={onClose}
        size="lg"
        title={data?.equipament ?? "Interface de rede"}
        description={data?.networkDevicePort ? `Porta ${data.networkDevicePort.port}${sw ? ` do ${sw.name}` : ""}` : undefined}
        footer={
          <>
            {canWrite && data && (
              <Button variant="danger" className="mr-auto" icon={<Unplug className="size-4" />} onClick={() => setConfirm(true)}>
                Desconectar
              </Button>
            )}
            {data?.linkedDevice && (
              <Link to={`/network/devices/${data.linkedDevice.id}`} onClick={onClose} className={buttonClass("secondary")}>
                <Router className="size-4" /> Abrir {data.linkedDevice.name}
              </Link>
            )}
            {showDeviceLink && sw && (
              <Link to={`/network/devices/${sw.id}`} onClick={onClose} className={buttonClass("secondary")}>
                <ExternalLink className="size-4" /> Ver no dispositivo
              </Link>
            )}
            <Button variant="secondary" onClick={onClose}>Fechar</Button>
          </>
        }
      >
        {isLoading ? (
          <PageLoader />
        ) : error ? (
          <ErrorState error={error} />
        ) : data ? (
          <InterfaceDetails data={data} linkComputer={canSeeComputers} onNavigate={onClose} />
        ) : null}
      </Modal>
      <ConfirmDialog
        open={confirm}
        danger
        title="Desconectar equipamento?"
        message={
          <>
            <strong className="text-slate-200">{data?.equipament}</strong> sai da porta {data?.networkDevicePort?.port}
            {sw ? ` do ${sw.name}` : ""} e a porta fica livre. O registro da interface (IP, MAC, ponto) é apagado.
          </>
        }
        confirmLabel="Desconectar"
        loading={remove.isPending}
        onConfirm={() => data && remove.mutate(data.id)}
        onClose={() => setConfirm(false)}
      />
    </>
  );
}

function InterfaceDetails({ data, linkComputer, onNavigate }: { data: NetworkInterface; linkComputer: boolean; onNavigate: () => void }) {
  const sw = data.networkDevicePort?.networkDevice;
  return (
    <div className="-mx-5 -my-4">
      <DetailList
        items={[
          {
            label: "Tipo",
            value: data.computer ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300"><Check className="size-3.5" /> Computador do inventário</span>
            ) : data.linkedDevice ? (
              <span className="inline-flex items-center gap-1.5 text-sky-300"><Router className="size-3.5" /> Dispositivo de rede</span>
            ) : (
              <span className="text-slate-300">Outro equipamento</span>
            ),
          },
          ...(data.linkedDevice
            ? [
                {
                  label: "Dispositivo ligado",
                  value: (
                    <Link to={`/network/devices/${data.linkedDevice.id}`} onClick={onNavigate} className="text-sky-300 hover:underline">
                      {data.linkedDevice.name}
                    </Link>
                  ),
                },
              ]
            : []),
          {
            label: "Computador",
            value: data.computer ? (
              linkComputer ? (
                <Link to={`/computers/${data.computer.id}`} onClick={onNavigate} className="text-brand-300 hover:underline">
                  {data.computer.name}
                </Link>
              ) : (
                data.computer.name
              )
            ) : (
              "—"
            ),
          },
          { label: "IP", value: <span className="font-mono">{data.ip}</span> },
          { label: "MAC", value: data.mac ? <span className="font-mono">{data.mac}</span> : "—" },
          { label: "Ponto de rede", value: data.point || "—" },
          { label: "Ramal", value: data.ramal || "—" },
          { label: "Dispositivo", value: sw?.name ?? "—" },
          { label: "Porta", value: data.networkDevicePort?.port ?? "—" },
          { label: "Unidade", value: sw?.facility?.name ?? "—" },
          { label: "Conectado em", value: formatDateTime(data.createdAt) },
        ]}
      />
    </div>
  );
}
