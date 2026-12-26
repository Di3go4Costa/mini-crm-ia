# Mini-CRM y automatizador de embudo con IA

CRM para una agencia de marketing: tablero Kanban, lead scoring automático, copiloto de correos con IA (con plantilla de respaldo) y métricas del embudo.

**Stack:** React · TypeScript · Vite · Tailwind · TanStack Query · dnd-kit · Recharts · Node · Express · Zod · Prisma · PostgreSQL · JWT

![Tablero Kanban](docs/tablero.png)
![Copiloto de correo](docs/copiloto.png)
![Métricas del embudo](docs/metricas.png)

**Autor:** Yeison David Acosta Castiblanco

## Arranque local

Requisitos: Node 20 o superior, y Docker (o un PostgreSQL propio).

```bash
docker compose up -d

cd backend
cp .env.example .env          # cambia JWT_ACCESS_SECRET y WEBHOOK_SECRET
npm install
npx prisma migrate dev --name init   # crea las tablas y la primera migración
npm run db:seed               # borra los datos y carga 2 usuarios y 16 leads
npm test
npm run dev                   # http://localhost:4000

# en otra terminal
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

El archivo `.env.example` del backend describe cada variable. Sube al repositorio la carpeta `prisma/migrations` que se genera.

| Usuario demo | Contraseña |
|---|---|
| admin@agencia.test | Admin123! |
| agente@agencia.test | Agente123! |

### Pruebas con curl (bash)

```bash
API=http://localhost:4000/api

# Ingesta pública (usa tu WEBHOOK_SECRET)
curl -X POST $API/webhooks/leads -H 'Content-Type: application/json' \
  -H 'x-webhook-secret: cambia-este-secreto-de-webhook' \
  -d '{"full_name":"Ana Prueba","email":"ana@example.com","campaign_source":"META_ADS","budget_estimated":3000}'

# Login
TOKEN=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@agencia.test","password":"Admin123!"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).accessToken')
AUTH="Authorization: Bearer $TOKEN"

curl -H "$AUTH" "$API/leads?source=META_ADS&minScore=20"
ID=pega-aqui-un-id

curl -X PATCH $API/leads/$ID/stage -H "$AUTH" -H 'Content-Type: application/json' -d '{"stage":"CONTACTED"}'
curl -X POST $API/leads/$ID/events -H "$AUTH" -H 'Content-Type: application/json' -d '{"type":"MEETING_BOOKED"}'
curl -X POST $API/leads/$ID/draft-email -H "$AUTH" -H 'Content-Type: application/json' -d '{"tone":"consultivo"}'
curl -H "$AUTH" "$API/analytics/funnel?from=2026-01-01&to=2026-12-31&source=GOOGLE_ADS"
```

### Antes de publicarlo en internet

- La cookie usa `SameSite=Strict`: frontend y API deben estar en el mismo sitio (mismo dominio o subdominios).
- Detrás de un proxy hay que configurar `app.set('trust proxy', 1)` para que el límite de peticiones use la IP real.
- Las automatizaciones usan eventos en memoria: si el servidor se reinicia en ese instante, se pierden. El siguiente paso sería una cola o tabla *outbox*.
- El seed es solo para demostración. No uses esas contraseñas en producción.

## Arquitectura

```
React (Vite) ──/api──> Express ──> Prisma ──> PostgreSQL
                          │
                          ├─ scoringEngine (funciones puras)
                          ├─ automation (evento interno al cambiar de etapa) ──> correo / webhook saliente
                          └─ aiCopyService ──> Gemini | OpenAI | plantilla

Meta / Google Forms / landing ──x-webhook-secret──> POST /api/webhooks/leads
```

Decisiones para explicar en una entrevista:

- **Sesión:** access token de 15 min en memoria y refresh token en cookie HttpOnly, rotado en cada uso y guardado como hash.
- **RBAC por fila:** un `SALES_AGENT` solo ve sus leads; un `ADMIN` ve todos, reasigna y elimina.
- **Concurrencia:** el cambio de etapa bloquea la fila y responde 409 si otra persona ya movió el lead.
- **Automatizaciones:** corren después del commit; la bienvenida y la conversión usan una clave única para no repetirse.
- **Conversión:** se calcula con el historial de etapas, no solo con la etapa actual.

### Árbol de carpetas

```
backend/.env.example
backend/package.json
backend/prisma/schema.prisma
backend/prisma/seed.ts
backend/src/app.ts
backend/src/config/env.ts
backend/src/lib/errors.ts
backend/src/lib/prisma.ts
backend/src/lib/sanitize.ts
backend/src/middleware/asyncHandler.ts
backend/src/middleware/auth.ts
backend/src/middleware/errorHandler.ts
backend/src/middleware/rateLimit.ts
backend/src/modules/analytics/analytics.routes.ts
backend/src/modules/analytics/funnel.ts
backend/src/modules/auth/auth.routes.ts
backend/src/modules/leads/leads.routes.ts
backend/src/modules/leads/leads.schemas.ts
backend/src/modules/leads/leads.service.ts
backend/src/modules/leads/users.routes.ts
backend/src/modules/webhooks/webhooks.routes.ts
backend/src/server.ts
backend/src/services/aiCopyService.ts
backend/src/services/automation.ts
backend/src/services/mailService.ts
backend/src/services/scoringEngine.ts
backend/src/services/scoringService.ts
backend/src/types/express.d.ts
backend/tests/scoring.test.ts
backend/tsconfig.json
frontend/.env.example
frontend/index.html
frontend/package.json
frontend/postcss.config.js
frontend/src/App.tsx
frontend/src/api/client.ts
frontend/src/api/hooks.ts
frontend/src/auth/AuthContext.tsx
frontend/src/components/EmailCopilot.tsx
frontend/src/components/KanbanColumn.tsx
frontend/src/components/Layout.tsx
frontend/src/components/LeadCard.tsx
frontend/src/components/LeadDrawer.tsx
frontend/src/components/NewLeadModal.tsx
frontend/src/index.css
frontend/src/main.tsx
frontend/src/pages/AnalyticsPage.tsx
frontend/src/pages/KanbanPage.tsx
frontend/src/pages/LoginPage.tsx
frontend/src/types.ts
frontend/tailwind.config.js
frontend/tsconfig.json
frontend/vite.config.ts
```

## Base de datos

Relaciones:

- `users` 1—N `leads` (`assigned_to_id`; si se borra el usuario queda en NULL).
- `leads` 1—N `lead_events` (historial y puntaje; se borran con el lead).
- `leads` 1—N `stage_transitions` (base de las tasas de conversión).
- `users` 1—N `refresh_tokens` (sesiones revocables).

Índices: `stage`, `campaign_source`, `lead_score`, `assigned_to_id`, `created_at` y `lead_events(lead_id, created_at)`.

### Reglas de scoring

| Componente | Puntos |
|---|---|
| Fuente | Referido 20 · WhatsApp 15 · Google 12 · Orgánico 10 · Meta 8 |
| Presupuesto (USD) | ≥10.000: 25 · ≥5.000: 18 · ≥2.000: 12 · ≥500: 6 |
| Datos | Teléfono +5 · Empresa +5 |
| Apertura de correo | 3 (máx. 3 veces) |
| Formulario | 10 (máx. 2) |
| Respuesta | 12 (máx. 2) |
| Cotización | 20 (máx. 1) |
| Reunión | 25 (máx. 1) |
| Inactividad | −10 (>14 días) · −20 (>30 días) |

El total se limita a 0–100. La inactividad se aplica cuando el score se recalcula (no hay tarea nocturna).
