import { api } from "@/lib/api";
import type {
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  TokenResponse,
  UserAuthResponse,
} from "@/types/api";

export const authService = {
  login: (body: LoginRequest) => api.post<TokenResponse>("/auth/login", body).then((r) => r.data),
  register: (body: RegisterRequest) =>
    api.post<UserAuthResponse>("/auth/register", body).then((r) => r.data),
  /** 202 sempre, exista ou não a conta. */
  forgotPassword: (body: ForgotPasswordRequest) => api.post<void>("/auth/forgot-password", body).then(() => undefined),
  /** 204 se trocou; 400 se o link é inválido, venceu ou já foi usado. */
  resetPassword: (body: ResetPasswordRequest) => api.post<void>("/auth/reset-password", body).then(() => undefined),
};
