import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import {
  CalendarDays,
  CircleHelp,
  Layers,
  Lightbulb,
  MessageSquarePlus,
  Paperclip,
  Pencil,
  RefreshCw,
  Trash2,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useApiMutation } from "@/hooks/useApiMutation";
import { access } from "@/lib/permissions";
import { formatDateTime, formatRelative } from "@/lib/format";
import { SOLUTION_TEXT_MAX, solutionPostsService, solutionRepliesService } from "@/services/solutions";
import { Avatar, RichText } from "@/pages/tickets/ChatParts";
import { Button, Card, ConfirmDialog, ErrorState, PageHeader, PageLoader, Pagination } from "@/components/ui";
import type { SolutionReplyResponse } from "@/types/api";
import { AttachButton, Attachment, SolutionPostModal } from "./SolutionParts";

const REPLIES_PAGE = 100;

/** Editado = updatedAt mais de 1 s depois do createdAt (o backend grava os dois na criação). */
const wasEdited = (createdAt: string, updatedAt: string) => new Date(updatedAt).getTime() - new Date(createdAt).getTime() > 1000;

function When({ date, edited }: { date: string; edited?: boolean }) {
  return (
    <span className="text-slate-500">
      <time dateTime={date} title={formatDateTime(date)}>{formatRelative(date)}</time>
      {edited && <span title="Editado depois de publicado"> · editado</span>}
    </span>
  );
}

