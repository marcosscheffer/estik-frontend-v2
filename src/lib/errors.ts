import { AxiosError } from "axios";
import type { ErrorResponse } from "@/types/api";

/** Extrai uma mensagem legível do ErrorResponse do GlobalExceptionHandler. */
export function getErrorMessage(error: unknown, fallback = "Algo deu errado"): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ErrorResponse | undefined;
    if (!error.response) return "Não foi possível falar com o servidor. O backend está rodando?";
    if (data?.fields && Object.keys(data.fields).length) {
      return Object.entries(data.fields)
        .map(([field, msg]) => `${field}: ${msg}`)
        .join(" · ");
    }
    const status = error.response.status;
    const url = error.config?.url ?? "";
    if (status === 403 && !data?.message) {
      return "Você não tem permissão para fazer isso.";
    }
    // @Version no Ticket: outra pessoa mexeu no chamado ao mesmo tempo
    if (status === 409 && url.startsWith("/tickets")) {
      return "O chamado foi alterado por outra pessoa. Recarregue a página e tente de novo.";
    }
    // V32: items/stock_balance/stock_movement com ON DELETE RESTRICT
    if (status === 409 && error.config?.method === "delete" && /^\/categories\//.test(url)) {
      return "A categoria ainda tem itens. Apague ou mova os itens antes.";
    }
    if (status === 409 && error.config?.method === "delete" && /^\/items\//.test(url)) {
      return "O item já tem saldo ou movimentações e não pode ser apagado.";
    }
    // rede: DeviceInUseException, PortAlreadyInUseException e linked_device_id UNIQUE viram 409
    if (status === 409 && error.config?.method === "delete" && /^\/networks\/devices\//.test(url)) {
      return "O dispositivo ainda tem equipamentos ligados ou está ligado na porta de outro dispositivo. Desconecte antes de apagar.";
    }
    if (status === 409 && url === "/networks/interfaces") {
      // a porta ocupada vem da regra do use case; o resto é a constraint UNIQUE do linked_device_id
      if (data?.message === "This port is already in use") {
        return "Essa porta já está em uso. Recarregue a página para ver quem está nela.";
      }
      return "Esse dispositivo já está ligado em outra porta. Desconecte de lá antes.";
    }
    if (status === 400 && url === "/networks/interfaces" && data?.message === "Equipament is required") {
      return "Escolha um computador ou dispositivo, ou informe o nome do equipamento.";
    }
    if (status === 400 && url === "/networks/interfaces" && data?.message === "A device cannot be linked to itself") {
      return "Um dispositivo não pode ser ligado numa porta dele mesmo.";
    }
    if (status === 400 && /^Quantity ports for (device|switch) is invalid$/.test(data?.message ?? "")) {
      return "Quantidade de portas inválida.";
    }
    if (status === 404 && url.startsWith("/networks")) return "Esse dispositivo ou interface não existe mais.";
    // trocar o perfil ou desativar a própria conta
    if (status === 409 && /^\/users\/[^/]+\/(assign|deactivate)$/.test(url)) {
      return "Você não pode alterar o próprio papel ou status.";
    }
    // banco de soluções: editar é só do autor; apagar é do autor ou de SOLUTION_MANAGE
    if (status === 403 && url.startsWith("/solutions")) {
      return error.config?.method === "put"
        ? "Só quem escreveu pode editar."
        : "Só quem escreveu (ou quem modera o banco de soluções) pode apagar.";
    }
    if (status === 404 && url.startsWith("/solutions")) return "Esse problema ou solução não existe mais.";
    if (status === 400 && data?.message === "File type invalid") return "Tipo de arquivo não aceito. Use PNG, JPEG, WEBP ou PDF.";
    if (status === 401 && /inactive/i.test(data?.message ?? "")) {
      return "Sua conta ainda está inativa. Aguarde a ativação por um administrador.";
    }
    if (url === "/auth/login" && status === 404) return "Usuário não encontrado.";
    if (url === "/auth/reset-password" && status === 400 && !data?.fields) {
      return "Este link é inválido, já foi usado ou venceu. Peça um novo em \"Esqueci minha senha\".";
    }
    if (url === "/auth/forgot-password" && status === 429) return "Muitos pedidos seguidos. Espere alguns minutos e tente de novo.";
    if (url === "/auth/login" && status === 401) return "Usuário ou senha incorretos.";
    if ((status === 500 || status === 502) && !data?.message) return "Erro inesperado no servidor. Tente de novo em instantes.";
    return data?.message || data?.error || fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export function getFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof AxiosError) {
    return (error.response?.data as ErrorResponse | undefined)?.fields ?? {};
  }
  return {};
}

export function getStatus(error: unknown): number | undefined {
  return error instanceof AxiosError ? error.response?.status : undefined;
}
