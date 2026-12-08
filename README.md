# DiaCerto Site (web + API + Postgres)

Stack em Docker para o **mesmo domínio de dados** do app mobile:

| Serviço | Função |
|---------|--------|
| `db` | PostgreSQL 16 (schema espelho do SQLite + `atualizado_em` + tombstones) |
| `api` | FastAPI — CRUD do site + **sync** para o app |
| `web` | React (Vite) — Hoje, Finanças, Organização |
| `caddy` | Proxy TLS (perfil opcional `caddy`) |

O app Expo **mantém SQLite local** e sincroniza quando houver rede (`/v1/sync/pull` e `/v1/sync/push`). Contrato detalhado: [`SYNC.md`](./SYNC.md). Wiring no cliente mobile ainda pendente.

## Subir localmente

```bash
cd site
cp .env.example .env   # ajuste senhas/token
docker compose up --build
```

- Site: http://localhost:8080  
- API docs: http://localhost:8000/docs (também via http://localhost:8080/api/docs)  
- Health: http://localhost:8000/health  

O nginx do `web` faz proxy de `/api/*` → API. O front usa `VITE_API_URL=/api` por padrão.

Token: header `X-Api-Token` (valor de `API_TOKEN`, default de desenvolvimento `dev-token-troque-em-producao`).

### Dev do front sem Docker

```bash
cd site/web
VITE_API_URL=http://localhost:8000 npm run dev
```

(API + Postgres ainda precisam estar no ar.)

## Caddy (DNS + SSL)

```bash
# no .env: DOMAIN=diacerto.seudominio.com
docker compose --profile caddy up --build -d
```

O `Caddyfile` encaminha `/api/*` → API e o resto → web. Aponta o DNS do domínio para o servidor.

## Módulos no site

- **Hoje** — cota, saldo do dia, atalhos estudos/tarefas  
- **Finanças** — ciclo/snapshot bootstrap, lançamentos (centavos)  
- **Tarefas** — quadros + kanban (mover / apagar)  
- **Estudos** — matérias e sessões  
- **Listas** — listas e itens (marcar feito)  
- **Zap** — modelos de mensagem  
- **Cofre** — itens em texto plano (§103)

## Finanças

- Valores em **centavos** (inteiro).  
- `dias_restantes` mínimo 1 na criação de snapshot.  
- Botão “Criar ciclo + snapshot de teste” em Finanças para bootstrap.

## Próximos passos (app)

1. Migration SQLite aditiva: coluna `atualizado_em` nas tabelas sync + fila de tombstones local.  
2. Serviço `syncRemoto` no Expo (offline-first: escreve SQLite, push/pull em background).  
3. Nunca logar token/cofre.
