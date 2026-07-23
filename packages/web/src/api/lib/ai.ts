import { generateText } from "ai";
import dedent from "dedent";
import { gateway, CYRUS_MODEL } from "../agent/gateway";
import { CHANNEL_FIELDS, CHANNEL_LABELS, type Channel } from "./constants";

// ---------------------------------------------------------------------------
// Utilidades — extrai JSON de resposta do modelo com segurança
// ---------------------------------------------------------------------------
function extractJson<T>(raw: string): T | null {
  try {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start === -1 || end === -1) return null;
    return JSON.parse(raw.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Geração de conteúdo por canal
// ---------------------------------------------------------------------------
export interface GenerateInput {
  title: string;
  editoria: string;
  summary: string;
  tags: string[];
  channel: Channel;
}

export async function generateChannelContent(
  input: GenerateInput,
): Promise<{ fields: Record<string, string | string[]>; model: string }> {
  const fieldSpecs = CHANNEL_FIELDS[input.channel];
  const fallback = () => ({ fields: fallbackChannel(input), model: "fallback" });

  if (!process.env.AI_GATEWAY_API_KEY) return fallback();

  const fieldList = fieldSpecs
    .map((f) => `- "${f.key}" (${f.label}${f.type === "tags" ? ", array de strings" : ""})`)
    .join("\n");

  const prompt = dedent`
    Você é um redator sênior de uma grande redação brasileira. Gere um rascunho de conteúdo
    em português do Brasil para o canal "${CHANNEL_LABELS[input.channel]}".

    Pauta: ${input.title}
    Editoria: ${input.editoria}
    Resumo/contexto: ${input.summary}
    Tags: ${input.tags.join(", ") || "—"}

    Produza APENAS um objeto JSON com exatamente estas chaves:
    ${fieldList}

    Regras: tom jornalístico, factual e adequado ao canal. NÃO invente gráficos ou imagens.
    Campos "tags"/"hashtags" devem ser arrays de strings (hashtags com #). Responda só o JSON.
  `;

  try {
    const { text } = await generateText({ model: gateway(CYRUS_MODEL), prompt });
    const parsed = extractJson<Record<string, string | string[]>>(text);
    if (!parsed) return fallback();
    // garante todas as chaves esperadas
    const fields: Record<string, string | string[]> = {};
    for (const f of fieldSpecs) {
      const v = parsed[f.key];
      if (f.type === "tags") fields[f.key] = Array.isArray(v) ? v.map(String) : [];
      else fields[f.key] = typeof v === "string" ? v : String(v ?? "");
    }
    return { fields, model: CYRUS_MODEL };
  } catch {
    return fallback();
  }
}

function fallbackChannel(input: GenerateInput): Record<string, string | string[]> {
  const t = input.title;
  const s = input.summary;
  const tagList = input.tags.length ? input.tags : [input.editoria];
  const hashtags = tagList.map((x) => "#" + x.replace(/\s+/g, ""));
  switch (input.channel) {
    case "impresso":
      return {
        titulo: t,
        linhaFina: `${s.slice(0, 120)}`,
        corpo: `${s}\n\nMatéria em desenvolvimento pela redação. Apuração inicial indica os principais desdobramentos do tema, com escuta das fontes envolvidas e contextualização dos dados disponíveis.`,
        chamadas: `Capa: ${t}`,
        sugestaoFormato: "Meia página, foto de abertura + box de dados",
      };
    case "revista":
      return {
        titulo: t,
        linhaFina: s.slice(0, 140),
        corpo: `${s}\n\nReportagem aprofundada com múltiplas fontes, linha do tempo e análise de contexto. Sugestão de blocos: abertura, desenvolvimento, vozes divergentes e desfecho.`,
        chamadas: `Destaque: ${t}`,
        sugestaoFormato: "Reportagem de 4 páginas com infográfico",
      };
    case "portal":
      return {
        titulo: t,
        subtitulo: s.slice(0, 140),
        corpo: `${s}\n\nEntenda o caso: a redação acompanha os desdobramentos e atualizará esta matéria conforme novas informações.`,
        cta: "Leia também as últimas notícias",
        metaDescription: s.slice(0, 155),
        tags: tagList,
      };
    case "instagram":
      return {
        legenda: `${t}\n\n${s.slice(0, 180)}`,
        roteiro: `Card 1: Manchete\nCard 2: O que aconteceu\nCard 3: Por que importa\nCard 4: Próximos passos`,
        cta: "Arrasta pro lado e comenta o que achou 👉",
        hashtags: hashtags,
        sugestaoFormato: "Carrossel de 4 cards",
      };
    case "facebook":
      return {
        texto: `${t}\n\n${s.slice(0, 220)}`,
        cta: "Leia a matéria completa no link",
        descricao: s.slice(0, 120),
        hashtags: hashtags,
      };
    case "youtube":
      return {
        titulo: t,
        descricao: `${s}\n\nInscreva-se no canal e ative o sininho.`,
        roteiro: `Abertura (0-15s): gancho\nBloco 1: contexto\nBloco 2: fatos\nBloco 3: análise\nEncerramento: CTA`,
        cta: "Deixe seu comentário e compartilhe",
        tags: tagList,
      };
    case "x":
      return {
        texto: `${t}\n\n${s.slice(0, 200)} 🧵`,
        cta: "Fio completo abaixo 👇",
        hashtags: hashtags,
      };
  }
}
