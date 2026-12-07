import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, LinkIcon } from "lucide-react";
import { authService } from "@/services/auth";
import { useAuth } from "@/contexts/AuthContext";
import { getFieldErrors } from "@/lib/errors";
import { Button, ErrorState, PasswordInput } from "@/components/ui";
import { AuthShell } from "./AuthShell";

// Mesmas regras do ResetPasswordRequest no backend (@Size(min = 8, max = 72): o BCrypt só usa 72 bytes).
const schema = z
  .object({
    newPassword: z.string().min(8, "Use pelo menos 8 caracteres").max(72, "Use no máximo 72 caracteres"),
    confirm: z.string(),
  })
  .refine((d) => d.newPassword === d.confirm, { path: ["confirm"], message: "As senhas não conferem" });
type FormData = z.infer<typeof schema>;

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuth();
  // Guarda o token na memória da página e tira ele da barra de endereço (não fica no histórico nem vaza no Referer).
  const [token] = useState(() => params.get("token")?.trim() || null);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (params.has("token")) navigate("/reset-password", { replace: true });
  }, [params, navigate]);

  const onSubmit = async ({ newPassword }: FormData) => {
    if (!token) return;
    setError(null);
    try {
      await authService.resetPassword({ token, newPassword });
      // O backend derruba todas as sessões da conta; se alguém estava logado neste navegador, sai também.
      if (isAuthenticated) logout();
      setDone(true);
    } catch (err) {
      Object.entries(getFieldErrors(err)).forEach(([field, message]) =>
        setFieldError(field === "newPassword" ? "newPassword" : "confirm", { message }),
      );
      setError(err);
    }
  };

  if (done) {
    return (
      <AuthShell title="Senha alterada" subtitle="Já pode entrar com a nova senha.">
        <div className="rounded-xl bg-emerald-500/10 p-5 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
          <CheckCircle2 className="mb-2 size-6" />
          Sua senha foi trocada. Por segurança, todas as sessões abertas da sua conta foram encerradas.
        </div>
        <Link to="/login" className="mt-6 block">
          <Button className="w-full">Ir para o login</Button>
        </Link>
      </AuthShell>
    );
  }

  if (!token) {
    return (
      <AuthShell title="Link incompleto" subtitle="Não encontramos o código de redefinição no endereço.">
        <div className="rounded-xl bg-amber-500/10 p-5 text-sm text-amber-300 ring-1 ring-amber-500/30">
          <LinkIcon className="mb-2 size-6" />
          Abra o link exatamente como veio no e-mail. Se ele foi cortado ou já venceu, peça um novo.
        </div>
        <Link to="/forgot-password" className="mt-6 block">
          <Button className="w-full">Pedir novo link</Button>
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Criar nova senha" subtitle="Escolha uma senha que você não usa em outro lugar.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {!!error && <ErrorState error={error} />}
        <PasswordInput
          label="Nova senha"
          autoComplete="new-password"
          autoFocus
          hint="Mínimo de 8 caracteres."
          {...register("newPassword")}
          error={errors.newPassword?.message}
        />
        <PasswordInput
          label="Confirmar nova senha"
          autoComplete="new-password"
          {...register("confirm")}
          error={errors.confirm?.message}
        />
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Salvar nova senha
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Link vencido?{" "}
        <Link to="/forgot-password" className="font-medium text-brand-400 hover:text-brand-300">
          Pedir outro
        </Link>
      </p>
    </AuthShell>
  );
}
