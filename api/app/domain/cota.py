"""Cálculos essenciais de cota (espelho simplificado do core TS). dias_restantes mínimo 1."""

from __future__ import annotations


def dias_restantes_seguro(n: int) -> int:
    return max(1, n)


def cota_cents(saldo_distribuivel_cents: int, dias_restantes: int) -> int:
    d = dias_restantes_seguro(dias_restantes)
    return saldo_distribuivel_cents // d


def saldo_do_dia_cents(cota_cents_valor: int, gasto_do_dia_cents: int) -> int:
    return cota_cents_valor - gasto_do_dia_cents
