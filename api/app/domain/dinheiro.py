"""Valores monetários sempre em centavos (inteiro)."""


def formatar_brl(cents: int) -> str:
    negativo = cents < 0
    v = abs(cents)
    reais = v // 100
    cent = v % 100
    corpo = f"{reais:,}".replace(",", ".") + f",{cent:02d}"
    return f"-R$ {corpo}" if negativo else f"R$ {corpo}"
