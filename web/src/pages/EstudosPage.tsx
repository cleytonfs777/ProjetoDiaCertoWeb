import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';

function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function EstudosPage() {
  const [materias, setMaterias] = useState<Record<string, unknown>[]>([]);
  const [sessoes, setSessoes] = useState<Record<string, unknown>[]>([]);
  const [nome, setNome] = useState('');
  const [curso, setCurso] = useState('OUTRO');
  const [materiaId, setMateriaId] = useState('');
  const [hora, setHora] = useState('19:00');
  const [erro, setErro] = useState<string | null>(null);

  async function carregar() {
    const m = await api.materias();
    setMaterias(m);
    if (!materiaId && m[0]) setMateriaId(String(m[0].id));
    setSessoes(await api.sessoes());
  }

  useEffect(() => {
    void carregar().catch((e) => setErro(String(e)));
  }, []);

  async function criarMateria(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    await api.criarMateria({ nome: nome.trim(), curso });
    setNome('');
    await carregar();
  }

  async function criarSessao(e: FormEvent) {
    e.preventDefault();
    if (!materiaId) return;
    await api.criarSessao({
      materia_id: materiaId,
      data: hojeISO(),
      hora_inicio: hora,
      duracao_minutos: 60,
    });
    await carregar();
  }

  return (
    <div className="stack">
      <h2>Estudos</h2>
      {erro ? <p className="erro">{erro}</p> : null}
      <form className="card stack" onSubmit={(e) => void criarMateria(e)}>
        <h3>Nova matéria</h3>
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome" />
        <select value={curso} onChange={(e) => setCurso(e.target.value)}>
          <option value="POS">Pós</option>
          <option value="FACULDADE">Faculdade</option>
          <option value="OUTRO">Outro</option>
        </select>
        <button className="btn" type="submit">
          Salvar matéria
        </button>
      </form>
      <form className="card stack" onSubmit={(e) => void criarSessao(e)}>
        <h3>Sessão de hoje</h3>
        <select value={materiaId} onChange={(e) => setMateriaId(e.target.value)}>
          {materias.map((m) => (
            <option key={String(m.id)} value={String(m.id)}>
              {String(m.nome)}
            </option>
          ))}
        </select>
        <input value={hora} onChange={(e) => setHora(e.target.value)} placeholder="HH:MM" />
        <button className="btn" type="submit" disabled={!materiaId}>
          Agendar
        </button>
      </form>
      <div className="grid">
        <div className="card modulo estudos">
          <h3>Matérias</h3>
          {materias.length === 0 ? (
            <p className="muted">Nenhuma matéria.</p>
          ) : (
            materias.map((m) => (
              <p key={String(m.id)}>
                <strong>{String(m.nome)}</strong> · {String(m.curso)} · meta{' '}
                {String(m.meta_semanal_minutos)} min
              </p>
            ))
          )}
        </div>
        <div className="card modulo estudos">
          <h3>Sessões</h3>
          {sessoes.length === 0 ? (
            <p className="muted">Nenhuma sessão.</p>
          ) : (
            sessoes.slice(0, 30).map((s) => (
              <p key={String(s.id)}>
                {String(s.data)} {String(s.hora_inicio)} · {String(s.status)}
              </p>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
