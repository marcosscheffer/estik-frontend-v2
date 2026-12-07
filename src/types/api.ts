// Tipos espelhando os schemas do OpenAPI do estik-API (v1).

export type UUID = string;
export type ISODate = string;

/** Espelho do PermissionEnum do backend. O perfil (role) agora é uma linha da tabela roles. */
export type Permission =
  | "TICKET_OPEN"
  | "TICKET_WORK"
  | "TICKET_SUPERVISOR"
  | "TICKET_MANAGE"
  | "STOCK_READ"
  | "STOCK_MANAGE"
  | "COMPUTER_READ"
  | "COMPUTER_MANAGE"
  | "FACILITY_MANAGE"
  | "USER_MANAGE"
  | "SOLUTION_READ"
  | "SOLUTION_WORK"
  | "SOLUTION_MANAGE"
  | "SYSTEM_MANAGE";
export type TicketStatus = "OPEN" | "FORWARDED" | "REFORWARDED" | "PROGRESS" | "CANCELLED" | "RESOLVED";
export type TicketPriority = "MILD" | "MODERATE" | "URGENT";
/** Situação do prazo (SLA), calculada pelo backend. */
export type SlaStatus = "ON_TIME" | "AT_RISK" | "OVERDUE" | "MET" | "BREACHED" | "NONE";
export type OsType = "UBUNTU" | "WINDOWS";
export type StorageType = "NVME" | "SSD" | "HDD";
export type Direction = "RECEIVED" | "SENT" | "NONE";
export type MovementType = "IN" | "OUT" | "TRANSFER" | "ADJUSTMENT";

/** Paginação padrão do backend (PageResult). */
export interface PageResult<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

/** /users usa PageResponse, com "content" em vez de "items" (o service normaliza para PageResult). */
export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface PageParams {
  page?: number;
  size?: number;
}

export interface ErrorResponse {
  timestamp?: ISODate;
  status: number;
  error?: string;
  message?: string;
  path?: string;
  fields?: Record<string, string>;
}

/* ---------- Resumos reutilizados ---------- */
export interface RefSummary {
  id: UUID;
  name: string;
  code: string;
}

/* ---------- Auth ---------- */
export interface LoginRequest {
  username: string;
  password: string;
}
export interface RegisterRequest {
  email?: string;
  username: string;
  password: string;
  /** Opcional: a unidade é definida pelo administrador ao ativar a conta. */
  facilityId?: UUID;
}
export interface ForgotPasswordRequest {
  email: string;
}
export interface ResetPasswordRequest {
  /** Token cru que veio no link do e-mail (?token=...). */
  token: string;
  newPassword: string;
}
export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}
export interface UserAuthResponse {
  id: UUID;
  username: string;
  email?: string;
  facilityId: UUID;
  createdAt: ISODate;
  updatedAt: ISODate;
  active: boolean;
}

/* ---------- Users ---------- */
/** Área resumida que vem junto do usuário. */
export interface UserSpecializationSummary {
  id: UUID;
  name: string;
}
/** Perfil resumido que vem junto do usuário. */
export interface UserRoleSummary {
  id: UUID;
  name: string;
}
export interface UserResponse {
  id: UUID;
  username: string;
  email?: string;
  /** Pode vir vazio até o administrador definir a unidade. */
  facilityId?: UUID | null;
  /** perfil do usuário (pode vir null se a conta ainda não tiver perfil) */
  role?: UserRoleSummary | null;
  /** área do usuário (POST /users/{id}/specialization); null = sem área */
  specialization?: UserSpecializationSummary | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  active: boolean;
}
export interface UserResponseSummary {
  id: UUID;
  username: string;
  email?: string;
  role?: UserRoleSummary | null;
  specialization?: UserSpecializationSummary | null;
  active: boolean;
}
export interface UpdateUserRequest {
  email?: string;
  username: string;
}

/* ---------- Facilities ---------- */
export type FacilitySummaryResponse = RefSummary;
export interface FacilityResponse extends RefSummary {
  createdAt: ISODate;
  updatedAt: ISODate;
}
export interface FacilityRequest {
  name: string;
  code: string;
}

/* ---------- Departaments ---------- */
export interface DepartamentSummaryResponse extends RefSummary {
  facility: RefSummary;
}
export interface DepartamentResponse extends DepartamentSummaryResponse {
  createdAt: ISODate;
  updatedAt: ISODate;
}
export interface CreateDepartamentRequest {
  facilityId: UUID;
  name: string;
  code: string;
}
export interface UpdateDepartamentRequest {
  name: string;
  code: string;
}

