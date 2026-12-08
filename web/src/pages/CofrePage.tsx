import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';

export function CofrePage() {
  const [itens, setItens] = useState<Record<string, unknown>[]>([]);
  const [titulo, setTitulo] = useState('');
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function carregar() {
    setItens(await api.cofre());
  }

  useEffect(() => {
    void carregar().catch((e) => setErro(String(e)));
  }, []);

  async function criar(e: FormEvent) {
    e.preventDefault();
    await api.criarCofre({ titulo, usuario, senha });
    setTitulo('');
    setUsuario('');
    setSenha('');
    await carregar();
  }

  return (
    <div className="stack">
      <h2>Cofre</h2>
      <p className="muted">
        Texto plano no servidor (igual ao app após DECISOES §103). Proteja o Postgres e o token
        da API.
      </p>
      {erro ? <p className="erro">{erro}</p> : null}
      <form className="card stack" onSubmit={(e) => void criar(e)}>
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título" required />
        <input value={usuario} onChange={(e) => setUsuario(e.target.value)} placeholder="Usuário" />
        <input
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          placeholder="Senha"
          type="password"
        />
        <button className="btn" type="submit">
          Salvar item
        </button>
      </form>
      <div className="grid">
        {itens.map((i) => (
          <div key={String(i.id)} className="card modulo cofre">
            <h3>{String(i.titulo)}</h3>
            <p className="muted">{String(i.usuario || i.url || '')}</p>
            <button
              type="button"
              className="btn danger"
              onClick={() =>
                void api.apagarCofre(String(i.id)).then(() => carregar())
              }>
              Apagar
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