/** Uma linha do resumo lateral. */
function Fact({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-400">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <div className="truncate text-sm text-slate-200">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Uma solução na linha do tempo ---------- */

function Reply({
  reply,
  number,
  last,
  byPostAuthor,
  canEdit,
  canDelete,
  onDelete,
}: {
  reply: SolutionReplyResponse;
  number: number;
  last: boolean;
  byPostAuthor: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(reply.message);
  const save = useApiMutation({
    mutationFn: () => solutionRepliesService.update(reply.id, text.trim()),
    invalidate: [["solutions", "replies"]],
    success: "Solução atualizada",
    onSuccess: () => setEditing(false),
  });

  return (
    <li className="relative flex gap-4">
      {/* trilho da linha do tempo */}
      {!last && <span className="absolute left-[17px] top-10 bottom-0 w-px bg-slate-800" aria-hidden />}
      <span className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sm font-semibold tabular-nums text-sky-300 ring-4 ring-slate-950">
        {number}
      </span>

      <article className="group mb-5 min-w-0 flex-1 rounded-xl bg-slate-900 ring-1 ring-slate-800 transition hover:ring-slate-700">
        <header className="flex items-center gap-2.5 border-b border-slate-800/80 px-4 py-2.5">
          <Avatar id={reply.author.id} name={reply.author.username} size="xs" />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 text-sm">
            <span className="font-medium text-slate-200">{reply.author.username}</span>
            {byPostAuthor && (
              <span className="rounded bg-slate-800 px-1.5 py-px text-[11px] font-medium text-slate-400">autor do problema</span>
            )}
            <When date={reply.createdAt} edited={wasEdited(reply.createdAt, reply.updatedAt)} />
          </div>
          {!editing && (canEdit || canDelete) && (
            <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition group-hover:opacity-100 group-focus-within:opacity-100">
              {canEdit && (
                <Button size="sm" variant="ghost" icon={<Pencil className="size-4" />} onClick={() => { setText(reply.message); setEditing(true); }} aria-label="Editar solução" title="Editar solução" />
              )}
              {canDelete && (
                <Button size="sm" variant="ghost" className="hover:text-red-300" icon={<Trash2 className="size-4" />} onClick={onDelete} aria-label="Apagar solução" title="Apagar solução" />
              )}
            </div>
          )}
        </header>

        {editing ? (
          <div className="space-y-2 p-4">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              maxLength={SOLUTION_TEXT_MAX}
              autoFocus
              aria-label="Texto da solução"
              className="block w-full rounded-lg border-0 bg-slate-950 px-3 py-2 text-sm text-slate-100 ring-1 ring-inset ring-slate-700 focus:ring-2 focus:ring-brand-600"
              onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
            />
            <div className="flex items-center justify-end gap-2">
              <span className="mr-auto text-xs tabular-nums text-slate-500">{text.length}/{SOLUTION_TEXT_MAX}</span>
              <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>Cancelar</Button>
              <Button size="sm" loading={save.isPending} disabled={!text.trim()} onClick={() => save.mutate()}>Salvar solução</Button>
            </div>
          </div>
        ) : (
          <div className="px-4 py-3.5 text-sm leading-relaxed text-slate-300">
            <RichText text={reply.message} mine={false} />
            {reply.file && <Attachment file={reply.file} />}
          </div>
        )}
      </article>
    </li>
  );
}

/* ---------- Caixa para escrever uma solução ---------- */

function ReplyComposer({ postId, me, myName, nextNumber }: { postId: string; me?: string; myName?: string; nextNumber: number }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const send = useApiMutation({
    mutationFn: () => solutionRepliesService.create({ solutionPostId: postId, message: text.trim() }, file),
    invalidate: [["solutions", "replies", postId]],
    success: "Solução publicada",
    onSuccess: () => {
      setText("");
      setFile(null);
    },
  });
  return (
    <div className="relative flex gap-4">
      <span className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-700 text-sm font-semibold tabular-nums text-slate-500">
        {nextNumber}
      </span>
      <form
        className="min-w-0 flex-1 rounded-xl bg-slate-900 ring-1 ring-slate-800 focus-within:ring-slate-700"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) send.mutate();
        }}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-800/80 px-4 py-2.5">
          <Avatar id={me} name={myName} size="xs" />
          <label htmlFor="solution-reply" className="text-sm font-medium text-slate-200">Sua solução</label>
        </div>
        <textarea
          id="solution-reply"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          maxLength={SOLUTION_TEXT_MAX}
          placeholder="Explique o que resolveu, passo a passo. Um print ajuda."
          className="block w-full resize-y border-0 bg-transparent px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:ring-0 focus:outline-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && text.trim()) send.mutate();
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 px-3 py-2">
          <AttachButton file={file} onChange={setFile} />
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-600 sm:inline">Ctrl+Enter publica</span>
            <span className="text-xs tabular-nums text-slate-500">{text.length}/{SOLUTION_TEXT_MAX}</span>
            <Button type="submit" size="sm" icon={<MessageSquarePlus className="size-4" />} loading={send.isPending} disabled={!text.trim()}>
              Publicar solução
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ---------- Página ---------- */

export function SolutionPostDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { claims, can } = useAuth();
  const me = claims?.sub;
  const canWrite = can(access.solutionWrite);
  const canModerate = can(access.solutionModerate);
  const [editing, setEditing] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);
  const [deletingReply, setDeletingReply] = useState<SolutionReplyResponse | null>(null);
  const [repliesPage, setRepliesPage] = useState(0);

  const post = useQuery({
    queryKey: ["solutions", "post", id],
    queryFn: () => solutionPostsService.get(id!),
    enabled: !!id,
  });
  const replies = useQuery({
    queryKey: ["solutions", "replies", id, repliesPage],
    queryFn: () => solutionRepliesService.list(id!, { page: repliesPage, size: REPLIES_PAGE }),
    enabled: !!id,
  });

  const removePost = useApiMutation({
    mutationFn: () => solutionPostsService.remove(id!),
    invalidate: [["solutions", "posts"]],
    success: "Problema apagado",
    onSuccess: () => navigate("/solutions", { replace: true }),
  });
  const removeReply = useApiMutation({
    mutationFn: (replyId: string) => solutionRepliesService.remove(replyId),
    invalidate: [["solutions", "replies", id]],
    success: "Solução apagada",
    onSuccess: () => setDeletingReply(null),
  });

  if (post.isLoading) return <PageLoader />;
  if (post.error || !post.data) return <ErrorState error={post.error ?? new Error("Problema não encontrado")} />;

  const p = post.data;
  const isAuthor = p.author.id === me;
  // o backend já devolve por createdAt ascendente: a mais antiga primeiro, como num fórum
  const list = replies.data?.items ?? [];
  const total = replies.data?.totalItems ?? 0;
  const firstNumber = repliesPage * REPLIES_PAGE + 1;
  const edited = wasEdited(p.createdAt, p.updatedAt);

  return (
    <>
      <PageHeader back="/solutions" title={p.title} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0 space-y-8">
          {/* o problema */}
          <Card className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-3">
              <span className="flex size-7 items-center justify-center rounded-md bg-amber-500/15 text-amber-300">
                <CircleHelp className="size-4" />
              </span>
              <h2 className="text-sm font-medium text-slate-200">O problema</h2>
            </div>
            <div className="px-5 py-4">
              <div className="max-w-3xl text-[15px] leading-relaxed text-slate-200">
                <RichText text={p.description} mine={false} />
              </div>
              {p.file && <Attachment file={p.file} />}
            </div>
          </Card>

          {/* as soluções */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-md bg-sky-500/15 text-sky-300">
                <Lightbulb className="size-4" />
              </span>
              <h2 className="text-sm font-medium text-slate-200">Soluções</h2>
              {!replies.isLoading && (
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs tabular-nums text-slate-400">{total}</span>
              )}
            </div>

            {replies.error ? (
              <ErrorState error={replies.error} />
            ) : replies.isLoading ? (
              <div className="space-y-4" aria-busy="true">
                {[0, 1].map((i) => (
                  <div key={i} className="flex gap-4">
                    <span className="size-9 shrink-0 animate-pulse rounded-full bg-slate-800" />
                    <span className="h-24 flex-1 animate-pulse rounded-xl bg-slate-900 ring-1 ring-slate-800" />
                  </div>
                ))}
              </div>
            ) : (
              <>
                {list.length === 0 && (
                  <div className="mb-5 rounded-xl border border-dashed border-slate-800 px-5 py-6 text-center">
                    <p className="text-sm font-medium text-slate-300">Ninguém respondeu ainda</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {canWrite ? "Se você já resolveu isso, conte como foi logo abaixo." : "Volte mais tarde para ver as soluções da equipe."}
                    </p>
                  </div>
                )}
                {list.length > 0 && (
                  <ol>
                    {list.map((r, i) => (
                      <Reply
                        key={r.id}
                        reply={r}
                        number={firstNumber + i}
                        last={i === list.length - 1 && !canWrite}
                        byPostAuthor={r.author.id === p.author.id}
                        canEdit={r.author.id === me}
                        canDelete={r.author.id === me || canModerate}
                        onDelete={() => setDeletingReply(r)}
                      />
                    ))}
                  </ol>
                )}
                {replies.data && replies.data.totalPages > 1 && (
                  <div className="mb-5 overflow-hidden rounded-xl ring-1 ring-slate-800">
                    <Pagination page={repliesPage} totalPages={replies.data.totalPages} totalItems={total} onChange={setRepliesPage} />
                  </div>
                )}
                {canWrite && id && (
                  <ReplyComposer postId={id} me={me} myName={claims?.username} nextNumber={total + 1} />
                )}
              </>
            )}
          </section>
        </div>

        {/* resumo lateral */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Card className="space-y-4 p-5">
            <Fact icon={UserRound} label="Publicado por">
              <span className="flex items-center gap-2">
                <Avatar id={p.author.id} name={p.author.username} size="xs" />
                {p.author.username}
              </span>
            </Fact>
            <Fact icon={Layers} label="Área">
              {p.specialization ? (
                <span className="text-sky-300">{p.specialization.name}</span>
              ) : (
                <span className="text-slate-500">Sem área</span>
              )}
            </Fact>
            <Fact icon={CalendarDays} label="Publicado">
              <span title={formatDateTime(p.createdAt)}>{formatRelative(p.createdAt)}</span>
            </Fact>
            {edited && (
              <Fact icon={RefreshCw} label="Editado">
                <span title={formatDateTime(p.updatedAt)}>{formatRelative(p.updatedAt)}</span>
              </Fact>
            )}
            <Fact icon={Paperclip} label="Anexo">
              {p.file ? <span title={p.file.fileName}>{p.file.fileName}</span> : <span className="text-slate-500">Nenhum</span>}
            </Fact>

            {(isAuthor || canModerate) && (
              <div className={clsx("grid gap-2 border-t border-slate-800 pt-4", isAuthor && "grid-cols-2")}>
                {isAuthor && (
                  <Button size="sm" variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>Editar</Button>
                )}
                <Button size="sm" variant="secondary" className="hover:text-red-300" icon={<Trash2 className="size-4" />} onClick={() => setDeletingPost(true)}>
                  Apagar
                </Button>
              </div>
            )}
          </Card>
        </aside>
      </div>

      <SolutionPostModal open={editing} onClose={() => setEditing(false)} post={p} />
      <ConfirmDialog
        open={deletingPost}
        title="Apagar problema"
        danger
        confirmLabel="Apagar problema"
        loading={removePost.isPending}
        onClose={() => setDeletingPost(false)}
        onConfirm={() => removePost.mutate()}
        message={
          <p>
            Apagar <strong className="text-slate-200">{p.title}</strong>?{" "}
            {total > 0 && <>As <strong className="text-slate-200">{total} {total === 1 ? "solução" : "soluções"}</strong> dele também serão apagadas. </>}
            Não dá para desfazer.
          </p>
        }
      />
      <ConfirmDialog
        open={!!deletingReply}
        title="Apagar solução"
        danger
        confirmLabel="Apagar solução"
        loading={removeReply.isPending}
        onClose={() => setDeletingReply(null)}
        onConfirm={() => deletingReply && removeReply.mutate(deletingReply.id)}
        message={
          <p>
            Apagar a solução de <strong className="text-slate-200">{deletingReply?.author.username}</strong>? Não dá para desfazer.
          </p>
        }
      />
    </>
  );
}