/* ---------- Computers ---------- */
export interface ComputerSummaryResponse {
  id: UUID;
  name: string;
  departament: RefSummary;
  facility: RefSummary;
  createdAt: ISODate;
  updatedAt: ISODate;
}
export interface ComputerResponse {
  id: UUID;
  name: string;
  cpu: string;
  ram: string;
  os: OsType;
  storageType: StorageType;
  storage: string;
  facility: RefSummary;
  departament: RefSummary;
  createdAt: ISODate;
  updatedAt: ISODate;
}
export interface CreateComputerRequest {
  name: string;
  cpu: string;
  ram: string;
  os: OsType;
  storageType: StorageType;
  storage: string;
  facilityId: UUID;
  departamentId: UUID;
}
export interface UpdateComputerRequest {
  cpu: string;
  ram: string;
  os: OsType;
  storageType: StorageType;
  storage: string;
  serviceDescription: string;
  direction: Direction;
}
export interface MoveComputerRequest {
  facilityId: UUID;
  departamentId: UUID;
  serviceDescription: string;
  direction: Direction;
}

/* ---------- Computer histories ---------- */
/** Computador resumido dentro do histórico. updatedAt é do computador, não do registro. */
export interface ComputerHistoryComputerResponse {
  id: UUID;
  name: string;
  updatedAt?: ISODate;
}
export interface ComputerHistorySummaryResponse {
  id: UUID;
  serviceDescription: string;
  computer?: ComputerHistoryComputerResponse | null;
  direction: Direction;
  /** data do registro */
  createdAt?: ISODate;
}
export interface ComputerHistoryResponse extends ComputerHistorySummaryResponse {
  departamentId: UUID;
  createdAt: ISODate;
}

/* ---------- Specializations (áreas de atendimento) ---------- */
export interface SpecializationSummary {
  id: UUID;
  name: string;
}
export interface SpecializationResponse extends SpecializationSummary {
  createdAt: ISODate;
}

/* ---------- Tickets ---------- */
export interface TicketUserResponse {
  id: UUID;
  username: string;
}
/** Uma linha de `forwarded` ou de `assigneeds`: `id` é da linha, a pessoa está em `user`. */
export interface TicketMemberResponse {
  id: UUID;
  user: TicketUserResponse;
}
export interface TicketSummaryResponse {
  id: UUID;
  facility: RefSummary;
  title: string;
  /** área do chamado (antes era o enum ticketType) */
  specialization?: SpecializationSummary | null;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: ISODate;
}
/** Prazo do chamado. Só existe depois do primeiro encaminhamento. */
export interface TicketSlaResponse {
  id: UUID;
  slaStartAt: ISODate;
  /** 80% do prazo: a partir daqui fica AT_RISK */
  slaWarnAt: ISODate;
  dueAt: ISODate;
  resolvedAt?: ISODate | null;
  cancelledAt?: ISODate | null;
  slaPolicy: SlaStatus;
}
export interface TicketResponse {
  id: UUID;
  /** Chat criado quando o técnico assume; null até lá. */
  chatId?: UUID | null;
  facility: RefSummary;
  requester: TicketUserResponse;
  /** Para quem foi encaminhado (até 10). Qualquer um deles pode assumir; a linha continua aqui depois de assumir. */
  forwarded?: TicketMemberResponse[] | null;
  /** Quem encaminhou por último. */
  regulator?: TicketUserResponse | null;
  /** Quem assumiu (vários podem atender juntos). Reencaminhar limpa esta lista. */
  assigneeds?: TicketMemberResponse[] | null;
  specialization?: SpecializationSummary | null;
  title: string;
  description?: string;
  status: TicketStatus;
  priority: TicketPriority;
  createdAt: ISODate;
  updatedAt: ISODate;
  /** null enquanto o chamado não foi encaminhado (e em chamados antigos). */
  slaPolicies?: TicketSlaResponse | null;
}
export interface CreateTicketRequest {
  title: string;
  description?: string;
  facilityId: UUID;
  specializationId: UUID;
  priority: TicketPriority;
}
export interface UpdateTicketRequest {
  title: string;
  description: string;
  specializationId: UUID;
}
/**
 * POST /tickets/{id}/forward — 1 a 10 pessoas, todas com perfil que atende (TICKET_WORK ou acima),
 * sem o solicitante. A lista nova substitui a anterior; se alguém já atendia, vira REFORWARDED.
 */
