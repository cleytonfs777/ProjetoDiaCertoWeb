import { NavLink, Route, Routes } from 'react-router-dom';
import { SeletorTema } from './components/SeletorTema';
import { HojePage } from './pages/HojePage';
import { FinancasPage } from './pages/FinancasPage';
import { OrganizacaoPage } from './pages/OrganizacaoPage';
import { TarefasPage } from './pages/TarefasPage';
import { EstudosPage } from './pages/EstudosPage';
import { ListasPage } from './pages/ListasPage';
import { ZapPage } from './pages/ZapPage';
import { CofrePage } from './pages/CofrePage';

export function App() {
  return (
    <div className="app-shell">
      <header className="topo">
        <div>
          <p className="brand">DiaCerto</p>
          <p className="muted">Site + API + Postgres — mesmo domínio do app (sync).</p>
        </div>
        <SeletorTema />
      </header>
      <nav className="nav">
        <NavLink to="/" end>
          Hoje
        </NavLink>
        <NavLink to="/financas">Finanças</NavLink>
        <NavLink to="/organizacao">Organização</NavLink>
        <NavLink to="/tarefas">Tarefas</NavLink>
        <NavLink to="/estudos">Estudos</NavLink>
        <NavLink to="/listas">Listas</NavLink>
        <NavLink to="/zap">Zap</NavLink>
        <NavLink to="/cofre">Cofre</NavLink>
      </nav>
      <Routes>
        <Route path="/" element={<HojePage />} />
        <Route path="/financas" element={<FinancasPage />} />
        <Route path="/organizacao" element={<OrganizacaoPage />} />
        <Route path="/tarefas" element={<TarefasPage />} />
        <Route path="/estudos" element={<EstudosPage />} />
        <Route path="/listas" element={<ListasPage />} />
        <Route path="/zap" element={<ZapPage />} />
        <Route path="/cofre" element={<CofrePage />} />
      </Routes>
    </div>
  );
}
