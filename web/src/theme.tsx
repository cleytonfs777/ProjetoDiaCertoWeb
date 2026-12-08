import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type Tema = 'claro' | 'escuro';

const STORAGE_KEY = 'diacerto.tema';

type TemaContextValue = {
  tema: Tema;
  setTema: (tema: Tema) => void;
  alternar: () => void;
};

const TemaContext = createContext<TemaContextValue | null>(null);

function lerTemaInicial(): Tema {
  try {
    const salvo = localStorage.getItem(STORAGE_KEY);
    if (salvo === 'claro' || salvo === 'escuro') return salvo;
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'escuro';
  }
  return 'claro';
}

function aplicarNoDocumento(tema: Tema) {
  document.documentElement.dataset.tema = tema;
  document.documentElement.style.colorScheme = tema === 'escuro' ? 'dark' : 'light';
}

export function TemaProvider({ children }: { children: ReactNode }) {
  const [tema, setTemaState] = useState<Tema>(lerTemaInicial);

  useEffect(() => {
    aplicarNoDocumento(tema);
    try {
      localStorage.setItem(STORAGE_KEY, tema);
    } catch {
      /* ignore */
    }
  }, [tema]);

  const setTema = useCallback((proximo: Tema) => {
    setTemaState(proximo);
  }, []);

  const alternar = useCallback(() => {
    setTemaState((atual) => (atual === 'claro' ? 'escuro' : 'claro'));
  }, []);

  const value = useMemo(
    () => ({ tema, setTema, alternar }),
    [tema, setTema, alternar]
  );

  return <TemaContext.Provider value={value}>{children}</TemaContext.Provider>;
}

export function useTema(): TemaContextValue {
  const ctx = useContext(TemaContext);
  if (!ctx) throw new Error('useTema fora de TemaProvider');
  return ctx;
}
