import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';

export function TarefasPage() {
  const [quadros, setQuadros] = useState<Record<string, unknown>[]>([]);
  const [quadroId, setQuadroId] = useState('');
  const [cartoes, setCartoes] = useState<Record<string, unknown>[]>([]);
  const [titulo, setTitulo] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function carregarQuadros() {
    const q = await api.quadros();
    setQuadros(q);
    if (!quadroId && q[0]) setQuadroId(String(q[0].id));
  }

  async function carregarCartoes(id: string) {
    if (!id) return;
    setCartoes(await api.cartoes(id));
  }

  useEffect(() => {
    void carregarQuadros().catch((e) => setErro(String(e)));
  }, []);

  useEffect(() => {
    if (quadroId) void carregarCartoes(quadroId).catch((e) => setErro(String(e)));
  }, [quadroId]);

  async function criar(e: FormEvent) {
    e.preventDefault();
    if (!quadroId || !titulo.trim()) return;
    await api.criarCartao({ quadro_id: quadroId, titulo: titulo.trim() });
    setTitulo('');
    await carregarCartoes(quadroId);
  }

  async function mover(id: string, coluna: string) {
    await api.patchCartao(id, { coluna });
    await carregarCartoes(quadroId);
  }

  return (
    <div className="stack">
      <h2>Tarefas</h2>
      {erro ? <p className="erro">{erro}</p> : null}
      <div className="row">
        <select value={quadroId} onChange={(e) => setQuadroId(e.target.value)}>
          {quadros.map((q) => (
            <option key={String(q.id)} value={String(q.id)}>
              {String(q.nome)}
            </option>
          ))}
        </select>
      </div>
      <form className="row" onSubmit={(e) => void criar(e)}>
        <input
          style={{ flex: 1, minWidth: 180 }}
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Novo cartão"
        />
        <button className="btn" type="submit">
          Adicionar
        </button>
      </form>
      <div className="grid">
        {(['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDO'] as const).map((col) => (
          <div key={col} className="card modulo tarefas">
            <h3>{col}</h3>
            {cartoes
              .filter((c) => c.coluna === col)
              .map((c) => (
                <div key={String(c.id)} className="stack" style={{ marginBottom: '0.75rem' }}>
                  <strong>{String(c.titulo)}</strong>
                  <div className="row">
                    {col !== 'PENDENTE' ? (
                      <button
                        type="button"
                        className="btn secondary"
                        onClick={() => void mover(String(c.id), 'PENDENTE')}>
                        Pendente
                      </button>
                    ) : null}
                    {col !== 'EM_ANDAMENTO' ? (
                      <button
                        type="button"
                        className="btn secondary"
                        onClick={() => void mover(String(c.id), 'EM_ANDAMENTO')}>
                        Andamento
                      </button>
                    ) : null}
                    {col !== 'CONCLUIDO' ? (
                      <button
                        type="button"
                        className="btn secondary"
                        onClick={() => void mover(String(c.id), 'CONCLUIDO')}>
                        Concluir
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn danger"
                      onClick={() =>
                        void api.apagarCartao(String(c.id)).then(() => carregarCartoes(quadroId))
                      }>
                      Apagar
                    </button>
                  </div>
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
