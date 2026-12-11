import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Check, ExternalLink, Monitor, Search, Unplug, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { access } from "@/lib/permissions";
import { useApiMutation } from "@/hooks/useApiMutation";
import { useDebounce } from "@/hooks/useDebounce";
import { computersService } from "@/services/computers";
import {
  interfacesService,
  switchesService,
  type NetworkInterface,
  type NetworkSwitch,
  type NetworkSwitchPort,
} from "@/services/network";
import { formatDateTime } from "@/lib/format";
import { Button, ConfirmDialog, DetailList, ErrorState, Input, Modal, PageLoader, Select, Tabs, buttonClass } from "@/components/ui";
import { FacilitySelect } from "@/components/LookupSelects";

const required = (msg: string) => z.string().trim().min(1, msg);

/* As mesmas regras do CreateInterfaceRequest (@Pattern), para avisar antes de ir ao servidor. */
const MAC_RE = /^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/;
const IP_RE = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$/;

/* ---------------- Novo switch ---------------- */
const switchSchema = z.object({
  name: required("Informe o nome"),
  facilityId: required("Selecione a unidade"),
  quantityPorts: z.coerce.number<number>().int("Use um número inteiro").min(1, "Pelo menos 1 porta"),
});

type SwitchData = z.infer<typeof switchSchema>;

