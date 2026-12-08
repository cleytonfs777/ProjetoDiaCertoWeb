# Contrato de sync — app SQLite ↔ API Postgres

Autenticação em todos os endpoints (exceto `/health`):

- Header `X-Api-Token: <API_TOKEN>` **ou**
- `Authorization: Bearer <API_TOKEN>`

Single-tenant (DECISOES §105). Não logar token nem conteúdo do cofre.

## Pull

`GET /v1/sync/pull?since=<ISO>&dispositivo_id=<id>`

| Campo | Sem `since` | Com `since` |
|-------|-------------|-------------|
| `upserts.<tabela>` | Dump completo | Linhas com `atualizado_em > since` |
| `deletes` | `[]` | Tombstones com `apagado_em > since` |

Resposta:

```json
{
  "servidor_em": "2026-03-08T12:00:00-03:00",
  "upserts": { "lancamentos": [ { "id": "...", "atualizado_em": "...", "...": "..." } ] },
  "deletes": [ { "tabela": "lancamentos", "id": "...", "apagado_em": "..." } ]
}
```

Guarde `servidor_em` como próximo `since` (ou o máximo de `atualizado_em` aplicado).

## Push

`POST /v1/sync/push`

```json
{
  "dispositivo_id": "android-xxx",
  "upserts": {
    "lancamentos": [{ "id": "...", "atualizado_em": "...", "tipo": "DESPESA", "...": "..." }]
  },
  "deletes": [{ "tabela": "lancamentos", "id": "..." }]
}
```

- **LWW** por `atualizado_em` (string ISO). Push mais antigo que a linha do servidor → rejeitado (`rejeitados_lww`).
- Delete no servidor grava tombstone e remove a linha.
- Upsert que “ressuscita” id apaga o tombstone.

## Tabelas

`GET /v1/meta/tabelas` → `{ tabelas, pks }`.

Inclui finanças, estudos, tarefas, zap, listas, cofre plano, config, feriados, auditoria.

## Offline-first no Expo (próxima etapa)

1. Migration SQLite aditiva: `atualizado_em TEXT` nas tabelas sync + tabela local de tombstones / fila.
2. Toda escrita local atualiza `atualizado_em` (America/Sao_Paulo).
3. Background: push das mudanças locais → pull → aplicar LWW no SQLite.
4. Conflito: servidor manda; cliente reaplica se o local for mais novo no próximo push.
