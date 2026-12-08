import { useEffect, useState, type FormEvent } from 'react';
import { api, formatBRL } from '../api/client';

function hojeISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function FinancasPage() {
  const [lancamentos, setLancamentos] = useState<Record<string, unknown>[]>([]);
  const [ciclos, setCiclos] = useState<Record<string, unknown>[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [tipo, setTipo] = useState<'DESPESA' | 'RECEITA'>('DESPESA');
  const [valor, setValor] = useState('10,00');
  const [desc, setDesc] = useState('');

  async function carregar() {
    const [l, c] = await Promise.all([api.lancamentos(), api.ciclos()]);
    setLancamentos(l);
    setCiclos(c);
  }

  useEffect(() => {
    void carregar().catch((e) => setErro(String(e)));
  }, []);

  function parseReais(txt: string): number {
    const n = Number(txt.replace(/\./g, '').replace(',', '.'));
    if (Number.isNaN(n) || n <= 0) throw new Error('Valor inválido');
    return Math.round(n * 100);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await api.criarLancamento({
        tipo,
        valor_cents: parseReais(valor),
        descricao: desc || undefined,
        data: hojeISO(),
        ciclo_id: ciclos[0] ? String(ciclos[0].id) : undefined,
      });
      setDesc('');
      await carregar();
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : String(err));
    }
  }

  async function bootstrapCiclo() {
    try {
      const inicio = hojeISO();
      const ciclo = (await api.criarCiclo({
        inicio,
        data_pagamento: inicio,
        dia_base: inicio,
      })) as { id: string };
      await api.upsertSnapshot({
        data: inicio,
        ciclo_id: ciclo.id,
        saldo_base_cents: 300_000,
        reserva_cents: 0,
        saldo_distribuivel_cents: 300_000,
        dias_restantes: 10,
        sobra_cents: 0,
      });
      await carregar();
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="stack">
      <h2>Finanças</h2>
      {erro ? <p className="erro">{erro}</p> : null}

      {ciclos.length === 0 ? (
        <div className="card">
          <p className="muted">
            Ainda não há ciclo no Postgres. Crie um ciclo de exemplo e snapshot (R$ 3.000 / 10
            dias) para testar a cota.
          </p>
          <button type="button" className="btn" onClick={() => void bootstrapCiclo()}>
            Criar ciclo + snapshot de teste
          </button>
        </div>
      ) : (
        <div className="card">
          <h3>Ciclos</h3>
          <ul>
            {ciclos.map((c) => (
              <li key={String(c.id)}>
                {String(c.inicio)} → {String(c.data_pagamento)}{' '}
                {Number(c.fechado) === 1 ? '(fechado)' : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      <form className="card stack" onSubmit={(e) => void onSubmit(e)}>
        <h3>Novo lançamento</h3>
        <div className="row">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as 'DESPESA' | 'RECEITA')}>
            <option value="DESPESA">Despesa</option>
            <option value="RECEITA">Receita</option>
          </select>
          <input value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
        </div>
        <input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Descrição"
        />
        <button className="btn" type="submit">
          Salvar
        </button>
      </form>

      <div className="card">
        <h3>Lançamentos</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Tipo</th>
              <th>Valor</th>
              <th>Descrição</th>
            </tr>
          </thead>
          <tbody>
            {lancamentos.map((l) => (
              <tr key={String(l.id)}>
                <td>{String(l.data)}</td>
                <td>
                  <span className="pill">{String(l.tipo)}</span>
                </td>
                <td>{formatBRL(Number(l.valor_cents))}</td>
                <td>{String(l.descricao ?? '')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
