const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || '/api';
const API_TOKEN =
  (import.meta.env.VITE_API_TOKEN as string | undefined) || 'dev-token-troque-em-producao';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Token': API_TOKEN,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string }>('/health'),
  hoje: (data?: string) =>
    request<Record<string, unknown>>(`/v1/financas/hoje${data ? `?data=${data}` : ''}`),
  lancamentos: () => request<Record<string, unknown>[]>('/v1/financas/lancamentos'),
  criarLancamento: (body: {
    tipo: 'RECEITA' | 'DESPESA';
    valor_cents: number;
    descricao?: string;
    data: string;
    ciclo_id?: string;
  }) =>
    request('/v1/financas/lancamentos', { method: 'POST', body: JSON.stringify(body) }),
  ciclos: () => request<Record<string, unknown>[]>('/v1/financas/ciclos'),
  criarCiclo: (body: {
    inicio: string;
    data_pagamento: string;
    dia_base: string;
  }) => request('/v1/financas/ciclos', { method: 'POST', body: JSON.stringify(body) }),
  upsertSnapshot: (body: Record<string, unknown>) =>
    request('/v1/financas/snapshots', { method: 'POST', body: JSON.stringify(body) }),
  categorias: () => request<Record<string, unknown>[]>('/v1/financas/categorias'),
  quadros: () => request<Record<string, unknown>[]>('/v1/tarefas/quadros'),
  cartoes: (quadroId?: string) =>
    request<Record<string, unknown>[]>(
      `/v1/tarefas/cartoes${quadroId ? `?quadro_id=${quadroId}` : ''}`
    ),
  criarCartao: (body: { quadro_id: string; titulo: string }) =>
    request('/v1/tarefas/cartoes', { method: 'POST', body: JSON.stringify(body) }),
  patchCartao: (id: string, body: Record<string, unknown>) =>
    request(`/v1/tarefas/cartoes/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  apagarCartao: (id: string) => request(`/v1/tarefas/cartoes/${id}`, { method: 'DELETE' }),
  materias: () => request<Record<string, unknown>[]>('/v1/estudos/materias'),
  criarMateria: (body: {
    nome: string;
    curso?: string;
    cor?: string;
    meta_semanal_minutos?: number;
  }) => request('/v1/estudos/materias', { method: 'POST', body: JSON.stringify(body) }),
  sessoes: (data?: string) =>
    request<Record<string, unknown>[]>(
      `/v1/estudos/sessoes${data ? `?data=${data}` : ''}`
    ),
  criarSessao: (body: {
    materia_id: string;
    data: string;
    hora_inicio: string;
    duracao_minutos?: number;
  }) => request('/v1/estudos/sessoes', { method: 'POST', body: JSON.stringify(body) }),
  listas: () => request<Record<string, unknown>[]>('/v1/listas'),
  criarLista: (body: { nome: string; tipo?: string }) =>
    request('/v1/listas', { method: 'POST', body: JSON.stringify(body) }),
  listaItens: (id: string) => request<Record<string, unknown>[]>(`/v1/listas/${id}/itens`),
  criarItemLista: (
    listaId: string,
    body: { nome: string; quantidade?: number; unidade?: string; categoria?: string }
  ) =>
    request(`/v1/listas/${listaId}/itens`, { method: 'POST', body: JSON.stringify(body) }),
  patchItemLista: (id: string, body: Record<string, unknown>) =>
    request(`/v1/listas/itens/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  zapModelos: () => request<Record<string, unknown>[]>('/v1/zap/modelos'),
  criarZapModelo: (body: { rotulo: string; texto: string; favorito?: number }) =>
    request('/v1/zap/modelos', { method: 'POST', body: JSON.stringify(body) }),
  cofre: () => request<Record<string, unknown>[]>('/v1/cofre/itens'),
  criarCofre: (body: { titulo: string; usuario?: string; senha?: string }) =>
    request('/v1/cofre/itens', { method: 'POST', body: JSON.stringify(body) }),
  apagarCofre: (id: string) => request(`/v1/cofre/itens/${id}`, { method: 'DELETE' }),
};

export function formatBRL(cents: number | null | undefined): string {
  if (cents == null || Number.isNaN(cents)) return '—';
  const neg = cents < 0;
  const v = Math.abs(cents);
  const reais = Math.floor(v / 100);
  const cent = v % 100;
  const corpo = `${reais.toLocaleString('pt-BR')},${String(cent).padStart(2, '0')}`;
  return neg ? `−R$ ${corpo}` : `R$ ${corpo}`;
}

export { API_URL };
