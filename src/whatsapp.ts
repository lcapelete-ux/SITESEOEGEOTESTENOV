// Rodízio de vendedores no WhatsApp.
// A escolha do vendedor é feita no banco (função assign_whatsapp_lead): respeita quem está
// ativo, pausado, no almoço e a ordem da fila, e registra o atendimento. O administrador
// controla tudo pela aba "Vendedores WhatsApp" do painel.
//
// Se o banco demorar ou falhar, o cliente cai no número padrão: ele nunca fica sem atendimento.

export const DEFAULT_WHATSAPP = "5515996854945";
const TIMEOUT_MS = 2500;

const soDigitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/** Pede ao banco o próximo vendedor da fila. Devolve só números, ou o número padrão. */
export async function proximoVendedor(source: string, message?: string): Promise<string> {
  try {
    const { supabase } = await import("./supabase");
    if (!supabase) return DEFAULT_WHATSAPP;
    const resposta = await Promise.race([
      supabase.rpc("assign_whatsapp_lead", { p_source: source, p_message: message ?? null }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS)),
    ]);
    if (!resposta || resposta.error) return DEFAULT_WHATSAPP;
    const linha = Array.isArray(resposta.data) ? resposta.data[0] : resposta.data;
    const fone = soDigitos(linha?.phone);
    return fone.length >= 10 && fone.length <= 15 ? fone : DEFAULT_WHATSAPP;
  } catch {
    return DEFAULT_WHATSAPP;
  }
}

/**
 * Texto do link clicado, se o Gallyzon Leads (painel.gallyzon.com/js/leads.js) acabou de colocar nele o código
 * invisível que liga o clique à conversa no painel. Sem o código, devolve undefined.
 */
function textoComCodigo(link?: EventTarget | null): string | undefined {
  try {
    const href = link instanceof HTMLAnchorElement ? link.getAttribute("href") ?? "" : "";
    const q = href.indexOf("?");
    const texto = q >= 0 ? new URLSearchParams(href.slice(q + 1)).get("text") ?? "" : "";
    return texto.includes("\u2060") ? texto : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Abre o WhatsApp com o próximo vendedor da fila.
 * A janela é aberta na hora do clique (senão o navegador bloqueia como pop-up) e
 * redirecionada assim que o banco responde.
 * `link`: o link clicado (e.currentTarget), para manter o código do Gallyzon Leads na mensagem.
 */
export async function abrirWhatsApp(source: string, text?: string, link?: EventTarget | null): Promise<void> {
  // Lido na hora do clique: o Gallyzon Leads devolve o link ao normal logo depois
  const mensagem = textoComCodigo(link) ?? text;
  // No celular não abrimos janela em branco: ela quebra a abertura do aplicativo do WhatsApp.
  // Lá, a própria página segue para o link assim que o banco responde.
  const celular = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);
  const janela = celular ? null : window.open("", "_blank");
  const fone = await proximoVendedor(source, text);
  const url = `https://wa.me/${fone}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ""}`;
  if (janela) janela.location.href = url;
  else window.location.href = url;
}
