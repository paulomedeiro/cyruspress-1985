import { db } from "./database";
import * as schema from "./database/schema";
import { generateChannelContent } from "./lib/ai";
import type { Channel, Priority, Role } from "./lib/constants";

/**
 * Seed determinístico do tenant demo: Correio Braziliense.
 * Rodar com: bun run src/api/seed.ts  (a partir de packages/web)
 * Usa fallback determinístico da IA para não depender do gateway.
 */

// Seed usa fallback determinístico da IA (não chama o gateway).
delete process.env.AI_GATEWAY_API_KEY;

const TENANT = "correio-braziliense";
const now = Date.now();
const hours = (h: number) => new Date(now - h * 3600_000);
const daysAhead = (d: number) => new Date(now + d * 86400_000);

async function reset() {
  await db.delete(schema.auditLogs);
  await db.delete(schema.publications);
  await db.delete(schema.comments);
  await db.delete(schema.approvals);
  await db.delete(schema.contentVersions);
  await db.delete(schema.contentPieces);
  await db.delete(schema.locks);
  await db.delete(schema.pautaAnalysis);
  await db.delete(schema.pautas);
  await db.delete(schema.users);
  await db.delete(schema.editorias);
  await db.delete(schema.tenants);
}

// ---------------------------------------------------------------------------
// Editorias
// ---------------------------------------------------------------------------
const EDITORIAS = [
  { id: "cb-online", name: "CB On-line / CorreioWeb", color: "#0b4f6c" },
  { id: "cidades", name: "Cidades", color: "#2e7d5b" },
  { id: "eu-estudante", name: "Eu, Estudante / Trabalho & Formação", color: "#8a6d3b" },
  { id: "divirta-se", name: "Divirta-se / Diversão & Arte", color: "#b23a8e" },
  { id: "politica", name: "Política / Brasil / Economia", color: "#b23a2e" },
  { id: "mundo", name: "Mundo / Saúde / Ciência / Tecnologia", color: "#345995" },
  { id: "esportes", name: "Esportes", color: "#2e9e5b" },
  { id: "turismo", name: "Turismo / Veículos", color: "#c77b1a" },
  { id: "revista", name: "Revista do Correio", color: "#6a4c93" },
  { id: "opiniao", name: "Opinião", color: "#4a4a4a" },
  { id: "justica", name: "Direito & Justiça", color: "#1f6f6f" },
  { id: "fotografia", name: "Fotografia", color: "#8b5cf6" },
  { id: "arte", name: "Editoria de Arte", color: "#d99400" },
];

// ---------------------------------------------------------------------------
// Personas
// ---------------------------------------------------------------------------
const USERS: {
  id: string;
  name: string;
  role: Role;
  title: string;
  team?: string;
  editoriaIds?: string[];
  channels?: string[];
  color: string;
  blocked?: boolean;
}[] = [
  { id: "u-helena", name: "Helena Duarte", role: "super_admin", title: "Super Admin — Cyrus", color: "#0b4f6c" },
  { id: "u-ricardo", name: "Ricardo Bastos", role: "tenant_admin", title: "Admin do Correio Braziliense", color: "#345995" },
  { id: "u-marina", name: "Marina Alencar", role: "dir_redacao", title: "Diretora de Redação", color: "#b23a2e" },
  { id: "u-paulo", name: "Paulo Tavares", role: "chefe_redacao", title: "Chefe de Redação", color: "#2e7d5b" },
  { id: "u-claudia", name: "Cláudia Meireles", role: "editor_chefe", title: "Editora-chefe · Política", editoriaIds: ["politica"], team: "politica", color: "#b23a2e" },
  { id: "u-andre", name: "André Fontes", role: "editor_chefe", title: "Editor-chefe · Cidades", editoriaIds: ["cidades"], team: "cidades", color: "#2e7d5b" },
  { id: "u-bruna", name: "Bruna Rocha", role: "editor_canal", title: "Editora de Canal · Digital", channels: ["portal", "instagram", "facebook"], color: "#b23a8e" },
  { id: "u-felipe", name: "Felipe Nunes", role: "jornalista", title: "Repórter · Política", editoriaIds: ["politica", "cb-online"], team: "politica", color: "#0b4f6c" },
  { id: "u-larissa", name: "Larissa Gomes", role: "jornalista", title: "Repórter · Cidades", editoriaIds: ["cidades", "cb-online"], team: "cidades", color: "#c77b1a" },
  { id: "u-diego", name: "Diego Martins", role: "social_media", title: "Social Media", channels: ["instagram", "facebook", "x", "youtube"], color: "#8b5cf6" },
  { id: "u-camila", name: "Camila Prado", role: "designer", title: "Designer / Editora de Arte", color: "#d99400" },
  { id: "u-rafael", name: "Rafael Lima", role: "analista", title: "Analista de Performance", color: "#345995" },
  { id: "u-sonia", name: "Sônia Barreto", role: "auditoria", title: "Auditoria / Compliance", color: "#4a4a4a" },
];

