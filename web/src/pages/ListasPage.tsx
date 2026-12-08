import { useEffect, useState, type FormEvent } from 'react';
import { api, formatBRL } from '../api/client';

export function ListasPage() {
  const [listas, setListas] = useState<Record<string, unknown>[]>([]);
  const [itens, setItens] = useState<Record<string, unknown>[]>([]);
  const [listaId, setListaId] = useState('');
  const [nomeLista, setNomeLista] = useState('');
  const [nomeItem, setNomeItem] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function carregarListas() {
    const l = await api.listas();
    setListas(l);
    if (!listaId && l[0]) setListaId(String(l[0].id));
  }

  async function carregarItens(id: string) {
    if (!id) {
      setItens([]);
      return;
    }
    setItens(await api.listaItens(id));
  }

  useEffect(() => {
    void carregarListas().catch((e) => setErro(String(e)));
  }, []);

  useEffect(() => {
    void carregarItens(listaId).catch((e) => setErro(String(e)));
  }, [listaId]);

  async function criarLista(e: FormEvent) {
    e.preventDefault();
    if (!nomeLista.trim()) return;
    const r = (await api.criarLista({ nome: nomeLista.trim() })) as { id: string };
    setNomeLista('');
    await carregarListas();
    setListaId(r.id);
  }

  async function criarItem(e: FormEvent) {
    e.preventDefault();
    if (!listaId || !nomeItem.trim()) return;
    await api.criarItemLista(listaId, { nome: nomeItem.trim() });
    setNomeItem('');
    await carregarItens(listaId);
  }

  async function toggleFeito(id: string, feito: number) {
    await api.patchItemLista(id, { feito: feito === 1 ? 0 : 1 });
    await carregarItens(listaId);
  }

  return (
    <div className="stack">
      <h2>Listas</h2>
      {erro ? <p className="erro">{erro}</p> : null}
      <form className="row" onSubmit={(e) => void criarLista(e)}>
        <input
          style={{ flex: 1, minWidth: 160 }}
          value={nomeLista}
          onChange={(e) => setNomeLista(e.target.value)}
          placeholder="Nova lista"
        />
        <button className="btn" type="submit">
          Criar lista
        </button>
      </form>
      <select value={listaId} onChange={(e) => setListaId(e.target.value)}>
        {listas.map((l) => (
          <option key={String(l.id)} value={String(l.id)}>
            {String(l.nome)} ({String(l.tipo)})
          </option>
        ))}
      </select>
      {listaId ? (
        <form className="row" onSubmit={(e) => void criarItem(e)}>
          <input
            style={{ flex: 1, minWidth: 160 }}
            value={nomeItem}
            onChange={(e) => setNomeItem(e.target.value)}
            placeholder="Novo item"
          />
          <button className="btn" type="submit">
            Adicionar
          </button>
        </form>
      ) : null}
      {listas.length === 0 ? (
        <p className="muted">Nenhuma lista no servidor ainda.</p>
      ) : (
        <div className="card modulo listas">
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qtd</th>
                <th>Preço</th>
                <th>Feito</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((i) => (
                <tr key={String(i.id)}>
                  <td>{String(i.nome)}</td>
                  <td>
                    {i.quantidade != null ? String(i.quantidade) : ''} {String(i.unidade ?? '')}
                  </td>
                  <td>{i.preco_cents != null ? formatBRL(Number(i.preco_cents)) : '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => void toggleFeito(String(i.id), Number(i.feito))}>
                      {Number(i.feito) === 1 ? '✓' : '○'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
