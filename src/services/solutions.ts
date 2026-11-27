import { api } from "@/lib/api";
import { cleanParams } from "@/lib/format";
import type {
  CreateSolutionReplyRequest,
  PageParams,
  PageResult,
  SolutionPostRequest,
  SolutionPostResponse,
  SolutionPostSummaryResponse,
  SolutionReplyResponse,
  UUID,
} from "@/types/api";

export interface SolutionPostFilters extends PageParams {
  /** o backend compara com LIKE, diferenciando maiúsculas de minúsculas */
  title?: string;
  specializationId?: string;
}

// Limites das colunas (V33): title VARCHAR(100), description/message VARCHAR(800)
export const SOLUTION_TITLE_MAX = 100;
export const SOLUTION_TEXT_MAX = 800;

/** multipart: parte "request" (JSON) + parte "file" (opcional, um arquivo só). */
function multipart(body: object, file?: File | null) {
  const form = new FormData();
  form.append("request", new Blob([JSON.stringify(body)], { type: "application/json" }));
  if (file) form.append("file", file, file.name);
  return form;
}

/** Problemas (postagens). */
export const solutionPostsService = {
  list: (params: SolutionPostFilters) =>
    api
      .get<PageResult<SolutionPostSummaryResponse>>("/solutions/posts", { params: cleanParams(params) })
      .then((r) => r.data),
  get: (id: UUID) => api.get<SolutionPostResponse>(`/solutions/posts/${id}`).then((r) => r.data),
  /** A área do post vem do token de quem cria; não vai no corpo. */
  create: (body: SolutionPostRequest, file?: File | null) =>
    api.post<SolutionPostResponse>("/solutions/posts", multipart(body, file)).then((r) => r.data),
  /** Só o autor. O arquivo não muda na edição. */
  update: (id: UUID, body: SolutionPostRequest) =>
    api.put<SolutionPostResponse>(`/solutions/posts/${id}`, body).then((r) => r.data),
  /** Autor ou SOLUTION_MANAGE. As soluções do post vão junto (ON DELETE CASCADE). */
  remove: (id: UUID) => api.delete<void>(`/solutions/posts/${id}`).then((r) => r.data),
};

/** Soluções (respostas dentro de um problema). */
export const solutionRepliesService = {
  /** Já vem ordenado por createdAt, da mais antiga para a mais nova. */
  list: (solutionPostId: UUID, params: PageParams) =>
    api
      .get<PageResult<SolutionReplyResponse>>("/solutions/responses", { params: { solutionPostId, ...params } })
      .then((r) => r.data),
  create: (body: CreateSolutionReplyRequest, file?: File | null) =>
    api.post<SolutionReplyResponse>("/solutions/responses", multipart(body, file)).then((r) => r.data),
  /** Só o autor. */
  update: (id: UUID, message: string) =>
    api.put<SolutionReplyResponse>(`/solutions/responses/${id}`, { message }).then((r) => r.data),
  /** Autor ou SOLUTION_MANAGE. */
  remove: (id: UUID) => api.delete<void>(`/solutions/responses/${id}`).then((r) => r.data),
};