// ---------------------------------------------------------------------------
// Pautas base
// ---------------------------------------------------------------------------
type PautaSeed = {
  id: string;
  title: string;
  editoriaId: string;
  source: string;
  sourceType?: "externa" | "interna";
  priority: Priority;
  score: number;
  status: string;
  responsibleId?: string;
  suggestedChannel?: Channel;
  tags: string[];
  trend: "up" | "down" | "stable";
  ageHours: number;
  confidential?: boolean;
  restrictedTeam?: string;
  sensitive?: boolean;
  summary: string;
  narrative: string;
  entities: { name: string; type: string }[];
  risk: string;
  approaches: string[];
  channels: Channel[];
};

const P: PautaSeed[] = [
  {
    id: "pa-01", title: "GDF anuncia pacote de obras de mobilidade para o Plano Piloto", editoriaId: "cidades",
    source: "Agência Brasília", priority: "amber", score: 74, status: "nova", suggestedChannel: "portal",
    tags: ["mobilidade", "GDF", "obras"], trend: "up", ageHours: 2,
    summary: "Governo do DF divulgou pacote de R$ 1,2 bi em obras viárias com foco no Eixo Monumental e corredores de ônibus.",
    narrative: "Gestão pública / infraestrutura urbana", entities: [{ name: "GDF", type: "Órgão" }, { name: "Plano Piloto", type: "Local" }],
    risk: "baixo — informação oficial, checar cronograma", approaches: ["Foco no impacto para o cidadão", "Comparar com promessas anteriores", "Ouvir especialistas em mobilidade"],
    channels: ["portal", "impresso", "instagram"],
  },
  {
    id: "pa-02", title: "Câmara aprova urgência para projeto que altera regras do saneamento", editoriaId: "politica",
    source: "Assessoria Câmara", priority: "red", score: 91, status: "nova", suggestedChannel: "portal",
    tags: ["saneamento", "congresso", "marco legal"], trend: "up", ageHours: 1,
    summary: "Plenário aprovou regime de urgência; votação pode ocorrer ainda esta semana, com forte pressão de entidades do setor.",
    narrative: "Disputa regulatória / infraestrutura", entities: [{ name: "Câmara dos Deputados", type: "Órgão" }, { name: "Marco do Saneamento", type: "Tema" }],
    risk: "médio — tema com lobby intenso, equilibrar fontes", approaches: ["Explicar o que muda na prática", "Mapear quem ganha e quem perde", "Linha do tempo do marco"],
    channels: ["portal", "x", "impresso"],
  },
  {
    id: "pa-03", title: "Investigação aponta irregularidades em contrato de merenda escolar", editoriaId: "justica",
    source: "Apuração própria", sourceType: "interna", priority: "red", score: 96, status: "nova",
    tags: ["investigação", "licitação", "educação"], trend: "up", ageHours: 5, confidential: true, restrictedTeam: "politica", sensitive: true,
    summary: "Documentos obtidos pela reportagem indicam sobrepreço e empresa de fachada em contrato de R$ 40 mi.",
    narrative: "Corrupção / uso de recursos públicos", entities: [{ name: "Secretaria de Educação", type: "Órgão" }, { name: "Empresa X", type: "Empresa" }],
    risk: "alto — matéria investigativa, exige blindagem jurídica e sigilo de fonte", approaches: ["Documentar cadeia de evidências", "Direito de resposta antes de publicar", "Coordenar com jurídico"],
    channels: ["portal", "impresso", "revista"],
  },
  {
    id: "pa-04", title: "Enem 2026: MEC divulga cronograma e novidades na prova", editoriaId: "eu-estudante",
    source: "MEC", priority: "amber", score: 78, status: "nova", suggestedChannel: "portal",
    tags: ["enem", "educação", "vestibular"], trend: "up", ageHours: 3,
    summary: "MEC confirmou datas do Enem e mudanças no formato da redação e correção por IA assistida.",
    narrative: "Educação / políticas públicas", entities: [{ name: "MEC", type: "Órgão" }, { name: "Enem", type: "Evento" }],
    risk: "baixo", approaches: ["Guia prático para estudantes", "O que muda em relação a 2025", "Dicas de preparação"],
    channels: ["portal", "instagram", "youtube"],
  },
  {
    id: "pa-05", title: "Flamengo x Cruzeiro: clássico define liderança do Brasileirão", editoriaId: "esportes",
    source: "CBF", priority: "amber", score: 82, status: "nova", suggestedChannel: "instagram",
    tags: ["futebol", "brasileirão", "flamengo"], trend: "up", ageHours: 4,
    summary: "Jogo decisivo neste domingo pode definir o líder do returno; escalações confirmadas e ingressos esgotados.",
    narrative: "Esporte / disputa de título", entities: [{ name: "Flamengo", type: "Time" }, { name: "Cruzeiro", type: "Time" }],
    risk: "baixo", approaches: ["Pré-jogo com números", "Enquete de palpites", "Cobertura em tempo real"],
    channels: ["instagram", "x", "portal"],
  },
  {
    id: "pa-06", title: "Nova variante respiratória preocupa autoridades de saúde", editoriaId: "mundo",
    source: "OMS", priority: "red", score: 88, status: "nova", suggestedChannel: "portal",
    tags: ["saúde", "epidemiologia", "OMS"], trend: "up", ageHours: 2, sensitive: true,
    summary: "OMS monitora nova variante com maior transmissibilidade; Brasil reforça vigilância em aeroportos.",
    narrative: "Saúde pública / risco sanitário", entities: [{ name: "OMS", type: "Órgão" }, { name: "Anvisa", type: "Órgão" }],
    risk: "médio — evitar alarmismo, checar dados científicos", approaches: ["Explicar sem pânico", "O que se sabe e o que não se sabe", "Orientações oficiais"],
    channels: ["portal", "impresso"],
  },
  {
    id: "pa-07", title: "Festival de Brasília divulga lista de filmes selecionados", editoriaId: "divirta-se",
    source: "Secretaria de Cultura", priority: "green", score: 58, status: "nova", suggestedChannel: "instagram",
    tags: ["cinema", "cultura", "festival"], trend: "stable", ageHours: 8,
    summary: "Festival de Cinema de Brasília anuncia 12 longas na mostra competitiva; destaque para produções do Centro-Oeste.",
    narrative: "Cultura / cinema nacional", entities: [{ name: "Festival de Brasília", type: "Evento" }],
    risk: "baixo", approaches: ["Guia dos filmes", "Entrevista com diretores locais", "Cobertura de tapete"],
    channels: ["instagram", "portal", "revista"],
  },
  {
    id: "pa-08", title: "Dólar recua e Ibovespa renova máxima com otimismo fiscal", editoriaId: "politica",
    source: "B3 / Reuters", priority: "amber", score: 76, status: "nova", suggestedChannel: "portal",
    tags: ["economia", "mercado", "câmbio"], trend: "up", ageHours: 1,
    summary: "Mercado reage a sinalização de corte de gastos; dólar fecha em queda e bolsa bate recorde.",
    narrative: "Economia / mercado financeiro", entities: [{ name: "B3", type: "Empresa" }, { name: "Banco Central", type: "Órgão" }],
    risk: "baixo", approaches: ["Explicar para o leitor comum", "Impacto no bolso", "Análise de economistas"],
    channels: ["portal", "x"],
  },
  {
    id: "pa-09", title: "Rota panorâmica pela Chapada dos Veadeiros ganha novo mirante", editoriaId: "turismo",
    source: "ICMBio", priority: "green", score: 49, status: "nova", suggestedChannel: "instagram",
    tags: ["turismo", "chapada", "ecoturismo"], trend: "stable", ageHours: 20,
    summary: "Novo mirante e trilha acessível são inaugurados na Chapada dos Veadeiros, ampliando o roteiro turístico.",
    narrative: "Turismo / natureza", entities: [{ name: "Chapada dos Veadeiros", type: "Local" }],
    risk: "baixo", approaches: ["Roteiro completo", "Ensaio fotográfico", "Dicas de acesso"],
    channels: ["instagram", "revista", "portal"],
  },
  {
    id: "pa-10", title: "Mercado de trabalho em TI aquece com vagas para IA no DF", editoriaId: "eu-estudante",
    source: "Sebrae", priority: "green", score: 61, status: "nova", suggestedChannel: "portal",
    tags: ["carreira", "tecnologia", "emprego"], trend: "up", ageHours: 12,
    summary: "Levantamento aponta crescimento de 30% na demanda por profissionais de IA e dados no Distrito Federal.",
    narrative: "Trabalho / economia digital", entities: [{ name: "Sebrae", type: "Órgão" }],
    risk: "baixo", approaches: ["Como se qualificar", "Faixas salariais", "Histórias de quem migrou de área"],
    channels: ["portal", "instagram"],
  },
];