export interface ForwardTicketRequest {
  usersId: UUID[];
  priority: TicketPriority;
}
export interface TicketHistoryResponse {
  id: UUID;
  status: TicketStatus;
  createdAt: ISODate;
}

/* ---------- Chat ---------- */
export interface ChatUserResponse {
  id: UUID;
  username: string;
  email?: string;
}
/** Participante do chat: `id` é o id do participante, o usuário está em `userId`. */
export interface ChatParticipantResponse {
  id: UUID;
  userId: ChatUserResponse;
  joinedAt?: ISODate;
}
export interface ChatFileResponse {
  id: UUID;
  /** Relativo à API ("/files/{id}?expires=..&signature=.."), público e válido por 1h. */
  fileUrl: string;
  fileType: string;
  /** nome original do arquivo enviado */
  fileName?: string | null;
}
export interface ChatAttachmentResponse {
  id: UUID;
  file: ChatFileResponse;
}
export interface ChatReplyResponse {
  id: UUID;
  content: string;
  createdAt: ISODate;
  updatedAt?: ISODate;
}
/** GET/POST /chats/{chatId}/messages (a lista vem sem ordem garantida). */
export interface MessageResponse {
  id: UUID;
  sender: ChatParticipantResponse;
  attachments?: ChatAttachmentResponse[] | null;
  replyTo?: ChatReplyResponse | null;
  content: string;
  createdAt: ISODate;
  updatedAt?: ISODate;
}
/** Evento "message" do SSE /chats/{chatId}/stream. */
export interface ChatStreamPayload extends MessageResponse {
  chatId: UUID;
}
export interface SendMessageRequest {
  content: string;
  replyToId?: UUID;
}

/* ---------- Categories ---------- */
export interface CategorySummaryResponse {
  id: UUID;
  name: string;
}
export interface CategoryResponse extends CategorySummaryResponse {
  description?: string;
  /** estoque mínimo da categoria (o backend ainda não devolve aqui; vem no /stock/balances/by-category) */
  minimum?: number | null;
}
export interface CategoryRequest {
  name?: string;
  description?: string;
  /** estoque mínimo da categoria (soma de todos os itens), >= 1 */
  minimum?: number;
}

/* ---------- Items ---------- */
export interface ItemSummaryResponse {
  id: UUID;
  name: string;
  sku: string;
}
export interface ItemResponse extends ItemSummaryResponse {
  description?: string;
  categoryId: UUID;
  createdAt: ISODate;
  updatedAt: ISODate;
}
export interface ItemRequest {
  name: string;
  description: string;
  sku: string;
  categoryId: UUID;
}

/* ---------- Stock ---------- */
export interface StockItemResponse {
  id: UUID;
  name: string;
  sku: string;
}
export interface StockBalanceSummaryResponse {
  id: UUID;
  item: StockItemResponse & { minimum?: number | null };
  facility: RefSummary;
  quantity: number;
  /** estoque mínimo do item */
  minimum?: number | null;
}
/** GET /stock/balances/by-category: categoria com o saldo somado de todos os itens */
export interface StockCategoryResponse {
  id: UUID;
  name: string;
  description?: string | null;
  /** mínimo da categoria, comparado com o total (quantity) */
  minimum?: number | null;
  quantity: number | null;
}
export interface StockBalanceResponse extends StockBalanceSummaryResponse {
  departament: RefSummary;
  updatedAt: ISODate;
}
export interface StockMovementSummaryResponse {
  id: UUID;
  type: MovementType;
  facilitySource?: RefSummary | null;
  facilityDestination?: RefSummary | null;
  item: StockItemResponse;
  quantity: number;
  createdAt: ISODate;
  departamentSource?: RefSummary | null;
  departamentDestination?: RefSummary | null;
}
export interface StockMovementResponse extends StockMovementSummaryResponse {
  description?: string;
}
export interface MovementRequest {
  facilityId: UUID;
  departamentId: UUID;
  itemId: UUID;
  quantity: number;
  description?: string;
}
export interface TransferRequest {
  stockBalanceId: UUID;
  facilityDestinationId: UUID;
  departamentDestinationId: UUID;
  /** o item vem do saldo de origem (o backend não recebe mais itemId) */
  quantity: number;
  description?: string;
}

