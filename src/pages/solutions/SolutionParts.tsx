import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ExternalLink, FileText, Paperclip, Upload, X } from "lucide-react";
import { ACCEPTED_FILE_TYPES, MAX_FILE_BYTES, fileSrc } from "@/services/chats";
import { SOLUTION_TEXT_MAX, SOLUTION_TITLE_MAX, solutionPostsService } from "@/services/solutions";
import { useApiMutation } from "@/hooks/useApiMutation";
import { formatSize } from "@/pages/tickets/ChatParts";
import { Button, Input, Modal, Textarea } from "@/components/ui";
import type { SolutionFileResponse, SolutionPostResponse } from "@/types/api";

/* ---------- Anexo (um arquivo por problema/solução) ---------- */

/** Mesmo critério do StoreFileUseCase: PNG, JPEG, WEBP ou PDF, até 10 MB. */
export function checkFile(f: File): string | null {
  if (!(ACCEPTED_FILE_TYPES as readonly string[]).includes(f.type)) return "Só PNG, JPEG, WEBP ou PDF.";
  if (f.size > MAX_FILE_BYTES) return "O arquivo passa de 10 MB.";
  return null;
}

/** Botão compacto de anexar, usado na caixa de resposta. */
export function AttachButton({ file, onChange }: { file: File | null; onChange: (f: File | null) => void }) {
  const [error, setError] = useState<string>();
  const pick = (f: File | null) => {
    const err = f ? checkFile(f) : null;
    setError(err ?? undefined);
    if (!err) onChange(f);
  };
  return (
    <div className="flex min-w-0 items-center gap-2">
      {file ? (
        <span className="flex min-w-0 items-center gap-2 rounded-md bg-slate-800 px-2 py-1 text-xs text-slate-200 ring-1 ring-white/10">
          <Paperclip className="size-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{file.name}</span>
          <span className="shrink-0 text-slate-500">{formatSize(file.size)}</span>
          <button type="button" onClick={() => pick(null)} className="shrink-0 text-slate-500 hover:text-slate-200" aria-label="Tirar anexo" title="Tirar anexo">
            <X className="size-3.5" />
          </button>
        </span>
      ) : (
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm text-slate-400 hover:bg-slate-800 hover:text-slate-200">
          <Paperclip className="size-4" />
          Anexar
          <input
            type="file"
            accept={ACCEPTED_FILE_TYPES.join(",")}
            className="sr-only"
            onChange={(e) => {
              pick(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {error && <span className="text-xs text-red-400">{error}</span>}
    </div>
  );
}

/** Área de soltar arquivo, usada no formulário do problema. */
function FileDrop({ file, onChange }: { file: File | null; onChange: (f: File | null) => void }) {
  const [error, setError] = useState<string>();
  const pick = (f: File | null) => {
    const err = f ? checkFile(f) : null;
    setError(err ?? undefined);
    if (!err) onChange(f);
  };
  return (
    <section className="space-y-1.5">
      <span className="block text-sm font-medium text-slate-300">Anexo (opcional)</span>
      {file ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-800/50 px-3 py-2 text-sm text-slate-200">
          <FileText className="size-4 shrink-0 text-slate-400" />
          <span className="min-w-0 flex-1 truncate">{file.name}</span>
          <span className="shrink-0 text-xs text-slate-500">{formatSize(file.size)}</span>
          <Button type="button" size="sm" variant="ghost" icon={<X className="size-4" />} onClick={() => pick(null)} aria-label="Tirar anexo" title="Tirar anexo" />
        </div>
      ) : (
        <label
          className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-700 px-4 py-4 text-sm text-slate-400 transition hover:border-sky-500/60 hover:bg-sky-500/[0.04]"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files?.[0] ?? null);
          }}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-400">
            <Upload className="size-4" />
          </span>
          <span>
            <span className="font-medium text-slate-200">Escolher arquivo</span> ou arraste aqui
          </span>
          <input type="file" accept={ACCEPTED_FILE_TYPES.join(",")} onChange={(e) => pick(e.target.files?.[0] ?? null)} className="sr-only" />
        </label>
      )}
      {error ? (
        <p className="text-xs text-red-400">{error}</p>
      ) : (
        <p className="text-xs text-slate-500">Um print do erro ou um PDF. PNG, JPEG, WEBP ou PDF, até 10 MB.</p>
      )}
    </section>
  );
}

/** Mostra o anexo: imagem vira miniatura clicável, PDF vira um cartão. */
export function Attachment({ file }: { file: SolutionFileResponse }) {
  const src = fileSrc(file.fileUrl);
  if (file.fileType.startsWith("image/")) {
    return (
      <a href={src} target="_blank" rel="noreferrer" className="group mt-3 inline-block max-w-full" title={`Abrir ${file.fileName}`}>
        <img
          src={src}
          alt={file.fileName}
          className="max-h-72 max-w-full rounded-lg object-contain ring-1 ring-white/10 transition group-hover:ring-white/25"
        />
        <span className="mt-1 block truncate text-xs text-slate-500 group-hover:text-slate-300">{file.fileName}</span>
      </a>
    );
  }
  return (
    <a
      href={src}
      target="_blank"
      rel="noreferrer"
      className="group mt-3 flex max-w-sm items-center gap-3 rounded-lg bg-slate-800/50 p-3 ring-1 ring-white/[0.06] transition hover:bg-slate-800 hover:ring-white/15"
    >
      <span className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg bg-red-500/15 text-red-300">
        <FileText className="size-4" />
        <span className="text-[9px] font-bold leading-none">PDF</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-100">{file.fileName}</span>
        <span className="text-xs text-slate-500">{formatSize(file.fileSize)} · abrir em nova aba</span>
      </span>
      <ExternalLink className="size-4 shrink-0 text-slate-500 group-hover:text-slate-300" />
    </a>
  );
}

/* ---------- Formulário do problema (criar e editar) ---------- */

const postSchema = z.object({
  title: z.string().trim().min(1, "Dê um título ao problema").max(SOLUTION_TITLE_MAX, `No máximo ${SOLUTION_TITLE_MAX} caracteres`),
  description: z.string().trim().min(1, "Descreva o problema").max(SOLUTION_TEXT_MAX, `No máximo ${SOLUTION_TEXT_MAX} caracteres`),
});
type PostForm = z.infer<typeof postSchema>;

/** Sem `post` cria um problema novo; com `post` edita título e descrição (o anexo não muda). */
export function SolutionPostModal({
  open,
  onClose,
  post,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  post?: SolutionPostResponse;
  onSaved?: (p: SolutionPostResponse) => void;
}) {
  const editing = !!post;
  const [file, setFile] = useState<File | null>(null);
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<PostForm>({
    resolver: zodResolver(postSchema),
    mode: "onBlur",
  });
  useEffect(() => {
    if (open) {
      reset({ title: post?.title ?? "", description: post?.description ?? "" });
      setFile(null);
    }
  }, [open, post, reset]);

  const save = useApiMutation({
    mutationFn: (d: PostForm) => (post ? solutionPostsService.update(post.id, d) : solutionPostsService.create(d, file)),
    invalidate: [["solutions"]],
    success: editing ? "Problema atualizado" : "Problema publicado",
    onSuccess: (p) => {
      onSaved?.(p);
      onClose();
    },
  });

  const descLength = watch("description")?.length ?? 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? "Editar problema" : "Novo problema"}
      description={editing ? undefined : "Descreva o problema. Quem souber resolver responde com uma solução."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button form="solution-post-form" type="submit" loading={save.isPending}>
            {editing ? "Salvar alterações" : "Publicar problema"}
          </Button>
        </>
      }
    >
      <form id="solution-post-form" onSubmit={handleSubmit((d) => save.mutate(d))} className="space-y-4">
        <Input
          label="Título"
          autoFocus
          placeholder="Ex.: Outlook não sincroniza depois de trocar a senha"
          maxLength={SOLUTION_TITLE_MAX}
          {...register("title")}
          error={errors.title?.message}
        />
        <div>
          <Textarea
            label="Descrição"
            rows={6}
            maxLength={SOLUTION_TEXT_MAX}
            placeholder="O que acontece, desde quando, o que já foi tentado..."
            {...register("description")}
            error={errors.description?.message}
          />
          <p className="mt-1 text-right text-xs tabular-nums text-slate-500">
            {descLength}/{SOLUTION_TEXT_MAX}
          </p>
        </div>
        {!editing && <FileDrop file={file} onChange={setFile} />}
      </form>
    </Modal>
  );
}