// Pautas em fluxo (bloqueadas / em edição / aprovação / publicadas)
const FLOW: (PautaSeed & { flow: "bloqueada" | "em_edicao" | "em_aprovacao" | "aprovada" | "publicada" | "sem_link" })[] = [
  {
    id: "pa-11", title: "Obras do metrô do DF atrasam e custo sobe 18%", editoriaId: "cidades",
    source: "TCDF", priority: "red", score: 89, status: "bloqueada", responsibleId: "u-larissa", suggestedChannel: "portal",
    tags: ["metrô", "obras", "orçamento"], trend: "up", ageHours: 6, flow: "bloqueada",
    summary: "Relatório do TCDF aponta atraso de 14 meses e estouro de orçamento na expansão da linha do metrô.",
    narrative: "Fiscalização / obras públicas", entities: [{ name: "TCDF", type: "Órgão" }, { name: "Metrô-DF", type: "Empresa" }],
    risk: "médio — dados de auditoria, confirmar números", approaches: ["Linha do tempo do atraso", "Impacto para usuários", "Resposta do governo"],
    channels: ["portal", "impresso"],
  },
  {
    id: "pa-12", title: "Reforma administrativa: relator apresenta texto com mudanças", editoriaId: "politica",
    source: "Assessoria", priority: "red", score: 93, status: "em_edicao", responsibleId: "u-felipe", suggestedChannel: "portal",
    tags: ["reforma", "servidores", "congresso"], trend: "up", ageHours: 9, flow: "em_edicao",
    summary: "Relator divulga parecer com estabilidade revista e novo regime de contratação; oposição reage.",
    narrative: "Reforma do Estado", entities: [{ name: "Congresso Nacional", type: "Órgão" }],
    risk: "médio — tema polarizado", approaches: ["O que muda para o servidor", "Reações", "Análise jurídica"],
    channels: ["portal", "impresso", "x"],
  },
  {
    id: "pa-13", title: "Seleção brasileira convoca para amistosos da data Fifa", editoriaId: "esportes",
    source: "CBF", priority: "amber", score: 80, status: "em_aprovacao", responsibleId: "u-diego", suggestedChannel: "instagram",
    tags: ["seleção", "futebol", "convocação"], trend: "up", ageHours: 7, flow: "em_aprovacao",
    summary: "Técnico convoca 26 jogadores com três novidades; lista gera debate sobre ausências.",
    narrative: "Esporte / seleção", entities: [{ name: "CBF", type: "Órgão" }, { name: "Seleção Brasileira", type: "Time" }],
    risk: "baixo", approaches: ["Card com a lista", "Análise das escolhas", "Enquete"],
    channels: ["instagram", "x", "portal"],
  },
  {
    id: "pa-14", title: "Startups de Brasília captam recorde em rodada de investimento", editoriaId: "mundo",
    source: "Assessoria", priority: "amber", score: 72, status: "aprovada", responsibleId: "u-felipe", suggestedChannel: "portal",
    tags: ["startups", "inovação", "investimento"], trend: "up", ageHours: 30, flow: "aprovada",
    summary: "Ecossistema local capta R$ 210 mi no trimestre, com destaque para healthtechs e govtechs.",
    narrative: "Inovação / economia", entities: [{ name: "Brasília", type: "Local" }],
    risk: "baixo", approaches: ["Mapa do ecossistema", "Perfis das startups", "O que atrai investidor"],
    channels: ["portal", "instagram"],
  },
  {
    id: "pa-15", title: "Campanha de vacinação contra a gripe começa no DF", editoriaId: "cidades",
    source: "SES-DF", priority: "amber", score: 70, status: "publicada", responsibleId: "u-larissa", suggestedChannel: "portal",
    tags: ["vacinação", "saúde", "gripe"], trend: "stable", ageHours: 50, flow: "publicada",
    summary: "Secretaria de Saúde abre postos para grupos prioritários; meta é vacinar 1,2 milhão de pessoas.",
    narrative: "Saúde pública", entities: [{ name: "SES-DF", type: "Órgão" }],
    risk: "baixo", approaches: ["Onde e como se vacinar", "Grupos prioritários", "Serviço"],
    channels: ["portal", "instagram", "facebook"],
  },
  {
    id: "pa-16", title: "Exposição inédita reúne acervo de fotografia documental do Cerrado", editoriaId: "fotografia",
    source: "CCBB", priority: "green", score: 55, status: "publicada", responsibleId: "u-diego", suggestedChannel: "instagram",
    tags: ["fotografia", "exposição", "cerrado"], trend: "stable", ageHours: 72, flow: "publicada",
    summary: "Mostra reúne 120 imagens que documentam transformações do Cerrado ao longo de 40 anos.",
    narrative: "Cultura / meio ambiente", entities: [{ name: "CCBB", type: "Local" }],
    risk: "baixo", approaches: ["Galeria de imagens", "Entrevista com curador", "Serviço da exposição"],
    channels: ["instagram", "portal"],
  },
  {
    id: "pa-17", title: "Preço da gasolina no DF sobe pela terceira semana seguida", editoriaId: "cidades",
    source: "ANP", priority: "amber", score: 68, status: "bloqueada", responsibleId: "u-larissa", suggestedChannel: "portal",
    tags: ["combustível", "economia", "consumidor"], trend: "up", ageHours: 40, flow: "sem_link",
    summary: "Pesquisa da ANP mostra alta acumulada de 6% no mês; postos culpam reajuste da distribuidora.",
    narrative: "Economia / consumo", entities: [{ name: "ANP", type: "Órgão" }],
    risk: "baixo", approaches: ["Comparativo de preços por região", "Dicas de economia", "O que explica a alta"],
    channels: ["portal"],
  },
];

