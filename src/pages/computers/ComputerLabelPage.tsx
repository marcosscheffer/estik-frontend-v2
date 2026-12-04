import { useEffect, useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Printer } from "lucide-react";
import { computersService } from "@/services/computers";
import { Button, ErrorState, PageLoader } from "@/components/ui";
import { osLabel } from "@/lib/labels";
import type { ComputerResponse } from "@/types/api";

/*
 * Fichas de etiqueta dos computadores, cada uma com 6 x 9 cm (retrato).
 * Em cima: nome, processador, memória e sistema operacional. Embaixo: QR code com o link do computador no Estik.
 * Saem numa folha A4 comum, lado a lado (3 colunas x 3 linhas = 9 por folha), com borda tracejada para recortar.
 * Se tiver mais de 9, continua na folha seguinte.
 *
 * Duas rotas usam esta página:
 *   /computers/:id/ficha        -> uma ficha (botão na tela do computador)
 *   /computers/fichas?ids=a,b,c -> várias fichas (seleção na lista de computadores)
 * Abre fora do AppLayout (sem menu) e chama window.print() sozinha quando todos os dados chegam.
 */

// Tamanho de cada ficha (não do papel). O papel é A4 normal.
const LABEL_W = 60; // mm
const LABEL_H = 90; // mm
// A4 (210 x 297) com 10 mm de margem = área útil de 190 x 277 mm.
const COLS = 3; // 3 x 60 + 2 x 4 = 188 mm
const ROWS = 3; // 3 x 90 + 2 x 3 = 276 mm
const GAP_X = 4; // mm
const GAP_Y = 3; // mm
const PER_SHEET = COLS * ROWS;

const printCss = `
@page { size: A4 portrait; margin: 10mm; }
@media print {
  :root { color-scheme: light !important; }
  html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
  .label-screen { padding: 0 !important; min-height: 0 !important; display: block !important; background: #fff !important; }
  .label-page { box-shadow: none !important; border-radius: 0 !important; margin: 0 !important; padding: 0 !important; width: auto !important; min-height: 0 !important; }
  .label-page + .label-page { break-before: page; }
  .no-print { display: none !important; }
}
`;

const caption: React.CSSProperties = { fontSize: "5.5pt", textTransform: "uppercase", color: "#444" };
const value: React.CSSProperties = { fontSize: "9.5pt", fontWeight: 600, lineHeight: 1.2, wordBreak: "break-word" };

/** Uma ficha de 6 x 9 cm. */
function ComputerLabel({ pc }: { pc: ComputerResponse }) {
  // link que o QR abre: mesma origem em que o front está rodando (produção, homologação ou localhost)
  const url = `${window.location.origin}${import.meta.env.BASE_URL}computers/${pc.id}`;
  return (
    <div
      className="flex flex-col overflow-hidden bg-white text-black"
      style={{
        width: `${LABEL_W}mm`,
        height: `${LABEL_H}mm`,
        padding: "3.5mm",
        boxSizing: "border-box",
        // linha de corte: ao recortar por ela, a ficha fica com 6 x 9 cm
        border: "0.3mm dashed #888",
        breakInside: "avoid",
      }}
    >
      {/* parte de cima: identificação e hardware */}
      <div style={{ borderBottom: "0.4mm solid #000", paddingBottom: "1.5mm" }}>
        <div style={{ fontSize: "5.5pt", letterSpacing: "0.08em", textTransform: "uppercase", color: "#444" }}>
          Estik · Computador
        </div>
        <div style={{ fontSize: "11pt", fontWeight: 700, lineHeight: 1.15, wordBreak: "break-word" }}>{pc.name}</div>
      </div>

      <dl style={{ marginTop: "2mm", display: "grid", gap: "1.5mm" }}>
        <div>
          <dt style={caption}>Processador</dt>
          <dd style={value}>{pc.cpu || "—"}</dd>
        </div>
        <div>
          <dt style={caption}>Memória RAM</dt>
          <dd style={value}>{pc.ram || "—"}</dd>
        </div>
        <div>
          <dt style={caption}>Sistema</dt>
          <dd style={value}>{osLabel[pc.os] ?? pc.os ?? "—"}</dd>
        </div>
      </dl>

      {/* parte de baixo: QR code empurrado para o rodapé */}
      <div className="mt-auto flex flex-col items-center" style={{ gap: "1.5mm" }}>
        <QRCodeSVG value={url} level="M" marginSize={0} style={{ width: "34mm", height: "34mm" }} />
        <div style={{ fontSize: "5.5pt", color: "#444", textAlign: "center" }}>Escaneie para abrir no Estik</div>
      </div>
    </div>
  );
}

