"""CRUD de organização (tarefas, estudos, listas, zap, cofre) para o site."""

from __future__ import annotations

import json
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth import exigir_token
from app.db import get_db
from app.routers.sync import agora_iso
from app.tables import PK, SYNC_TABLES

router = APIRouter(prefix="/v1", tags=["organizacao"], dependencies=[Depends(exigir_token)])


def _listar(db: Session, tabela: str, order: str = "") -> list[dict[str, Any]]:
    if tabela not in SYNC_TABLES:
        raise HTTPException(400, "Tabela inválida")
    sql = f'SELECT * FROM "{tabela}"'
    if order:
        sql += f" ORDER BY {order}"
    return [dict(r) for r in db.execute(text(sql)).mappings().all()]


@router.get("/tarefas/quadros")
def tarefas_quadros(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return [
        r
        for r in _listar(db, "tarefas_quadros", "ordem, nome")
        if int(r.get("arquivado") or 0) == 0
    ]


@router.get("/tarefas/cartoes")
def tarefas_cartoes(quadro_id: str | None = None, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    if quadro_id:
        rows = db.execute(
            text(
                'SELECT * FROM tarefas_cartoes WHERE quadro_id = :q AND arquivada_em IS NULL ORDER BY posicao'
            ),
            {"q": quadro_id},
        ).mappings().all()
        return [dict(r) for r in rows]
    return [
        r
        for r in _listar(db, "tarefas_cartoes", "posicao")
        if r.get("arquivada_em") is None
    ]


class CartaoIn(BaseModel):
    quadro_id: str
    titulo: str
    descricao: str = ""
    coluna: str = "PENDENTE"
    prioridade: str = "MEDIA"
    prazo: str | None = None
    posicao: float = 1000


@router.post("/tarefas/cartoes")
def criar_cartao(body: CartaoIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    cid = f"tcar_{uuid.uuid4().hex[:12]}"
    agora = agora_iso()
    db.execute(
        text(
            """
            INSERT INTO tarefas_cartoes (
              id, quadro_id, coluna, titulo, descricao, prioridade, prazo, lembrete_em,
              recorrencia, posicao, checklist_json, concluida_em, arquivada_em,
              proxima_instancia_id, origem_recorrencia_id, atualizado_em
            ) VALUES (
              :id, :q, :col, :tit, :desc, :pri, :prazo, NULL, NULL, :pos, '[]',
              NULL, NULL, NULL, NULL, :atu
            )
            """
        ),
        {
            "id": cid,
            "q": body.quadro_id,
            "col": body.coluna,
            "tit": body.titulo.strip(),
            "desc": body.descricao,
            "pri": body.prioridade,
            "prazo": body.prazo,
            "pos": body.posicao,
            "atu": agora,
        },
    )
    db.commit()
    return {"id": cid}


@router.patch("/tarefas/cartoes/{cartao_id}")
def patch_cartao(cartao_id: str, body: dict[str, Any], db: Session = Depends(get_db)) -> dict[str, Any]:
    allowed = {
        "titulo", "descricao", "coluna", "prioridade", "prazo", "lembrete_em",
        "recorrencia", "posicao", "checklist_json", "concluida_em", "arquivada_em",
    }
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        raise HTTPException(400, "Nada para atualizar")
    if "checklist_json" in updates and not isinstance(updates["checklist_json"], str):
        updates["checklist_json"] = json.dumps(updates["checklist_json"])
    updates["atualizado_em"] = agora_iso()
    sets = ", ".join(f'"{k}" = :{k}' for k in updates)
    updates["id"] = cartao_id
    db.execute(text(f'UPDATE tarefas_cartoes SET {sets} WHERE id = :id'), updates)
    db.commit()
    return {"ok": True}


@router.delete("/tarefas/cartoes/{cartao_id}")
def apagar_cartao(cartao_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    db.execute(text("DELETE FROM tarefas_cartoes WHERE id = :id"), {"id": cartao_id})
    db.execute(
        text(
            """
            INSERT INTO sync_tombstones (tabela, id, apagado_em) VALUES ('tarefas_cartoes', :id, :a)
            ON CONFLICT (tabela, id) DO UPDATE SET apagado_em = EXCLUDED.apagado_em
            """
        ),
        {"id": cartao_id, "a": agora_iso()},
    )
    db.commit()
    return {"ok": True}


@router.get("/estudos/materias")
def estudos_materias(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return _listar(db, "estudos_materias", "nome")


class MateriaIn(BaseModel):
    nome: str
    curso: str = "OUTRO"
    cor: str = "#3949AB"
    meta_semanal_minutos: int = 120


@router.post("/estudos/materias")
def criar_materia(body: MateriaIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    mid = f"emat_{uuid.uuid4().hex[:12]}"
    agora = agora_iso()
    curso = body.curso if body.curso in ("POS", "FACULDADE", "OUTRO") else "OUTRO"
    meta = max(1, body.meta_semanal_minutos)
    db.execute(
        text(
            """
            INSERT INTO estudos_materias
              (id, nome, curso, cor, meta_semanal_minutos, ativa, atualizado_em)
            VALUES (:id, :n, :c, :cor, :meta, 1, :a)
            """
        ),
        {"id": mid, "n": body.nome.strip(), "c": curso, "cor": body.cor, "meta": meta, "a": agora},
    )
    db.commit()
    return {"id": mid}


@router.get("/estudos/sessoes")
def estudos_sessoes(data: str | None = None, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    if data:
        rows = db.execute(
            text("SELECT * FROM estudos_sessoes WHERE data = :d ORDER BY hora_inicio"),
            {"d": data},
        ).mappings().all()
        return [dict(r) for r in rows]
    return _listar(db, "estudos_sessoes", "data, hora_inicio")


class SessaoIn(BaseModel):
    materia_id: str
    data: str
    hora_inicio: str
    duracao_minutos: int = 60
    status: str = "PLANEJADA"
    origem: str = "MANUAL"


@router.post("/estudos/sessoes")
def criar_sessao(body: SessaoIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    sid = f"eses_{uuid.uuid4().hex[:12]}"
    agora = agora_iso()
    dur = max(1, body.duracao_minutos)
    db.execute(
        text(
            """
            INSERT INTO estudos_sessoes (
              id, materia_id, bloco_id, data, hora_inicio, duracao_minutos,
              status, origem, iniciada_em, concluida_em, antecedencia_aviso_minutos, atualizado_em
            ) VALUES (
              :id, :m, NULL, :d, :h, :dur, :st, :ori, NULL, NULL, 10, :a
            )
            """
        ),
        {
            "id": sid,
            "m": body.materia_id,
            "d": body.data,
            "h": body.hora_inicio,
            "dur": dur,
            "st": body.status,
            "ori": body.origem,
            "a": agora,
        },
    )
    db.commit()
    return {"id": sid}


@router.get("/listas")
def listas(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return _listar(db, "listas", "criada_em DESC")


class ListaIn(BaseModel):
    nome: str
    tipo: str = "COMPRAS"


@router.post("/listas")
def criar_lista(body: ListaIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    lid = f"lst_{uuid.uuid4().hex[:12]}"
    agora = agora_iso()
    db.execute(
        text(
            """
            INSERT INTO listas (id, nome, tipo, eh_modelo, criada_em, atualizado_em)
            VALUES (:id, :n, :t, 0, :c, :a)
            """
        ),
        {"id": lid, "n": body.nome.strip(), "t": body.tipo, "c": agora, "a": agora},
    )
    db.commit()
    return {"id": lid}


@router.get("/listas/{lista_id}/itens")
def lista_itens(lista_id: str, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.execute(
        text("SELECT * FROM listas_itens WHERE lista_id = :id ORDER BY feito, posicao"),
        {"id": lista_id},
    ).mappings().all()
    return [dict(r) for r in rows]


class ItemListaIn(BaseModel):
    nome: str
    quantidade: float | None = None
    unidade: str | None = None
    categoria: str = "Outros"
    preco_cents: int | None = None
    posicao: float = 1000


@router.post("/listas/{lista_id}/itens")
def criar_item_lista(lista_id: str, body: ItemListaIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    iid = f"lsi_{uuid.uuid4().hex[:12]}"
    agora = agora_iso()
    db.execute(
        text(
            """
            INSERT INTO listas_itens (
              id, lista_id, nome, quantidade, unidade, categoria, feito, preco_cents, posicao, atualizado_em
            ) VALUES (
              :id, :lid, :n, :q, :u, :cat, 0, :p, :pos, :a
            )
            """
        ),
        {
            "id": iid,
            "lid": lista_id,
            "n": body.nome.strip(),
            "q": body.quantidade,
            "u": body.unidade,
            "cat": body.categoria,
            "p": body.preco_cents,
            "pos": body.posicao,
            "a": agora,
        },
    )
    db.commit()
    return {"id": iid}


@router.patch("/listas/itens/{item_id}")
def patch_item_lista(item_id: str, body: dict[str, Any], db: Session = Depends(get_db)) -> dict[str, Any]:
    allowed = {"nome", "quantidade", "unidade", "categoria", "feito", "preco_cents", "posicao"}
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        raise HTTPException(400, "Nada para atualizar")
    updates["atualizado_em"] = agora_iso()
    sets = ", ".join(f'"{k}" = :{k}' for k in updates)
    updates["id"] = item_id
    db.execute(text(f'UPDATE listas_itens SET {sets} WHERE id = :id'), updates)
    db.commit()
    return {"ok": True}


@router.get("/zap/modelos")
def zap_modelos(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return _listar(db, "zap_modelos", "favorito DESC, ordem, rotulo")


class ZapModeloIn(BaseModel):
    rotulo: str
    texto: str
    favorito: int = 0
    ordem: int = 0


@router.post("/zap/modelos")
def criar_zap_modelo(body: ZapModeloIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    zid = f"zmod_{uuid.uuid4().hex[:12]}"
    agora = agora_iso()
    db.execute(
        text(
            """
            INSERT INTO zap_modelos (id, rotulo, texto, ordem, favorito, de_fabrica, atualizado_em)
            VALUES (:id, :r, :t, :o, :f, 0, :a)
            """
        ),
        {
            "id": zid,
            "r": body.rotulo.strip(),
            "t": body.texto,
            "o": body.ordem,
            "f": body.favorito,
            "a": agora,
        },
    )
    db.commit()
    return {"id": zid}


@router.get("/cofre/itens")
def cofre_itens(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return _listar(db, "cofre_itens_plano", "favorito DESC, atualizado_em DESC")


class CofreIn(BaseModel):
    titulo: str
    usuario: str = ""
    senha: str = ""
    url: str = ""
    observacoes: str = ""
    categoria: str = ""
    favorito: int = 0


@router.post("/cofre/itens")
def criar_cofre(body: CofreIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    cid = f"cfit_{uuid.uuid4().hex[:12]}"
    agora = agora_iso()
    db.execute(
        text(
            """
            INSERT INTO cofre_itens_plano
              (id, titulo, usuario, senha, url, observacoes, categoria, favorito, atualizado_em)
            VALUES (:id, :t, :u, :s, :url, :o, :c, :f, :a)
            """
        ),
        {
            "id": cid,
            "t": body.titulo.strip(),
            "u": body.usuario,
            "s": body.senha,
            "url": body.url,
            "o": body.observacoes,
            "c": body.categoria,
            "f": body.favorito,
            "a": agora,
        },
    )
    db.commit()
    return {"id": cid}


@router.delete("/cofre/itens/{item_id}")
def apagar_cofre(item_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    db.execute(text("DELETE FROM cofre_itens_plano WHERE id = :id"), {"id": item_id})
    db.execute(
        text(
            """
            INSERT INTO sync_tombstones (tabela, id, apagado_em) VALUES ('cofre_itens_plano', :id, :a)
            ON CONFLICT (tabela, id) DO UPDATE SET apagado_em = EXCLUDED.apagado_em
            """
        ),
        {"id": item_id, "a": agora_iso()},
    )
    db.commit()
    return {"ok": True}


@router.get("/meta/tabelas")
def meta_tabelas() -> dict[str, Any]:
    return {"tabelas": list(SYNC_TABLES), "pks": PK}