// ---------------------------------------------------------------------------
// Cadeia de aprovação padrão para uma peça
// ---------------------------------------------------------------------------
function makeApprovalChain(sensitive: boolean) {
  const steps = sensitive
    ? (["editor_editoria", "editor_canal", "chefe_redacao", "diretor", "publicacao"] as const)
    : (["editor_editoria", "editor_canal", "chefe_redacao", "publicacao"] as const);
  return steps;
}

async function seed() {
  await reset();

  await db.insert(schema.tenants).values({
    id: TENANT, name: "Correio Braziliense", slug: "correio-braziliense", brand: "#0b4f6c",
    createdAt: new Date(now - 400 * 86400_000),
  });

  await db.insert(schema.editorias).values(
    EDITORIAS.map((e, i) => ({
      id: e.id, tenantId: TENANT, name: e.name, slug: e.id, color: e.color, order: i,
    })),
  );

  await db.insert(schema.users).values(
    USERS.map((u) => ({
      id: u.id, tenantId: TENANT, name: u.name, role: u.role, title: u.title,
      email: `${u.id.replace("u-", "")}@correiobraziliense.com.br`, team: u.team ?? null,
      avatarColor: u.color, editoriaIds: u.editoriaIds ?? [], channels: u.channels ?? [],
      blockedForLock: u.blocked ?? false,
    })),
  );

  const allPautas = [...P, ...FLOW];

  for (const p of allPautas) {
    await db.insert(schema.pautas).values({
      id: p.id, tenantId: TENANT, title: p.title, editoriaId: p.editoriaId, source: p.source,
      sourceType: p.sourceType ?? "externa", collectedAt: hours(p.ageHours), priority: p.priority,
      score: p.score, status: p.status, responsibleId: p.responsibleId ?? null,
      suggestedChannel: p.suggestedChannel ?? null, tags: p.tags, trend: p.trend,
      confidential: p.confidential ?? false, restrictedTeam: p.restrictedTeam ?? null,
      sensitiveTopic: p.sensitive ?? false, createdAt: hours(p.ageHours),
    });

    await db.insert(schema.pautaAnalysis).values({
      id: `an-${p.id}`, tenantId: TENANT, pautaId: p.id, summary: p.summary,
      analysis: `${p.summary} A IA identificou a narrativa "${p.narrative}" e recomenda apuração multi-fonte. O tema apresenta tendência ${p.trend === "up" ? "de alta" : p.trend === "down" ? "de baixa" : "estável"} de interesse.`,
      entities: p.entities, suggestedEditoria: p.editoriaId, narrative: p.narrative,
      relatedSources: ["Agência Brasília", "Portais nacionais", "Redes sociais"],
      collectionHistory: [
        { at: hours(p.ageHours + 1).toISOString(), source: p.source },
        { at: hours(p.ageHours).toISOString(), source: "Monitoramento Cyrus" },
      ],
      trendSignals: p.trend === "up" ? ["Buscas em alta", "Menções crescendo em X"] : ["Volume estável"],
      editorialRisk: p.risk, approachSuggestions: p.approaches, recommendedChannels: p.channels,
      aiModel: "cyrus-analysis-v1", generatedAt: hours(p.ageHours),
    });

    // Auditoria: coleta + análise
    await db.insert(schema.auditLogs).values([
      { id: crypto.randomUUID(), tenantId: TENANT, action: "pauta.coletada", actorId: null, actorName: "Sistema Cyrus", entityType: "pauta", entityId: p.id, detail: `Pauta coletada de ${p.source}`, meta: null, sensitive: false, createdAt: hours(p.ageHours + 1) },
      { id: crypto.randomUUID(), tenantId: TENANT, action: "ia.analise", actorId: null, actorName: "IA Cyrus", entityType: "pauta", entityId: p.id, detail: "Análise automática concluída", meta: { model: "cyrus-analysis-v1" }, sensitive: p.sensitive ?? false, createdAt: hours(p.ageHours) },
    ]);
  }

  // Fluxos: locks, content pieces, versões, aprovações, publicações
  for (const p of FLOW) {
    const owner = p.responsibleId!;
    const ownerUser = USERS.find((u) => u.id === owner)!;
    const deadline = p.flow === "sem_link" ? new Date(now - 26 * 3600_000) : daysAhead(1);

    // Lock
    await db.insert(schema.locks).values({
      id: `lk-${p.id}`, tenantId: TENANT, pautaId: p.id, ownerId: owner, channels: p.channels,
      deadline, note: "Pauta assumida via Workspace", operationalPriority: p.priority === "red" ? "urgente" : "normal",
      editorialDestination: p.editoriaId, active: true, createdAt: hours(p.ageHours - 1),
    });
    await db.insert(schema.auditLogs).values({
      id: crypto.randomUUID(), tenantId: TENANT, action: "pauta.bloqueada", actorId: owner, actorName: ownerUser.name,
      entityType: "pauta", entityId: p.id, detail: `Bloqueada para canais: ${p.channels.join(", ")}`, meta: null, sensitive: false, createdAt: hours(p.ageHours - 1),
    });

    // Content pieces por canal (gera com fallback determinístico)
    for (const channel of p.channels) {
      const gen = await generateChannelContent({
        title: p.title, editoria: EDITORIAS.find((e) => e.id === p.editoriaId)!.name,
        summary: p.summary, tags: p.tags, channel,
      });
      const pieceId = `cp-${p.id}-${channel}`;
      const pieceStatus =
        p.flow === "bloqueada" ? "rascunho" :
        p.flow === "em_edicao" ? "em_edicao" :
        p.flow === "em_aprovacao" ? "em_aprovacao" :
        p.flow === "aprovada" ? "aprovado" :
        p.flow === "sem_link" ? "publicado" : "publicado";

      const chain = makeApprovalChain(p.sensitive ?? false);
      const approvalStep = p.flow === "em_aprovacao" ? chain[1] : null;

      await db.insert(schema.contentPieces).values({
        id: pieceId, tenantId: TENANT, pautaId: p.id, channel, status: pieceStatus,
        fields: gen.fields, currentVersion: p.flow === "bloqueada" ? 1 : 2, priority: p.priority,
        tags: p.tags, createdById: owner, approvalStep, createdAt: hours(p.ageHours - 1), updatedAt: hours(2),
      });

      // Versão 1 — IA
      await db.insert(schema.contentVersions).values({
        id: `${pieceId}-v1`, tenantId: TENANT, contentPieceId: pieceId, versionNumber: 1,
        fields: gen.fields, authorId: "ia", authorName: "IA Cyrus", origin: "ia",
        reason: "Rascunho inicial gerado por IA", diff: [], createdAt: hours(p.ageHours - 1),
      });
      await db.insert(schema.auditLogs).values({
        id: crypto.randomUUID(), tenantId: TENANT, action: "conteudo.gerado", actorId: owner, actorName: ownerUser.name,
        entityType: "content_piece", entityId: pieceId, detail: `Conteúdo gerado para ${channel}`, meta: { model: gen.model }, sensitive: false, createdAt: hours(p.ageHours - 1),
      });

      // Versão 2 — edição do usuário (exceto quando só bloqueada)
      if (p.flow !== "bloqueada") {
        const edited = { ...gen.fields } as Record<string, unknown>;
        const firstKey = Object.keys(edited)[0];
        if (firstKey && typeof edited[firstKey] === "string") {
          edited[firstKey] = `${edited[firstKey]}`;
        }
        await db.insert(schema.contentVersions).values({
          id: `${pieceId}-v2`, tenantId: TENANT, contentPieceId: pieceId, versionNumber: 2,
          fields: edited, authorId: owner, authorName: ownerUser.name, origin: "usuario",
          reason: "Revisão editorial", diff: [{ field: firstKey ?? "titulo", before: "versão IA", after: "versão revisada" }],
          createdAt: hours(3),
        });
        await db.insert(schema.auditLogs).values({
          id: crypto.randomUUID(), tenantId: TENANT, action: "conteudo.editado", actorId: owner, actorName: ownerUser.name,
          entityType: "content_piece", entityId: pieceId, detail: "Nova versão criada", meta: { versao: 2 }, sensitive: false, createdAt: hours(3),
        });
      }

      // Aprovações
      if (["em_aprovacao", "aprovada", "publicada", "sem_link"].includes(p.flow)) {
        for (const [idx, step] of chain.entries()) {
          let status = "aprovado";
          if (p.flow === "em_aprovacao") status = idx === 0 ? "aprovado" : "pendente";
          const reviewer =
            step === "editor_editoria" ? (p.editoriaId === "politica" ? "u-claudia" : p.editoriaId === "cidades" ? "u-andre" : "u-paulo") :
            step === "editor_canal" ? "u-bruna" :
            step === "chefe_redacao" ? "u-paulo" :
            step === "diretor" ? "u-marina" : "u-paulo";
          const reviewerUser = USERS.find((u) => u.id === reviewer)!;
          await db.insert(schema.approvals).values({
            id: `${pieceId}-ap-${step}`, tenantId: TENANT, contentPieceId: pieceId, step, stepOrder: idx,
            status, reviewerId: status === "aprovado" ? reviewer : null,
            reviewerName: status === "aprovado" ? reviewerUser.name : null,
            comment: status === "aprovado" ? "Aprovado." : null,
            createdAt: hours(4 - idx * 0.2), resolvedAt: status === "aprovado" ? hours(3.5 - idx * 0.2) : null,
          }).onConflictDoNothing();
        }
      }

      // Publicações
      if (["publicada", "sem_link"].includes(p.flow)) {
        const hasLink = p.flow === "publicada";
        await db.insert(schema.publications).values({
          id: `pub-${pieceId}`, tenantId: TENANT, contentPieceId: pieceId, channel,
          finalUrl: hasLink ? `https://www.correiobraziliense.com.br/${p.editoriaId}/${p.id}-${channel}` : null,
          publishedAt: hasLink ? hours(p.ageHours - 3) : null,
          dueAt: deadline, registeredById: hasLink ? owner : null,
          views: hasLink ? 4200 + Math.floor(Math.random() * 30000) : 0,
          shares: hasLink ? 120 + Math.floor(Math.random() * 900) : 0,
          comments: hasLink ? 30 + Math.floor(Math.random() * 400) : 0,
          engagement: hasLink ? Number((2 + Math.random() * 6).toFixed(1)) : 0,
          createdAt: hours(p.ageHours - 3),
        });
        if (hasLink) {
          await db.insert(schema.auditLogs).values({
            id: crypto.randomUUID(), tenantId: TENANT, action: "conteudo.publicado", actorId: owner, actorName: ownerUser.name,
            entityType: "content_piece", entityId: pieceId, detail: `Link final registrado (${channel})`, meta: null, sensitive: false, createdAt: hours(p.ageHours - 3),
          });
        }
      }
    }

    // Comentários de exemplo
    await db.insert(schema.comments).values({
      id: `cm-${p.id}`, tenantId: TENANT, contentPieceId: `cp-${p.id}-${p.channels[0]}`,
      authorId: "u-paulo", authorName: "Paulo Tavares", text: "Atenção ao lead, deixar o dado principal na primeira linha.",
      createdAt: hours(3),
    });
  }

  // Usuário com pauta sem link em atraso fica bloqueado para novo lock
  await db.update(schema.users).set({ blockedForLock: true }).where(
    (await import("drizzle-orm")).eq(schema.users.id, "u-larissa"),
  );

  // Log sensível de exemplo (mudança de permissão)
  await db.insert(schema.auditLogs).values({
    id: crypto.randomUUID(), tenantId: TENANT, action: "permissao.alterada", actorId: "u-ricardo", actorName: "Ricardo Bastos",
    entityType: "user", entityId: "u-felipe", detail: "Acesso à editoria Política concedido", meta: { editoria: "politica" }, sensitive: true, createdAt: hours(48),
  });

  const counts = {
    pautas: allPautas.length, users: USERS.length, editorias: EDITORIAS.length,
  };
  console.log("Seed concluído:", counts);
}

seed().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
