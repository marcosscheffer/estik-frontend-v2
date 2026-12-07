import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MailCheck } from "lucide-react";
import { authService } from "@/services/auth";
import { getFieldErrors } from "@/lib/errors";
import { Button, ErrorState, Input, LinkButton } from "@/components/ui";
import { AuthShell } from "./AuthShell";

const schema = z.object({
  email: z.email("E-mail inválido"),
});
type FormData = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const [error, setError] = useState<unknown>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = async ({ email }: FormData) => {
    setError(null);
    try {
      // O backend responde 202 sempre (existindo ou não a conta), para não revelar quais e-mails estão cadastrados.
      await authService.forgotPassword({ email: email.trim() });
      setSentTo(email.trim());
    } catch (err) {
      Object.entries(getFieldErrors(err)).forEach(([field, message]) =>
        setFieldError(field as keyof FormData, { message }),
      );
      setError(err);
    }
  };

  if (sentTo) {
    return (
      <AuthShell title="Verifique seu e-mail" subtitle="O link chega em alguns minutos.">
        <div className="rounded-xl bg-emerald-500/10 p-5 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
          <MailCheck className="mb-2 size-6" />
          Se existir uma conta ativa com <strong className="break-all">{sentTo}</strong>, enviamos um link para criar uma
          nova senha. O link vale por 5 minutos e só pode ser usado uma vez.
        </div>
        <p className="mt-4 text-sm text-slate-500">
          Não chegou? Olhe a caixa de spam. Você pode pedir de novo daqui a pouco, mas só o link mais recente funciona.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <LinkButton to="/login" className="w-full">
            Voltar para o login
          </LinkButton>
          <Button variant="ghost" className="w-full" onClick={() => setSentTo(null)}>
            Usar outro e-mail
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Esqueci minha senha" subtitle="Informe o e-mail da sua conta e enviamos um link para criar uma nova senha.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {!!error && <ErrorState error={error} />}
        <Input
          label="E-mail"
          type="email"
          autoComplete="email"
          autoFocus
          {...register("email")}
          error={errors.email?.message}
        />
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Enviar link
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Lembrou?{" "}
        <Link to="/login" className="font-medium text-brand-400 hover:text-brand-300">
          Entrar
        </Link>
      </p>
    </AuthShell>
  );
}