/* ---------- Fornecedores e notas (suppliers / purchases) ---------- */
export interface SupplierResponse {
  id: UUID;
  name: string;
  createdAt: ISODate;
}
export interface SupplierRequest {
  name: string;
}
export interface PurchaseFileResponse {
  id: UUID;
  fileName: string;
  /** relativo e assinado: "/files/{id}?expires=..&signature=.." */
  fileUrl: string;
  fileType: string;
}
export interface PurchaseSummaryResponse {
  id: UUID;
  supplier: { id: UUID; name: string } | null;
  code: string;
}
export interface PurchaseResponse extends PurchaseSummaryResponse {
  /** null quando a nota foi registrada sem arquivo */
  file: PurchaseFileResponse | null;
  createdAt: ISODate;
}
/** parte "request" do POST /stock/movements/entry/purchase (o arquivo vai na parte "files") */
export interface EntryPurchaseRequest {
  supplierId: UUID;
  code: string;
  items: MovementRequest[];
}

/* ---------- Notifications ---------- */
/** Tipos gravados pelo TicketEventListener. */
export type NotificationType =
  | "TICKET_CREATED"
  | "TICKET_FORWARDED"
  | "TICKET_ASSUMED"
  | "TICKET_REOPENED"
  | "TICKET_CANCELLED"
  | "TICKET_RESOLVED";
export interface NotificationResponse {
  id: UUID;
  title: string;
  message: string;
  read: boolean;
  /** O backend manda string livre; os conhecidos estão em NotificationType. */
  type: NotificationType | (string & {});
  /** id do objeto relacionado (hoje sempre um chamado) */
  referenceId?: UUID | null;
  /** nome legível do objeto (título do chamado) */
  referenceLabel?: string | null;
  /** quem fez a ação */
  actorId?: UUID | null;
  /** nome antigo de referenceId (respostas antigas) */
  referencesId?: UUID | null;
  createdAt: ISODate;
}
/** Evento "notification" do SSE /notifications/stream. */
export interface NotificationStreamPayload {
  id: UUID;
  type: NotificationType | (string & {});
  title: string;
  message: string;
  referenceId?: UUID | null;
  referenceLabel?: string | null;
  actorId?: UUID | null;
  /** nome antigo de referenceId */
  referencesId?: UUID | null;
  createdAt: ISODate;
}
export interface UnreadNotificationsResponse {
  quantity: number;
}

/* ---------- Access (perfis e permissões) ---------- */
export interface RoleResponse {
  id: UUID;
  name: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}
export interface PermissionResponse {
  id: UUID;
  roleId: UUID;
  permission: Permission;
  createdAt: ISODate;
  updatedAt: ISODate;
}

/* ---------- Banco de soluções (/solutions/posts e /solutions/responses) ---------- */

export interface SolutionUserResponse {
  id: UUID;
  username: string;
}
export interface SolutionSpecializationResponse {
  id: UUID;
  name: string;
}
export interface SolutionFileResponse {
  id: UUID;
  /** Relativo à API ("/files/{id}?expires=..&signature=.."), público e válido por 1h. */
  fileUrl: string;
  fileType: string;
  fileSize: number;
  fileName: string;
}
/** GET /solutions/posts/{id}: o problema completo. */
export interface SolutionPostResponse {
  id: UUID;
  title: string;
  author: SolutionUserResponse;
  /** área de quem postou; null se a pessoa não tem área */
  specialization: SolutionSpecializationResponse | null;
  description: string;
  file: SolutionFileResponse | null;
  createdAt: ISODate;
  updatedAt: ISODate;
}
/** Item da lista GET /solutions/posts (sem descrição nem arquivo). */
export interface SolutionPostSummaryResponse {
  id: UUID;
  title: string;
  author: SolutionUserResponse;
  specialization: SolutionSpecializationResponse | null;
  createdAt: ISODate;
}
export interface SolutionPostRequest {
  title: string;
  description: string;
}
/** Uma solução (tópico) dentro do problema. */
export interface SolutionReplyResponse {
  id: UUID;
  author: SolutionUserResponse;
  message: string;
  file: SolutionFileResponse | null;
  createdAt: ISODate;
  updatedAt: ISODate;
}
export interface CreateSolutionReplyRequest {
  solutionPostId: UUID;
  message: string;
}
