"""Endpoints de leitura/escrita financeira para o site (centavos)."""

from __future__ import annotations

import uuid
from typing import Any, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth import exigir_token
from app.db import get_db
from app.domain.cota import cota_cents, saldo_do_dia_cents
from app.domain.dinheiro import formatar_brl
from app.routers.sync import agora_iso

router = APIRouter(prefix="/v1/financas", tags=["financas"], dependencies=[Depends(exigir_token)])


class LancamentoIn(BaseModel):
    tipo: Literal["RECEITA", "DESPESA"]
    valor_cents: int = Field(gt=0)
    descricao: str | None = None
    categoria_id: str | None = None
    data: str  # YYYY-MM-DD
    ciclo_id: str | None = None


@router.get("/hoje")
def estado_hoje(data: str | None = None, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Resumo do dia: snapshot + gastos do dia + saldo do dia."""
    if not data:
        # data civil SP aproximada via ISO local do servidor (container TZ)
        data = agora_iso()[:10]

    snap = db.execute(
        text("SELECT * FROM snapshots_diarios WHERE data = :d"),
        {"d": data},
    ).mappings().first()

    gasto = db.execute(
        text(
            """
            SELECT COALESCE(SUM(valor_cents), 0) AS s
            FROM lancamentos
            WHERE tipo = 'DESPESA' AND data = :d
            """
        ),
        {"d": data},
    ).scalar() or 0

    receita = db.execute(
        text(
            """
            SELECT COALESCE(SUM(valor_cents), 0) AS s
            FROM lancamentos
            WHERE tipo = 'RECEITA' AND data = :d
            """
        ),
        {"d": data},
    ).scalar() or 0

    ciclo = None
    if snap:
        ciclo = db.execute(
            text("SELECT * FROM ciclos WHERE id = :id"),
            {"id": snap["ciclo_id"]},
        ).mappings().first()

    saldo_total = db.execute(
        text(
            """
            SELECT COALESCE(SUM(CASE WHEN tipo='RECEITA' THEN valor_cents ELSE -valor_cents END), 0)
            FROM lancamentos
            """
        )
    ).scalar() or 0

    if snap:
        cota = int(snap["cota_cents"])
        sdd = saldo_do_dia_cents(cota, int(gasto))
        return {
            "data": data,
            "snapshot": dict(snap),
            "ciclo": dict(ciclo) if ciclo else None,
            "gasto_do_dia_cents": int(gasto),
            "receita_do_dia_cents": int(receita),
            "saldo_do_dia_cents": sdd,
            "saldo_total_cents": int(saldo_total),
            "cota_formatada": formatar_brl(cota),
            "saldo_do_dia_formatado": formatar_brl(sdd),
        }

    return {
        "data": data,
        "snapshot": None,
        "ciclo": None,
        "gasto_do_dia_cents": int(gasto),
        "receita_do_dia_cents": int(receita),
        "saldo_do_dia_cents": None,
        "saldo_total_cents": int(saldo_total),
        "mensagem": "Sem snapshot para esta data. Abra o app ou crie o ciclo no site.",
    }


@router.get("/lancamentos")
def listar_lancamentos(limit: int = 100, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.execute(
        text(
            "SELECT * FROM lancamentos ORDER BY data DESC, criado_em DESC LIMIT :n"
        ),
        {"n": limit},
    ).mappings().all()
    return [dict(r) for r in rows]


@router.post("/lancamentos")
def criar_lancamento(body: LancamentoIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    lid = f"lan_{uuid.uuid4().hex[:12]}"
    agora = agora_iso()
    db.execute(
        text(
            """
            INSERT INTO lancamentos
              (id, tipo, valor_cents, descricao, categoria_id, data, criado_em, ciclo_id, atualizado_em)
            VALUES
              (:id, :tipo, :valor, :desc, :cat, :data, :criado, :ciclo, :atu)
            """
        ),
        {
            "id": lid,
            "tipo": body.tipo,
            "valor": body.valor_cents,
            "desc": body.descricao,
            "cat": body.categoria_id,
            "data": body.data,
            "criado": agora,
            "ciclo": body.ciclo_id,
            "atu": agora,
        },
    )
    db.commit()
    return {"id": lid, "atualizado_em": agora}


@router.get("/ciclos")
def listar_ciclos(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.execute(text("SELECT * FROM ciclos ORDER BY inicio DESC")).mappings().all()
    return [dict(r) for r in rows]


@router.get("/categorias")
def listar_categorias(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.execute(
        text("SELECT * FROM categorias WHERE ativa = 1 ORDER BY tipo, nome")
    ).mappings().all()
    return [dict(r) for r in rows]


class SnapshotIn(BaseModel):
    data: str
    ciclo_id: str
    saldo_base_cents: int
    reserva_cents: int = 0
    saldo_distribuivel_cents: int
    dias_restantes: int
    sobra_cents: int = 0


@router.post("/snapshots")
def upsert_snapshot(body: SnapshotIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    dias = max(1, body.dias_restantes)
    cota = cota_cents(body.saldo_distribuivel_cents, dias)
    agora = agora_iso()
    db.execute(
        text(
            """
            INSERT INTO snapshots_diarios (
              data, ciclo_id, saldo_base_cents, reserva_cents, saldo_distribuivel_cents,
              dias_restantes, cota_cents, sobra_cents, criado_em, recalculado_em, atualizado_em
            ) VALUES (
              :data, :ciclo, :base, :res, :dist, :dias, :cota, :sobra, :criado, NULL, :atu
            )
            ON CONFLICT (data) DO UPDATE SET
              ciclo_id = EXCLUDED.ciclo_id,
              saldo_base_cents = EXCLUDED.saldo_base_cents,
              reserva_cents = EXCLUDED.reserva_cents,
              saldo_distribuivel_cents = EXCLUDED.saldo_distribuivel_cents,
              dias_restantes = EXCLUDED.dias_restantes,
              cota_cents = EXCLUDED.cota_cents,
              sobra_cents = EXCLUDED.sobra_cents,
              recalculado_em = EXCLUDED.atualizado_em,
              atualizado_em = EXCLUDED.atualizado_em
            """
        ),
        {
            "data": body.data,
            "ciclo": body.ciclo_id,
            "base": body.saldo_base_cents,
            "res": body.reserva_cents,
            "dist": body.saldo_distribuivel_cents,
            "dias": dias,
            "cota": cota,
            "sobra": body.sobra_cents,
            "criado": agora,
            "atu": agora,
        },
    )
    db.commit()
    return {"data": body.data, "cota_cents": cota}


class CicloIn(BaseModel):
    inicio: str
    data_pagamento: str
    dia_base: str
    origem_data: Literal["AUTO_5DU", "MANUAL"] = "MANUAL"
    reserva_modo: str = "NENHUMA"
    reserva_percentual_bp: int = 0
    reserva_alvo_cents: int = 0


@router.post("/ciclos")
def criar_ciclo(body: CicloIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    cid = f"cic_{uuid.uuid4().hex[:12]}"
    agora = agora_iso()
    db.execute(
        text(
            """
            INSERT INTO ciclos (
              id, inicio, data_pagamento, dia_base, origem_data,
              reserva_modo, reserva_percentual_bp, reserva_alvo_cents,
              reserva_realizada_cents, fechado, atualizado_em
            ) VALUES (
              :id, :ini, :pag, :base, :ori, :modo, :bp, :alvo, NULL, 0, :atu
            )
            """
        ),
        {
            "id": cid,
            "ini": body.inicio,
            "pag": body.data_pagamento,
            "base": body.dia_base,
            "ori": body.origem_data,
            "modo": body.reserva_modo,
            "bp": body.reserva_percentual_bp,
            "alvo": body.reserva_alvo_cents,
            "atu": agora,
        },
    )
    db.commit()
    return {"id": cid}
