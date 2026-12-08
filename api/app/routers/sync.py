"""
Sync app SQLite ↔ Postgres.

Contrato (v1):
- Header: X-Api-Token ou Authorization: Bearer
- GET  /v1/sync/pull?since=ISO&dispositivo_id=
- POST /v1/sync/push  body: { dispositivo_id, upserts: { tabela: [rows] }, deletes: [{ tabela, id }] }
- Last-write-wins por campo `atualizado_em` (string ISO comparável).
"""

from __future__ import annotations

from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth import exigir_token
from app.db import get_db
from app.tables import PK, SYNC_TABLES

router = APIRouter(prefix="/v1/sync", tags=["sync"], dependencies=[Depends(exigir_token)])

TZ = ZoneInfo("America/Sao_Paulo")


def agora_iso() -> str:
    return datetime.now(TZ).isoformat(timespec="seconds")


class DeleteOp(BaseModel):
    tabela: str
    id: str


class PushBody(BaseModel):
    dispositivo_id: str = Field(min_length=1)
    upserts: dict[str, list[dict[str, Any]]] = Field(default_factory=dict)
    deletes: list[DeleteOp] = Field(default_factory=list)


@router.get("/pull")
def pull(
    since: str = "",
    dispositivo_id: str = "anon",
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    dados: dict[str, list[dict[str, Any]]] = {}
    for tabela in SYNC_TABLES:
        if since:
            rows = db.execute(
                text(
                    f'SELECT * FROM "{tabela}" WHERE atualizado_em > :since ORDER BY atualizado_em'
                ),
                {"since": since},
            ).mappings().all()
        else:
            rows = db.execute(text(f'SELECT * FROM "{tabela}"')).mappings().all()
        dados[tabela] = [dict(r) for r in rows]

    if since:
        tombs = db.execute(
            text(
                "SELECT tabela, id, apagado_em FROM sync_tombstones WHERE apagado_em > :since"
            ),
            {"since": since},
        ).mappings().all()
    else:
        tombs = []

    db.execute(
        text(
            """
            INSERT INTO sync_dispositivos (dispositivo_id, ultimo_pull_em)
            VALUES (:id, :t)
            ON CONFLICT (dispositivo_id) DO UPDATE SET ultimo_pull_em = EXCLUDED.ultimo_pull_em
            """
        ),
        {"id": dispositivo_id, "t": agora_iso()},
    )
    db.commit()

    return {
        "servidor_em": agora_iso(),
        "upserts": dados,
        "deletes": [dict(t) for t in tombs],
    }


@router.post("/push")
def push(body: PushBody, db: Session = Depends(get_db)) -> dict[str, Any]:
    aplicados = 0
    rejeitados = 0

    for op in body.deletes:
        if op.tabela not in SYNC_TABLES:
            raise HTTPException(400, f"Tabela inválida: {op.tabela}")
        pk = PK[op.tabela]
        db.execute(text(f'DELETE FROM "{op.tabela}" WHERE "{pk}" = :id'), {"id": op.id})
        db.execute(
            text(
                """
                INSERT INTO sync_tombstones (tabela, id, apagado_em)
                VALUES (:t, :i, :a)
                ON CONFLICT (tabela, id) DO UPDATE SET apagado_em = EXCLUDED.apagado_em
                """
            ),
            {"t": op.tabela, "i": op.id, "a": agora_iso()},
        )
        aplicados += 1

    for tabela, rows in body.upserts.items():
        if tabela not in SYNC_TABLES:
            raise HTTPException(400, f"Tabela inválida: {tabela}")
        pk = PK[tabela]
        for row in rows:
            if pk not in row:
                raise HTTPException(400, f"Linha sem PK {pk} em {tabela}")
            row = dict(row)
            if not row.get("atualizado_em"):
                row["atualizado_em"] = agora_iso()

            existente = db.execute(
                text(f'SELECT atualizado_em FROM "{tabela}" WHERE "{pk}" = :id'),
                {"id": row[pk]},
            ).mappings().first()

            if existente and existente["atualizado_em"] and row["atualizado_em"] < existente["atualizado_em"]:
                rejeitados += 1
                continue

            cols = list(row.keys())
            col_sql = ", ".join(f'"{c}"' for c in cols)
            val_sql = ", ".join(f":{c}" for c in cols)
            set_sql = ", ".join(f'"{c}" = EXCLUDED."{c}"' for c in cols if c != pk)
            db.execute(
                text(
                    f"""
                    INSERT INTO "{tabela}" ({col_sql}) VALUES ({val_sql})
                    ON CONFLICT ("{pk}") DO UPDATE SET {set_sql}
                    """
                ),
                row,
            )
            # remove tombstone se reapareceu
            db.execute(
                text("DELETE FROM sync_tombstones WHERE tabela = :t AND id = :i"),
                {"t": tabela, "i": str(row[pk])},
            )
            aplicados += 1

    db.execute(
        text(
            """
            INSERT INTO sync_dispositivos (dispositivo_id, ultimo_push_em)
            VALUES (:id, :t)
            ON CONFLICT (dispositivo_id) DO UPDATE SET ultimo_push_em = EXCLUDED.ultimo_push_em
            """
        ),
        {"id": body.dispositivo_id, "t": agora_iso()},
    )
    db.commit()
    return {"ok": True, "aplicados": aplicados, "rejeitados_lww": rejeitados, "servidor_em": agora_iso()}
