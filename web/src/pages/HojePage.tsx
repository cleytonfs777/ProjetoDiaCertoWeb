import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatBRL } from '../api/client';

export function HojePage() {
  const [dados, setDados] = useState<Record<string, unknown> | null>(null);
  const [tarefas, setTarefas] = useState<Record<string, unknown>[]>([]);
  const [sessoes, setSessoes] = useState<Record<string, unknown>[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const hoje = await api.hoje();
        setDados(hoje);
        const data = String(hoje.data ?? '');
        const [cartoes, sess] = await Promise.all([
          api.cartoes(),
          api.sessoes(data || undefined),
        ]);
        setTarefas(
          cartoes.filter(
            (c) => c.coluna === 'EM_ANDAMENTO' || (c.prazo && String(c.prazo) <= data)
          )
        );
        setSessoes(sess);
        setErro(null);
      } catch (e) {
        setErro(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  const snap = dados?.snapshot as Record<string, unknown> | null | undefined;

  return (
    <div className="stack">
      {erro ? <p className="erro">{erro}</p> : null}
      <section className="hero-card">
        <div className="label">Cota do dia {dados ? String(dados.data) : '…'}</div>
        <p className="valor">
          {snap ? formatBRL(Number(snap.cota_cents)) : 'Sem snapshot'}
        </p>
        <p className="label" style={{ marginTop: '0.75rem' }}>
          Saldo do dia:{' '}
          {dados?.saldo_do_dia_cents != null
            ? formatBRL(Number(dados.saldo_do_dia_cents))
            : '—'}
          {' · '}
          Total: {formatBRL(Number(dados?.saldo_total_cents ?? 0))}
        </p>
      </section>

      {!snap ? (
        <div className="card">
          <p className="muted">
            {String(dados?.mensagem ?? 'Crie um ciclo e um snapshot em Finanças para ver a cota.')}
          </p>
          <Link className="btn secondary" to="/financas">
            Ir para Finanças
          </Link>
        </div>
      ) : null}

      <div className="grid">
        <div className="card modulo estudos">
          <h3>Estudos de hoje</h3>
          {sessoes.length === 0 ? (
            <p className="muted">Nenhuma sessão.</p>
          ) : (
            sessoes.map((s) => (
              <p key={String(s.id)}>
                {String(s.hora_inicio)} · {String(s.duracao_minutos)} min · {String(s.status)}
              </p>
            ))
          )}
          <Link to="/estudos">Abrir estudos</Link>
        </div>
        <div className="card modulo tarefas">
          <h3>Tarefas</h3>
          {tarefas.length === 0 ? (
            <p className="muted">Nada em andamento / vencendo.</p>
          ) : (
            tarefas.slice(0, 8).map((t) => (
              <p key={String(t.id)}>
                {String(t.coluna) === 'EM_ANDAMENTO' ? '▶ ' : '⏰ '}
                {String(t.titulo)}
              </p>
            ))
          )}
          <Link to="/tarefas">Abrir tarefas</Link>
        </div>
      </div>
    </div>
  );
}
