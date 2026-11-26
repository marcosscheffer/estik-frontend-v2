import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FileText, Plus, Trash2, Upload, X } from "lucide-react";
import { useApiMutation } from "@/hooks/useApiMutation";
import { purchasesService } from "@/services/purchases";
import { Button, Input, Modal, Textarea } from "@/components/ui";
import { DepartamentSelect, FacilitySelect, ItemSelect, SupplierSelect } from "@/components/LookupSelects";
import { SupplierModal } from "./SuppliersPage";

const MAX_FILE_MB = 30; // nginx aceita até 30m no body

const schema = z.object({
  supplierId: z.string().min(1, "Selecione o fornecedor"),
  code: z.string().trim().min(1, "Informe o número da nota").max(100, "No máximo 100 caracteres"),
  facilityId: z.string().min(1, "Selecione a unidade"),
  departamentId: z.string().min(1, "Selecione o departamento"),
  description: z.string().trim(),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1, "Selecione o item"),
        quantity: z.coerce.number<number>().int("Use um número inteiro").positive("Maior que zero"),
      }),
    )
    .min(1, "Adicione pelo menos um item"),
});
type FormData = z.infer<typeof schema>;

const empty: FormData = {
  supplierId: "",
  code: "",
  facilityId: "",
  departamentId: "",
  description: "",
  items: [{ itemId: "", quantity: 1 }],
};

/**
 * POST /stock/movements/entry/purchase: cria a nota e dá entrada de todos os itens de uma vez.
 * Todos os itens entram no mesmo local (unidade + departamento) escolhido aqui.
 */
export function PurchaseEntryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [newSupplier, setNewSupplier] = useState(false);

  const { register, control, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: empty,
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const facilityId = watch("facilityId");

  useEffect(() => {
    if (!open) return;
    reset(empty);
    setFile(null);
    setFileError(undefined);
  }, [open, reset]);

  const save = useApiMutation({
    mutationFn: (d: FormData) =>
      purchasesService.entry(
        {
          supplierId: d.supplierId,
          code: d.code,
          items: d.items.map((i) => ({
            facilityId: d.facilityId,
            departamentId: d.departamentId,
            itemId: i.itemId,
            quantity: i.quantity,
            description: d.description || `Nota ${d.code}`,
          })),
        },
        file,
      ),
    invalidate: [["purchases"], ["stock"]],
    success: (movements) => `Nota registrada: ${movements.length} ${movements.length === 1 ? "item entrou" : "itens entraram"} no estoque`,
    onSuccess: () => {
      onClose();
      navigate("/stock/purchases");
    },
  });

  const pickFile = (f: File | null) => {
    setFileError(undefined);
    if (f && f.size > MAX_FILE_MB * 1024 * 1024) {
      setFileError(`O arquivo passa de ${MAX_FILE_MB} MB.`);
      return;
    }
    setFile(f);
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title="Nova nota fiscal"
        description="Registra a nota e já dá entrada dos itens no estoque."
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button form="purchase-form" type="submit" loading={save.isPending}>Registrar nota e dar entrada</Button>
          </>
        }
      >
        <form id="purchase-form" onSubmit={handleSubmit((d) => save.mutate(d))} className="space-y-5">
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <SupplierSelect label="Fornecedor" {...register("supplierId")} error={errors.supplierId?.message} />
              <button type="button" className="text-xs font-medium text-sky-400 hover:text-sky-300" onClick={() => setNewSupplier(true)}>
                + Cadastrar novo fornecedor
              </button>
            </div>
            <Input label="Número da nota" placeholder="Ex.: 000123" {...register("code")} error={errors.code?.message} />
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <FacilitySelect
              label="Unidade"
              {...register("facilityId", { onChange: () => setValue("departamentId", "") })}
              error={errors.facilityId?.message}
            />
            <DepartamentSelect
              label="Departamento"
              facilityId={facilityId}
              disabled={!facilityId}
              {...register("departamentId")}
              error={errors.departamentId?.message}
            />
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-slate-300">Itens da nota</h3>
              <Button type="button" size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => append({ itemId: "", quantity: 1 })}>
                Adicionar item
              </Button>
            </div>
            <div className="space-y-2">
              {fields.map((f, i) => (
                <div key={f.id} className="flex items-start gap-2">
                  <span className="mt-2.5 w-5 shrink-0 text-right text-xs tabular-nums text-slate-500">{i + 1}.</span>
                  <ItemSelect
                    className="min-w-0 flex-1"
                    aria-label={`Item ${i + 1}`}
                    {...register(`items.${i}.itemId` as const)}
                    error={errors.items?.[i]?.itemId?.message}
                  />
                  <Input
                    className="w-24 shrink-0"
                    type="number"
                    min={1}
                    aria-label={`Quantidade do item ${i + 1}`}
                    {...register(`items.${i}.quantity` as const)}
                    error={errors.items?.[i]?.quantity?.message}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="mt-1 text-red-400 hover:text-red-300"
                    icon={<Trash2 className="size-4" />}
                    disabled={fields.length === 1}
                    onClick={() => remove(i)}
                    aria-label={`Remover item ${i + 1}`}
                    title="Remover"
                  />
                </div>
              ))}
            </div>
            {errors.items?.root?.message && <p className="text-xs text-red-400">{errors.items.root.message}</p>}
            {errors.items?.message && <p className="text-xs text-red-400">{errors.items.message}</p>}
          </section>

          <section className="space-y-1.5">
            <span className="block text-sm font-medium text-slate-300">Arquivo da nota (opcional)</span>
            {file ? (
              <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-800/50 px-3 py-2 text-sm text-slate-200">
                <FileText className="size-4 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <Button type="button" size="sm" variant="ghost" icon={<X className="size-4" />} onClick={() => pickFile(null)} aria-label="Tirar arquivo" title="Tirar arquivo" />
              </div>
            ) : (
              <label
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-700 px-4 py-4 text-sm text-slate-400 transition hover:border-emerald-500/60 hover:bg-emerald-500/[0.04]"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  pickFile(e.dataTransfer.files?.[0] ?? null);
                }}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-400">
                  <Upload className="size-4" />
                </span>
                <span>
                  <span className="font-medium text-slate-200">Escolher arquivo</span> ou arraste aqui
                </span>
                <input
                  type="file"
                  accept="application/pdf,image/*,.xml"
                  onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>
            )}
            {fileError ? (
              <p className="text-xs text-red-400">{fileError}</p>
            ) : (
              <p className="text-xs text-slate-500">PDF, imagem ou XML. Ajuda a pedir garantia depois.</p>
            )}
          </section>

          <Textarea label="Observação (opcional)" rows={2} placeholder="Vai na descrição de cada entrada" {...register("description")} />
        </form>
      </Modal>
      <SupplierModal open={newSupplier} onClose={() => setNewSupplier(false)} onCreated={(s) => setValue("supplierId", s.id, { shouldValidate: true })} />
    </>
  );
}