export function CreateSwitchModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (s: NetworkSwitch) => void;
}) {
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<SwitchData>({
    resolver: zodResolver(switchSchema),
  });
  useEffect(() => {
    if (open) reset({ name: "", facilityId: "", quantityPorts: 24 });
  }, [open, reset]);

  const save = useApiMutation({
    mutationFn: switchesService.create,
    invalidate: [["network"]],
    success: "Switch cadastrado",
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
      title="Novo switch"
      description="As portas são criadas junto, numeradas de 1 até a quantidade."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button form="switch-create" type="submit" loading={save.isPending}>Cadastrar switch</Button>
        </>
      }
    >
      <form id="switch-create" onSubmit={handleSubmit((d) => save.mutate(d))} className="grid gap-4 sm:grid-cols-2">
        <Input label="Nome" placeholder="SW-TI-01" className="sm:col-span-2" {...register("name")} error={errors.name?.message} />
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
          {["8", "16", "24", "48"].map((n) => (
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
    mode: z.enum(["computer", "equipament"]),
    computerId: z.string(),
    equipament: z.string().trim(),
    ip: required("Informe o IP").regex(IP_RE, "IP inválido (ex.: 192.168.0.10)"),
    mac: required("Informe o MAC").regex(MAC_RE, "MAC inválido (ex.: AA:BB:CC:DD:EE:FF)"),
    point: required("Informe o ponto de rede"),
    ramal: z.string().trim(),
    /* switch e porta: já vêm preenchidos quando o modal abre a partir de uma porta do switch */
    // optional: o RHF devolve undefined para select desabilitado (switch sem porta livre)
    switchId: z.string().optional(),
    portId: z.string().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.mode === "computer" && !d.computerId) ctx.addIssue({ code: "custom", path: ["computerId"], message: "Escolha o computador" });
    if (d.mode === "equipament" && !d.equipament) ctx.addIssue({ code: "custom", path: ["equipament"], message: "Informe o equipamento" });
    if (!d.switchId) ctx.addIssue({ code: "custom", path: ["switchId"], message: "Escolha o switch" });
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
 * - pelo switch: `sw` + `port` já escolhidos, escolhe-se o equipamento;
 * - pelo computador: `computer` fixo, escolhe-se aqui o switch (da unidade do PC, se informada) e a porta livre.
 */
export function ConnectPortModal({
  open,
  onClose,
  sw,
  port,
  computer: fixedComputer,
  facilityId,
}: {
  open: boolean;
  onClose: () => void;
  sw?: NetworkSwitch;
  port?: NetworkSwitchPort | null;
  computer?: PickedComputer;
  /** unidade do computador: a lista de switches começa filtrada por ela */
  facilityId?: string;
}) {
  const canListComputers = useAuth().can(access.computers);
  const pickPort = !sw;
  const [computer, setComputer] = useState<PickedComputer | null>(null);
  const [allFacilities, setAllFacilities] = useState(false);
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<ConnectData>({
    resolver: zodResolver(connectSchema),
  });
  const mode = watch("mode");
  const switchId = watch("switchId");
  const portId = watch("portId");

  const fixedId = fixedComputer?.id;
  const fixedName = fixedComputer?.name;
  useEffect(() => {
    if (open) {
      setComputer(fixedId ? { id: fixedId, name: fixedName ?? "" } : null);
      setAllFacilities(false);
      reset({
        mode: fixedId || canListComputers ? "computer" : "equipament",
        computerId: fixedId ?? "",
        equipament: "",
        ip: "",
        mac: "",
        point: "",
        ramal: "",
        switchId: sw?.id ?? "",
        portId: port?.id ?? "",
      });
    }
  }, [open, reset, canListComputers, fixedId, fixedName, sw?.id, port?.id]);

  // só quando o switch é escolhido aqui dentro
  const switchFilter = { facilityId: allFacilities ? undefined : facilityId, size: 100 };
  const switches = useQuery({
    queryKey: ["network", "switches", "list", switchFilter],
    queryFn: () => switchesService.list(switchFilter),
    enabled: open && pickPort,
  });
  const chosen = useQuery({
    queryKey: ["network", "switch", switchId],
    queryFn: () => switchesService.get(switchId!),
    enabled: open && pickPort && !!switchId,
  });
  const freePorts = (chosen.data?.ports ?? []).filter((p) => !p.networkInterface).sort((a, b) => a.port - b.port);
  const portNumber = port?.port ?? freePorts.find((p) => p.id === portId)?.port;

  const save = useApiMutation({
    mutationFn: interfacesService.create,
    invalidate: [["network"]],
    success: (i) => `${i.equipament} conectado na porta ${i.networkSwitchPort?.port ?? portNumber ?? ""}`,
    onSuccess: onClose,
  });

  const submit = (d: ConnectData) => {
    save.mutate({
      networkSwitchPortId: d.portId!,
      ...(d.mode === "computer" ? { computerId: d.computerId } : { equipament: d.equipament }),
      ip: d.ip,
      mac: d.mac.toUpperCase(),
      point: d.point,
      ramal: d.ramal || undefined,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={sw ? `Conectar na porta ${port?.port ?? ""}` : fixedComputer ? `Conectar ${fixedComputer.name}` : "Conectar equipamento"}
      description={sw ? `${sw.name}${sw.facility ? ` · ${sw.facility.name}` : ""}` : "Escolha o switch e uma porta livre."}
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
                ...(canListComputers ? [{ key: "computer" as const, label: "Computador do inventário" }] : []),
                { key: "equipament" as const, label: "Outro equipamento" },
              ]}
            />
          </div>
        )}
        {pickPort && (
          <>
            <Select
              key={switches.isLoading ? "loading" : "ready"}
              label="Switch"
              placeholder={switches.isLoading ? "Carregando..." : "Selecione o switch"}
              options={(switches.data?.items ?? []).map((s) => ({
                value: s.id,
                label: facilityId && !allFacilities ? s.name : `${s.name}${s.facility ? ` · ${s.facility.name}` : ""}`,
              }))}
              {...register("switchId", { onChange: () => setValue("portId", "") })}
              error={errors.switchId?.message}
              hint={
                switches.data && !switches.data.items.length
                  ? facilityId && !allFacilities
                    ? "Nenhum switch na unidade deste computador."
                    : "Nenhum switch cadastrado."
                  : undefined
              }
            />
            <Select
              key={`${switchId}-${chosen.isLoading ? "loading" : "ready"}`}
              label="Porta livre"
              disabled={!switchId || chosen.isLoading || !freePorts.length}
              placeholder={
                !switchId ? "Escolha o switch primeiro" : chosen.isLoading ? "Carregando..." : freePorts.length ? "Selecione a porta" : "Nenhuma porta livre"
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
                    setValue("switchId", "");
                    setValue("portId", "");
                  }}
                  className="size-4 rounded border-slate-600 bg-slate-900 text-brand-600 focus:ring-brand-600"
                />
                Mostrar switches de outras unidades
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
        <Input label="Ponto de rede" placeholder="P-12" {...register("point")} error={errors.point?.message} />
        <Input label="Ramal (opcional)" placeholder="2031" {...register("ramal")} error={errors.ramal?.message} />
      </form>
    </Modal>
  );
}

/* ---------------- Detalhe da interface ---------------- */
export function InterfaceDetailModal({
  interfaceId,
  onClose,
  showSwitchLink = true,
}: {
  interfaceId: string | null;
  onClose: () => void;
  /** no próprio switch o link "Ver no switch" não faz sentido */
  showSwitchLink?: boolean;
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

  const sw = data?.networkSwitchPort?.networkSwitch;

  return (
    <>
      <Modal
        open={!!interfaceId}
        onClose={onClose}
        size="lg"
        title={data?.equipament ?? "Interface de rede"}
        description={data?.networkSwitchPort ? `Porta ${data.networkSwitchPort.port}${sw ? ` do ${sw.name}` : ""}` : undefined}
        footer={
          <>
            {canWrite && data && (
              <Button variant="danger" className="mr-auto" icon={<Unplug className="size-4" />} onClick={() => setConfirm(true)}>
                Desconectar
              </Button>
            )}
            {showSwitchLink && sw && (
              <Link to={`/network/switches/${sw.id}`} onClick={onClose} className={buttonClass("secondary")}>
                <ExternalLink className="size-4" /> Ver no switch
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
            <strong className="text-slate-200">{data?.equipament}</strong> sai da porta {data?.networkSwitchPort?.port}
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
  const sw = data.networkSwitchPort?.networkSwitch;
  return (
    <div className="-mx-5 -my-4">
      <DetailList
        items={[
          {
            label: "Tipo",
            value: data.computer ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300"><Check className="size-3.5" /> Computador do inventário</span>
            ) : (
              <span className="text-sky-300">Outro equipamento</span>
            ),
          },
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
          { label: "Ponto de rede", value: data.point },
          { label: "Ramal", value: data.ramal || "—" },
          { label: "Switch", value: sw?.name ?? "—" },
          { label: "Porta", value: data.networkSwitchPort?.port ?? "—" },
          { label: "Unidade", value: sw?.facility?.name ?? "—" },
          { label: "Conectado em", value: formatDateTime(data.createdAt) },
        ]}
      />
    </div>
  );
}
