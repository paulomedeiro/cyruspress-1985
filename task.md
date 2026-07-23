# Cyrus Press — Task Tracker

Plataforma editorial multi-tenant com IA. Tenant demo: Correio Braziliense.
Stack: Bun + Vite + React + Hono + Drizzle/Turso. PT-BR. Light journalistic.
AI: gateway real (openai/gpt-5.4-mini) com fallback determinístico.
Auth: seletor de persona mockado (header x-persona-id) + RBAC/ABAC server-side.

## Fases

### F0 — Fundação
- [x] app_init
- [ ] design.md + styles.css (paleta papel/tinta, Cyrus Blue, prioridade R/A/V) + fonts
- [ ] schema Drizzle (tenants, users, editorias, pautas, analysis, locks, content_pieces, versions, approvals, comments, publications, audit_logs, publication_metrics)
- [ ] seed mock (Correio Braziliense: editorias, personas, ~35 pautas, análises, versões, aprovações, logs, métricas)
- [ ] rbac/abac helper + persona middleware

### F1 — Workspace principal
- [ ] API: pautas.list (filtros), pautas.get (detalhe + análise)
- [ ] Layout app shell (masthead, sidebar de caixas, persona switcher)
- [ ] Lista de pautas (esquerda) com todos os campos + filtros
- [ ] Painel de detalhe IA (direita) com estados

### F2 — Fluxos de conteúdo
- [ ] Bloqueio de pauta (modal: canais, prazo, obs, prioridade op, destino)
- [ ] Geração por canal (IA real + fallback) — campos mínimos por mídia
- [ ] Editor + versionamento (diff, restaurar, comentários)
- [ ] Aprovação hierárquica (submit, aprovar/reprovar/devolver/ajustes)
- [ ] Publicação (link final obrigatório, regra 24h)

### F3 — Caixas, auditoria, dashboards, admin
- [ ] Caixas e filas (inbox, editorial, bloqueadas, pendentes, aprovação, publicação, sem link, liderança)
- [ ] Auditoria/logs (busca por evento, sigilo tenant)
- [ ] Dashboards (produtividade ind/equipe/editoria/canal, performance, pendências, IA, prazo, impacto)
- [ ] Admin tenant + RBAC/ABAC (usuários, editorias, canais, papéis)
- [ ] Configurações multi-tenant

### F4 — Fechamento
- [x] build + lint limpos, dev :4200 verificado, deliver
- [ ] dev server rodando :4200
- [ ] deliver

## Decisões
- Modelo IA: openai/gpt-5.4-mini
- Persona atual persistida em localStorage, enviada via header x-persona-id
- Prioridade: vermelho=urgente, amarelo=importante, verde=opcional
- Canais fixos: impresso, revista, portal, instagram, facebook, youtube, x

## Progresso (retomada)
- [x] workflow.ts lib criado
- [x] rotas: approvals, publications, boxes, audit, dashboards, admin
- [x] index.ts compõe router completo
- [x] api.ts client envia header x-persona-id
- [x] provider.tsx (tema + persona context)
- [x] queries: session, pautas, workflow, insights
- [x] frontend: shell + páginas (index/boxes/content/audit/dashboards/admin)
- [x] build + lint limpos, dev :4200 verificado, deliver
