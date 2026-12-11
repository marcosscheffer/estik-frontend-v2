import { api } from "@/lib/api";
import { cleanParams } from "@/lib/format";
import type { ISODate, PageParams, PageResult, UUID } from "@/types/api";

/*
 * Módulo de rede (backend: network/adapter/in/web).
 * "Dispositivo" é qualquer equipamento com portas (MikroTik, switch...). Um dispositivo pode
 * estar ligado na porta de outro (linkedDevice da interface), formando a topologia.
 */

export interface NetworkFacility {
  id: UUID;
  name: string;
}

export interface NetworkComputer {
  id: UUID;
  name: string;
}

/** NetworkDeviceSummaryResponse */
export interface NetworkDeviceSummary {
  id: UUID;
  name: string;
  quantityPorts: number;
  facility: NetworkFacility | null;
  createdAt: ISODate;
}

/**
 * NetworkInterfaceSummaryResponse. Na busca de interfaces (GET /networks/interfaces) vem tudo.
 * Dentro das portas do dispositivo (NetworkDeviceWebMapper) networkDevice e port vêm null:
 * o dispositivo e a porta são o próprio registro onde a interface está.
 */
export interface NetworkInterfaceSummary {
  id: UUID;
  equipament: string;
  /** Dispositivo que está ligado nesta porta (ex.: switch ligado numa porta do MikroTik). */
  linkedDevice: NetworkDeviceSummary | null;
  ip: string;
  mac: string;
  /** Etiqueta da tomada na parede; null quando o cabo vai direto ao rack. */
  point: string | null;
  ramal: string | null;
  /** Número da porta no dispositivo (sempre preenchido na busca de interfaces). */
  port: number | null;
  /** null = equipamento avulso ou dispositivo (sem computador cadastrado). */
  computer: NetworkComputer | null;
  /** Dispositivo onde a interface está plugada. */
  networkDevice: NetworkDeviceSummary | null;
}

/** NetworkDevicePortResponse: networkInterface null = porta livre. */
export interface NetworkDevicePort {
  id: UUID;
  port: number;
  networkInterface: NetworkInterfaceSummary | null;
}

/** NetworkDeviceResponse */
export interface NetworkDevice extends NetworkDeviceSummary {
  ports: NetworkDevicePort[];
}

/** NetworkDevicePortSummaryResponse */
export interface NetworkDevicePortSummary {
  id: UUID;
  port: number;
  networkDevice: NetworkDeviceSummary | null;
}

/** NetworkInterfaceResponse */
export interface NetworkInterface {
  id: UUID;
  computer: NetworkComputer | null;
  linkedDevice: NetworkDeviceSummary | null;
  equipament: string;
  ramal: string | null;
  mac: string | null;
  point: string | null;
  ip: string;
  networkDevicePort: NetworkDevicePortSummary | null;
  createdAt: ISODate;
}

export interface CreateDeviceRequest {
  name: string;
  quantityPorts: number;
  facilityId: UUID;
}

/** Só um dos três: computerId, linkedDeviceId ou equipament (texto livre). */
export interface CreateInterfaceRequest {
  /** Com computador, o backend usa o nome dele como equipamento. */
  computerId?: UUID;
  /** Com dispositivo, o backend usa o nome dele como equipamento. Um dispositivo só pode estar em uma porta. */
  linkedDeviceId?: UUID;
  networkDevicePortId: UUID;
  /** Obrigatório quando não há computerId nem linkedDeviceId. */
  equipament?: string;
  ramal?: string;
  /** Aceita AA:BB:CC:DD:EE:FF ou AA-BB-CC-DD-EE-FF (o backend salva com ":"). */
  mac: string;
  /** Opcional: omitido quando o cabo vai direto ao rack. */
  point?: string;
  ip: string;
}

export interface DeviceFilters extends PageParams {
  name?: string;
  facilityId?: UUID;
}

export interface InterfaceFilters extends PageParams {
  equipament?: string;
  /** Só as interfaces ligadas neste computador (normalmente 0 ou 1). */
  computerId?: UUID;
  /** Parte do IP (o back busca por "contém"). */
  ip?: string;
  /** Parte do MAC (o back busca por "contém", sem diferenciar maiúscula). */
  mac?: string;
}

/** O banco guarda o MAC como AA:BB:CC:DD:EE:FF e o filtro do back não troca '-' por ':'. */
export const normalizeMac = (mac: string) => mac.trim().toUpperCase().replace(/-/g, ":");

export const devicesService = {
  list: (params: DeviceFilters) =>
    api
      .get<PageResult<NetworkDeviceSummary>>("/networks/devices", { params: cleanParams(params) })
      .then((r) => r.data),
  /** Todos os dispositivos (de 100 em 100, o máximo do back). */
  listAll: async (params: Omit<DeviceFilters, "page" | "size"> = {}) => {
    const items: NetworkDeviceSummary[] = [];
    for (let page = 0; ; page++) {
      const r = await devicesService.list({ ...params, page, size: 100 });
      items.push(...r.items);
      if (page + 1 >= r.totalPages) return items;
    }
  },
  get: (id: UUID) => api.get<NetworkDevice>(`/networks/devices/${id}`).then((r) => r.data),
  create: (body: CreateDeviceRequest) => api.post<NetworkDevice>("/networks/devices", body).then((r) => r.data),
  /** 409 se ainda tiver algo ligado em alguma porta ou se ele estiver ligado na porta de outro. */
  remove: (id: UUID) => api.delete(`/networks/devices/${id}`),
  /**
   * Em qual porta (de qual dispositivo) este dispositivo está ligado.
   * O back não tem filtro por linkedDeviceId; como o equipamento da interface recebe o nome
   * do dispositivo ligado, busca por esse nome e confere o id. Uma requisição só.
   */
  findUplink: async (device: Pick<NetworkDeviceSummary, "id" | "name">) => {
    const r = await interfacesService.list({ equipament: device.name, size: 100 });
    return r.items.find((i) => i.linkedDevice?.id === device.id) ?? null;
  },
};

export const interfacesService = {
  list: (params: InterfaceFilters) =>
    api
      .get<PageResult<NetworkInterfaceSummary>>("/networks/interfaces", {
        params: cleanParams({ ...params, ip: params.ip?.trim(), mac: params.mac && normalizeMac(params.mac) }),
      })
      .then((r) => r.data),
  get: (id: UUID) => api.get<NetworkInterface>(`/networks/interfaces/${id}`).then((r) => r.data),
  /** 409 se a porta já estiver em uso ou se o dispositivo já estiver ligado em outra porta. */
  create: (body: CreateInterfaceRequest) =>
    api.post<NetworkInterface>("/networks/interfaces", body).then((r) => r.data),
  remove: (id: UUID) => api.delete(`/networks/interfaces/${id}`),
};
