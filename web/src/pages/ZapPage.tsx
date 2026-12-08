import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';

export function ZapPage() {
  const [modelos, setModelos] = useState<Record<string, unknown>[]>([]);
  const [rotulo, setRotulo] = useState('');
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function carregar() {
    setModelos(await api.zapModelos());
  }

  useEffect(() => {
    void carregar().catch((e) => setErro(String(e)));
  }, []);

  async function criar(e: FormEvent) {
    e.preventDefault();
    if (!rotulo.trim() || !texto.trim()) return;
    await api.criarZapModelo({ rotulo: rotulo.trim(), texto });
    setRotulo('');
    setTexto('');
    await carregar();
  }

  return (
    <div className="stack">
      <h2>Zap Rápido</h2>
      {erro ? <p className="erro">{erro}</p> : null}
      <p className="muted">
        Modelos no Postgres. O envio final ao WhatsApp continua no app (deep link).
      </p>
      <form className="card stack" onSubmit={(e) => void criar(e)}>
        <input value={rotulo} onChange={(e) => setRotulo(e.target.value)} placeholder="Rótulo" />
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="{saudacao}, senhor…"
          rows={3}
        />
        <button className="btn" type="submit">
          Salvar modelo
        </button>
      </form>
      <div className="grid">
        {modelos.map((m) => (
          <div key={String(m.id)} className="card modulo zap">
            <h3>{String(m.rotulo)}</h3>
            <p>{String(m.texto)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
