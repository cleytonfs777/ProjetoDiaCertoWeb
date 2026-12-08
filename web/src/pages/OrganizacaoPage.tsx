import { Link } from 'react-router-dom';

const modulos = [
  { to: '/tarefas', titulo: 'Tarefas', desc: 'Kanban e cartões', cls: 'tarefas' },
  { to: '/estudos', titulo: 'Estudos', desc: 'Matérias e sessões', cls: 'estudos' },
  { to: '/listas', titulo: 'Listas', desc: 'Compras e checklists', cls: 'listas' },
  { to: '/cofre', titulo: 'Cofre', desc: 'Senhas em texto plano', cls: 'cofre' },
  { to: '/zap', titulo: 'Zap Rápido', desc: 'Modelos WhatsApp', cls: 'zap' },
] as const;

export function OrganizacaoPage() {
  return (
    <div className="stack">
      <h2>Organização</h2>
      <p className="muted">Mesmos módulos do app 2.0 — dados no Postgres via API.</p>
      <div className="grid">
        {modulos.map((m) => (
          <Link key={m.to} to={m.to} className={`card modulo ${m.cls}`}>
            <h3>{m.titulo}</h3>
            <p className="muted">{m.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
