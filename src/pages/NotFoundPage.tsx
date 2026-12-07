import { LinkButton } from "@/components/ui";

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <p className="text-5xl font-semibold text-slate-600">404</p>
      <h1 className="text-lg font-semibold text-slate-100">Página não encontrada</h1>
      <p className="max-w-sm text-sm text-slate-500">O endereço pode ter mudado ou o item foi apagado.</p>
      <LinkButton to="/" variant="secondary" className="mt-2">Voltar ao início</LinkButton>
    </div>
  );
}
