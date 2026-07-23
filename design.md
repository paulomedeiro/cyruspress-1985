# Cyrus Press — Design

Plataforma editorial multi-tenant com IA para empresas de comunicação (web). Estética **clara e jornalística**: papel off-white, tinta quase-preta, uma cor de marca petróleo ("Cyrus Blue") para navegação/ações e semáforo de prioridade (vermelho/amarelo/verde) para pautas. Densidade controlada de redação — muitos dados, hierarquia clara, tom institucional e confiável.

## Brand & Colors

Tokens em `packages/web/src/web/styles.css` (`:root`). Light por padrão.

| Token | Valor | Uso |
|-------|-------|-----|
| background | #FAF8F3 | Fundo papel |
| foreground | #16181D | Tinta / texto principal |
| card | #FFFFFF | Superfícies, cartões |
| muted / muted-foreground | #EFEBE3 / #6B6F76 | Texto secundário, fundos suaves |
| border | #E4DFD5 | Fios / divisórias |
| primary (Cyrus Blue) | #0B4F6C | Masthead, nav ativa, botões, links |
| primary-hover | #0A425A | Hover de ações |
| accent (ink red) | #B23A2E | Régua de masthead, destaques editoriais |
| priority-red | #C0392B | Pauta urgente |
| priority-amber | #D99400 | Pauta importante |
| priority-green | #2E9E5B | Pauta opcional |
| positive / negative | #2E9E5B / #C0392B | Tendência alta / baixa |

## Typography

- **Display / masthead**: `Fraunces` (serifa editorial) — títulos, nome Cyrus Press, headings de seção.
- **Corpo / UI**: `IBM Plex Sans` — textos, tabelas, labels, dados.
- **Mono (opcional)**: `IBM Plex Mono` — scores, IDs, timestamps de auditoria.
Carregadas via Google Fonts em `index.html`. Hierarquia por tamanho/peso, entrelinha generosa em textos longos.

## Layout

App shell fixo:
- **Masthead** (topo): logo Cyrus Press + tenant atual, busca global, seletor de persona, ações rápidas.
- **Sidebar esquerda**: navegação por caixas/filas + módulos (Workspace, Caixas, Aprovações, Publicação, Auditoria, Dashboards, Admin).
- **Workspace principal**: split — lista de pautas (esquerda) + painel de detalhe (direita).

Cartões com cantos suaves (radius 0.5rem), sombras discretas, fios finos. Chips de prioridade com bolinha colorida. Barra lateral de cor na esquerda de cada card de pauta indicando prioridade.

## Pages & Screens

- **Workspace** (`pages/index.tsx`) — lista + detalhe IA.
- **Caixas** (`pages/boxes.tsx`) — inbox, editorial, bloqueadas, pendentes, aprovação, publicação, sem link.
- **Pauta/Conteúdo** (`pages/content.tsx`) — editor + versões + aprovação.
- **Auditoria** (`pages/audit.tsx`) — logs pesquisáveis.
- **Dashboards** (`pages/dashboards.tsx`) — métricas.
- **Admin** (`pages/admin.tsx`) — usuários, editorias, canais, RBAC/ABAC, tenants.

## Key User Flows

1. Jornalista abre Workspace → filtra pautas → seleciona → lê análise IA → bloqueia pauta (canais+prazo) → IA gera rascunhos por canal → edita → envia para aprovação → editor aprova → vai para publicação → registra link final.
2. Liderança abre Dashboards → acompanha produtividade, prazos, performance pós-publicação.
3. Auditoria consulta logs por evento/entidade dentro do tenant.

## Architecture

- API oRPC tipada; persona atual via header `x-persona-id`, RBAC/ABAC aplicado server-side.
- Queries/mutations em `queries/` (um arquivo por feature), TanStack Query.
- IA via gateway (openai/gpt-5.4-mini) com fallback determinístico para a demo.
