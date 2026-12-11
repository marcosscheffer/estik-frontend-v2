import { api } from "@/lib/api";
import { cleanParams } from "@/lib/format";
import type { ISODate, PageParams, PageResult, UUID } from "@/types/api";

/*
 * Módulo de rede (backend: network/adapter/in/web).
 * Atenção: no backend a rota é "/networks/switchs" (com "s" no fim), não "switches".
 */

export interface NetworkFacility {
  id: UUID;
  name: string;
}

export interface NetworkComputer {
  id: UUID;
  name: string;
}

/** NetworkSwitchSummaryResponse */
export interface NetworkSwitchSummary {
  id: UUID;
  name: string;
  quantityPorts: number;
  facility: NetworkFacility | null;
  createdAt: ISODate;
}

/**
 * NetworkInterfaceSummaryResponse. Na busca de interfaces (GET /networks/interfaces) vem tudo.
 * Dentro das portas do switch (NetworkSwitchWebMapper) networkSwitch e port vêm null:
 * o switch e a porta são o próprio registro onde a interface está.
 */
export interface NetworkInterfaceSummary {
  id: UUID;
  equipament: string;
  ip: string;
  mac: string;
  point: string;
  ramal: string | null;
  /** Número da porta no switch (sempre preenchido na busca de interfaces). */
  port: number | null;
  /** null = equipamento avulso (sem computador cadastrado). */
  computer: NetworkComputer | null;
  networkSwitch: NetworkSwitchSummary | null;
}

/** NetworkSwitchPortResponse: networkInterface null = porta livre. */
export interface NetworkSwitchPort {
  id: UUID;
  port: number;
  networkInterface: NetworkInterfaceSummary | null;
}

/** NetworkSwitchResponse */
export interface NetworkSwitch extends NetworkSwitchSummary {
  ports: NetworkSwitchPort[];
}

/** NetworkSwitchPortSummaryResponse */
export interface NetworkSwitchPortSummary {
  id: UUID;
  port: number;
  networkSwitch: NetworkSwitchSummary | null;
}

/** NetworkInterfaceResponse */
export interface NetworkInterface {
  id: UUID;
  computer: NetworkComputer | null;
  equipament: string;
  ramal: string | null;
  mac: string | null;
  point: string;
  ip: string;
  networkSwitchPort: NetworkSwitchPortSummary | null;
  createdAt: ISODate;
}

export interface CreateSwitchRequest {
  name: string;
  quantityPorts: number;
  facilityId: UUID;
}

export interface CreateInterfaceRequest {
  /** Com computador, o backend usa o nome dele como equipamento. */
  computerId?: UUID;
  networkSwitchPortId: UUID;
  /** Obrigatório quando não há computerId. */
  equipament?: string;
  ramal?: string;
  /** Aceita AA:BB:CC:DD:EE:FF ou AA-BB-CC-DD-EE-FF (o backend salva com ":"). */
  mac: string;
  point: string;
  ip: string;
}

export interface SwitchFilters extends PageParams {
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

export const switchesService = {
  list: (params: SwitchFilters) =>
    api
      .get<PageResult<NetworkSwitchSummary>>("/networks/switchs", { params: cleanParams(params) })
      .then((r) => r.data),
  get: (id: UUID) => api.get<NetworkSwitch>(`/networks/switchs/${id}`).then((r) => r.data),
  create: (body: CreateSwitchRequest) => api.post<NetworkSwitch>("/networks/switchs", body).then((r) => r.data),
  /** 409 se ainda tiver equipamento ligado em alguma porta. */
  remove: (id: UUID) => api.delete(`/networks/switchs/${id}`),
};

export const interfacesService = {
  list: (params: InterfaceFilters) =>
    api
      .get<PageResult<NetworkInterfaceSummary>>("/networks/interfaces", {
        params: cleanParams({ ...params, ip: params.ip?.trim(), mac: params.mac && normalizeMac(params.mac) }),
      })
      .then((r) => r.data),
  get: (id: UUID) => api.get<NetworkInterface>(`/networks/interfaces/${id}`).then((r) => r.data),
  /** 409 se a porta já estiver em uso. */
  create: (body: CreateInterfaceRequest) =>
    api.post<NetworkInterface>("/networks/interfaces", body).then((r) => r.data),
  remove: (id: UUID) => api.delete(`/networks/interfaces/${id}`),
};
