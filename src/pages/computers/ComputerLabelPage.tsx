import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Printer } from "lucide-react";
import { computersService } from "@/services/computers";
import { Button, ErrorState, PageLoader } from "@/components/ui";
import { osLabel } from "@/lib/labels";

/*
 * Ficha de etiqueta do computador, com 6 x 9,5 cm (retrato).
 * Em cima: nome, processador, memória e sistema operacional. Embaixo: QR code com o link do computador no Estik.
 * Sai no canto de uma folha A4 comum, com borda tracejada para recortar e colar na frente do PC.
 * Abre fora do AppLayout (sem menu) e chama window.print() sozinha quando os dados chegam.
 */

// Tamanho da ficha (não do papel). O papel é A4 normal.
const LABEL_W = "60mm";
const LABEL_H = "95mm";

const printCss = `
@page { size: A4 portrait; margin: 10mm; }
@media print {
  :root { color-scheme: light !important; }
  html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
  .label-screen { padding: 0 !important; min-height: 0 !important; display: block !important; background: #fff !important; }
  .label-sheet { box-shadow: none !important; border-radius: 0 !important; margin: 0 !important; }
  .no-print { display: none !important; }
}
`;

export function ComputerLabelPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();

  const { data: pc, isLoading, error } = useQuery({
    queryKey: ["computers", "detail", id],
    queryFn: () => computersService.get(id),
  });

  // link que o QR abre: mesma origem em que o front está rodando (produção, homologação ou localhost)
  const url = `${window.location.origin}${import.meta.env.BASE_URL}computers/${id}`;

  useEffect(() => {
    if (!pc) return;
    const old = document.title;
    document.title = `Ficha - ${pc.name}`;
    // pequeno atraso para o navegador terminar de desenhar o QR antes de abrir a impressão
    const t = window.setTimeout(() => window.print(), 400);
    return () => {
      window.clearTimeout(t);
      document.title = old;
    };
  }, [pc]);

  if (isLoading) return <PageLoader />;
  if (error || !pc) return <ErrorState error={error} />;

  return (
    <div className="label-screen flex min-h-screen flex-col items-center gap-4 bg-slate-950 py-8">
      <style>{printCss}</style>

      <div className="no-print flex gap-2">
        <Button variant="secondary" icon={<ArrowLeft className="size-4" />} onClick={() => navigate(`/computers/${id}`)}>
          Voltar
        </Button>
        <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
          Imprimir
        </Button>
      </div>

      <div
        className="label-sheet flex flex-col overflow-hidden rounded-md bg-white text-black shadow-xl"
        style={{
          width: LABEL_W,
          height: LABEL_H,
          // linha de corte: ao recortar por ela, a ficha fica com 6 x 9,5 cm
          border: "0.3mm dashed #888",
          padding: "3.5mm",
          boxSizing: "border-box",
          printColorAdjust: "exact",
          WebkitPrintColorAdjust: "exact",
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
            <dt style={{ fontSize: "5.5pt", textTransform: "uppercase", color: "#444" }}>Processador</dt>
            <dd style={{ fontSize: "9.5pt", fontWeight: 600, lineHeight: 1.2, wordBreak: "break-word" }}>{pc.cpu || "—"}</dd>
          </div>
          <div>
            <dt style={{ fontSize: "5.5pt", textTransform: "uppercase", color: "#444" }}>Memória RAM</dt>
            <dd style={{ fontSize: "9.5pt", fontWeight: 600, lineHeight: 1.2, wordBreak: "break-word" }}>{pc.ram || "—"}</dd>
          </div>
          <div>
            <dt style={{ fontSize: "5.5pt", textTransform: "uppercase", color: "#444" }}>Sistema</dt>
            <dd style={{ fontSize: "9.5pt", fontWeight: 600, lineHeight: 1.2, wordBreak: "break-word" }}>{osLabel[pc.os] ?? pc.os ?? "—"}</dd>
          </div>
        </dl>

        {/* parte de baixo: QR code empurrado para o rodapé */}
        <div className="mt-auto flex flex-col items-center" style={{ gap: "1.5mm" }}>
          <QRCodeSVG value={url} level="M" marginSize={0} style={{ width: "36mm", height: "36mm" }} />
          <div style={{ fontSize: "5.5pt", color: "#444", textAlign: "center" }}>Escaneie para abrir no Estik</div>
        </div>
      </div>
    </div>
  );
}
