import { useTema, type Tema } from '../theme';

const OPCOES: { valor: Tema; rotulo: string }[] = [
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
];

export function SeletorTema() {
  const { tema, setTema } = useTema();

  return (
    <div className="tema-switch" role="group" aria-label="Tema">
      {OPCOES.map((op) => (
        <button
          key={op.valor}
          type="button"
          className={tema === op.valor ? 'ativo' : undefined}
          aria-pressed={tema === op.valor}
          onClick={() => setTema(op.valor)}>
          {op.rotulo}
        </button>
      ))}
    </div>
  );
}