/** Quebra a lista em folhas de 9. */
function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export function ComputerLabelPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  // uma ficha (/computers/:id/ficha) ou várias (/computers/fichas?ids=a,b,c), sem repetir id
  const ids = useMemo(() => {
    const list = id ? [id] : (params.get("ids") ?? "").split(",");
    return [...new Set(list.map((s) => s.trim()).filter(Boolean))];
  }, [id, params]);

  // o resumo da lista não traz cpu/ram/os, então busca o detalhe de cada um (mesma chave de cache da tela do computador)
  const results = useQueries({
    queries: ids.map((pcId) => ({
      queryKey: ["computers", "detail", pcId],
      queryFn: () => computersService.get(pcId),
    })),
  });
  const loading = results.some((r) => r.isLoading);
  const failed = results.find((r) => r.error);
  const computers = results.map((r) => r.data).filter((pc): pc is ComputerResponse => !!pc);
  const ready = !loading && !failed && computers.length > 0;

  useEffect(() => {
    if (!ready) return;
    const old = document.title;
    document.title = computers.length === 1 ? `Ficha - ${computers[0].name}` : `Fichas - ${computers.length} computadores`;
    // pequeno atraso para o navegador terminar de desenhar os QR codes antes de abrir a impressão
    const t = window.setTimeout(() => window.print(), 500);
    return () => {
      window.clearTimeout(t);
      document.title = old;
    };
    // roda uma vez quando tudo carregou
  }, [ready]);

  if (ids.length === 0) return <div className="p-8"><ErrorState error={new Error("Nenhum computador selecionado.")} /></div>;
  if (loading) return <PageLoader />;
  if (failed) return <div className="p-8"><ErrorState error={failed.error} /></div>;

  const sheets = chunk(computers, PER_SHEET);

  return (
    <div className="label-screen flex min-h-screen flex-col items-center gap-6 bg-slate-950 py-8">
      <style>{printCss}</style>

      <div className="no-print flex flex-wrap items-center justify-center gap-2">
        <Button variant="secondary" icon={<ArrowLeft className="size-4" />} onClick={() => navigate(id ? `/computers/${id}` : "/computers")}>
          Voltar
        </Button>
        <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
          Imprimir
        </Button>
        <span className="text-sm text-slate-400">
          {computers.length} {computers.length === 1 ? "ficha" : "fichas"} · {sheets.length} {sheets.length === 1 ? "folha A4" : "folhas A4"}
        </span>
      </div>

      {/* cada folha A4: na tela aparece como uma folha branca; na impressão, uma página */}
      {sheets.map((sheet, i) => (
        <div
          key={i}
          className="label-page rounded-md bg-white shadow-xl"
          style={{ width: "210mm", minHeight: "297mm", padding: "10mm", boxSizing: "border-box" }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${COLS}, ${LABEL_W}mm)`,
              gridAutoRows: `${LABEL_H}mm`,
              columnGap: `${GAP_X}mm`,
              rowGap: `${GAP_Y}mm`,
            }}
          >
            {sheet.map((pc) => (
              <ComputerLabel key={pc.id} pc={pc} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
