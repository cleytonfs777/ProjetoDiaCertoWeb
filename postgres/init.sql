-- DiaCerto central (PostgreSQL) — espelho do schema SQLite do app + colunas de sync.
-- Fuso lógico: America/Sao_Paulo (timestamps como TEXT ISO com offset, igual ao app).
-- Valores monetários em centavos (INTEGER).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS categorias (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('RECEITA','DESPESA')),
  cor TEXT NOT NULL,
  icone TEXT,
  ativa INTEGER NOT NULL DEFAULT 1,
  atualizado_em TEXT NOT NULL DEFAULT '',
  UNIQUE(nome, tipo)
);

CREATE TABLE IF NOT EXISTS ciclos (
  id TEXT PRIMARY KEY,
  inicio TEXT NOT NULL,
  data_pagamento TEXT NOT NULL,
  dia_base TEXT NOT NULL,
  origem_data TEXT NOT NULL CHECK (origem_data IN ('AUTO_5DU','MANUAL')),
  reserva_modo TEXT NOT NULL DEFAULT 'NENHUMA'
    CHECK (reserva_modo IN ('NENHUMA','PERCENTUAL_CICLO','PERCENTUAL_DIARIO','VALOR_FIXO')),
  reserva_percentual_bp INTEGER NOT NULL DEFAULT 0,
  reserva_alvo_cents INTEGER NOT NULL DEFAULT 0,
  reserva_realizada_cents INTEGER,
  fechado INTEGER NOT NULL DEFAULT 0,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS lancamentos (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('RECEITA','DESPESA')),
  valor_cents INTEGER NOT NULL CHECK (valor_cents > 0),
  descricao TEXT,
  categoria_id TEXT REFERENCES categorias(id),
  data TEXT NOT NULL,
  criado_em TEXT NOT NULL,
  ciclo_id TEXT REFERENCES ciclos(id),
  atualizado_em TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_lanc_data ON lancamentos(data);

CREATE TABLE IF NOT EXISTS snapshots_diarios (
  data TEXT PRIMARY KEY,
  ciclo_id TEXT NOT NULL REFERENCES ciclos(id),
  saldo_base_cents INTEGER NOT NULL,
  reserva_cents INTEGER NOT NULL DEFAULT 0,
  saldo_distribuivel_cents INTEGER NOT NULL,
  dias_restantes INTEGER NOT NULL,
  cota_cents INTEGER NOT NULL,
  sobra_cents INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL,
  recalculado_em TEXT,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS feriados (
  data TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('NACIONAL','LOCAL')),
  ativo INTEGER NOT NULL DEFAULT 1,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS config (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS auditoria (
  id TEXT PRIMARY KEY,
  ocorrido_em TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('DATA_PAGAMENTO','RESERVA')),
  snapshot_data TEXT REFERENCES snapshots_diarios(data),
  ciclo_id TEXT REFERENCES ciclos(id),
  valor_anterior TEXT,
  valor_novo TEXT,
  detalhe TEXT,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS estudos_materias (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  curso TEXT NOT NULL CHECK (curso IN ('POS','FACULDADE','OUTRO')),
  cor TEXT NOT NULL,
  meta_semanal_minutos INTEGER NOT NULL CHECK (meta_semanal_minutos > 0),
  ativa INTEGER NOT NULL DEFAULT 1,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS estudos_blocos (
  id TEXT PRIMARY KEY,
  materia_id TEXT NOT NULL REFERENCES estudos_materias(id),
  dias TEXT NOT NULL,
  hora_inicio TEXT NOT NULL,
  duracao_minutos INTEGER NOT NULL CHECK (duracao_minutos > 0),
  antecedencia_aviso_minutos INTEGER NOT NULL DEFAULT 10,
  ativo INTEGER NOT NULL DEFAULT 1,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS estudos_sessoes (
  id TEXT PRIMARY KEY,
  materia_id TEXT NOT NULL REFERENCES estudos_materias(id),
  bloco_id TEXT REFERENCES estudos_blocos(id),
  data TEXT NOT NULL,
  hora_inicio TEXT NOT NULL,
  duracao_minutos INTEGER NOT NULL CHECK (duracao_minutos > 0),
  status TEXT NOT NULL,
  origem TEXT NOT NULL,
  iniciada_em TEXT,
  concluida_em TEXT,
  antecedencia_aviso_minutos INTEGER NOT NULL DEFAULT 10,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS estudos_prazos (
  id TEXT PRIMARY KEY,
  materia_id TEXT NOT NULL REFERENCES estudos_materias(id),
  titulo TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('PROVA','ENTREGA')),
  data TEXT NOT NULL,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tarefas_quadros (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  cor TEXT NOT NULL,
  de_fabrica INTEGER NOT NULL DEFAULT 0,
  arquivado INTEGER NOT NULL DEFAULT 0,
  ordem INTEGER NOT NULL DEFAULT 0,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tarefas_cartoes (
  id TEXT PRIMARY KEY,
  quadro_id TEXT NOT NULL REFERENCES tarefas_quadros(id),
  coluna TEXT NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  prioridade TEXT NOT NULL DEFAULT 'MEDIA',
  prazo TEXT,
  lembrete_em TEXT,
  recorrencia TEXT,
  posicao DOUBLE PRECISION NOT NULL,
  checklist_json TEXT NOT NULL DEFAULT '[]',
  concluida_em TEXT,
  arquivada_em TEXT,
  proxima_instancia_id TEXT,
  origem_recorrencia_id TEXT,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS zap_modelos (
  id TEXT PRIMARY KEY,
  rotulo TEXT NOT NULL,
  texto TEXT NOT NULL,
  ordem INTEGER NOT NULL DEFAULT 0,
  favorito INTEGER NOT NULL DEFAULT 0,
  de_fabrica INTEGER NOT NULL DEFAULT 0,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS zap_recentes (
  id TEXT PRIMARY KEY,
  telefone_e164 TEXT NOT NULL UNIQUE,
  apelido TEXT,
  usado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS listas (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL,
  eh_modelo INTEGER NOT NULL DEFAULT 0,
  criada_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS listas_itens (
  id TEXT PRIMARY KEY,
  lista_id TEXT NOT NULL REFERENCES listas(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  quantidade DOUBLE PRECISION,
  unidade TEXT,
  categoria TEXT NOT NULL,
  feito INTEGER NOT NULL DEFAULT 0,
  preco_cents INTEGER,
  posicao DOUBLE PRECISION NOT NULL DEFAULT 0,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS listas_dicionario (
  nome_normalizado TEXT PRIMARY KEY,
  categoria TEXT NOT NULL,
  origem TEXT NOT NULL,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS listas_historico (
  nome_normalizado TEXT PRIMARY KEY,
  nome_exibicao TEXT NOT NULL,
  categoria TEXT NOT NULL,
  frequencia INTEGER NOT NULL DEFAULT 1,
  ultima_vez TEXT,
  atualizado_em TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS cofre_itens_plano (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  usuario TEXT NOT NULL DEFAULT '',
  senha TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  observacoes TEXT NOT NULL DEFAULT '',
  categoria TEXT NOT NULL DEFAULT '',
  favorito INTEGER NOT NULL DEFAULT 0,
  atualizado_em TEXT NOT NULL
);

-- Tombstones para sync (apagados no servidor / aparelho)
CREATE TABLE IF NOT EXISTS sync_tombstones (
  tabela TEXT NOT NULL,
  id TEXT NOT NULL,
  apagado_em TEXT NOT NULL,
  PRIMARY KEY (tabela, id)
);

CREATE TABLE IF NOT EXISTS sync_dispositivos (
  dispositivo_id TEXT PRIMARY KEY,
  nome TEXT,
  ultimo_pull_em TEXT,
  ultimo_push_em TEXT
);

INSERT INTO config (chave, valor, atualizado_em) VALUES
  ('edicao_app', '2.0', '2026-01-01T00:00:00-03:00'),
  ('onboarding_organizacao_visto', '0', '2026-01-01T00:00:00-03:00'),
  ('estudos_hora_resumo', '21:00', '2026-01-01T00:00:00-03:00'),
  ('considerar_feriados', '1', '2026-01-01T00:00:00-03:00'),
  ('tema', 'sistema', '2026-01-01T00:00:00-03:00')
ON CONFLICT (chave) DO NOTHING;

INSERT INTO categorias (id, nome, tipo, cor, icone, ativa, atualizado_em) VALUES
  ('cat_despesa_alimentacao', 'Alimentação', 'DESPESA', '#E64A19', 'silverware-fork-knife', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_despesa_moradia', 'Moradia', 'DESPESA', '#5D4037', 'home-variant', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_despesa_transporte', 'Transporte', 'DESPESA', '#1976D2', 'bus', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_despesa_saude', 'Saúde', 'DESPESA', '#00897B', 'heart-pulse', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_despesa_educacao', 'Educação', 'DESPESA', '#3949AB', 'school', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_despesa_lazer', 'Lazer', 'DESPESA', '#8E24AA', 'gamepad-variant', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_despesa_assinaturas', 'Assinaturas', 'DESPESA', '#546E7A', 'refresh-auto', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_despesa_reserva', 'Reserva', 'DESPESA', '#00695C', 'piggy-bank', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_despesa_outros', 'Outros', 'DESPESA', '#757575', 'dots-horizontal', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_receita_salario', 'Salário', 'RECEITA', '#2E7D32', 'cash-multiple', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_receita_rendimentos', 'Rendimentos', 'RECEITA', '#00796B', 'chart-line', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_receita_reembolso', 'Reembolso', 'RECEITA', '#0288D1', 'cash-refund', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_receita_extra', 'Extra', 'RECEITA', '#F9A825', 'gift-outline', 1, '2026-01-01T00:00:00-03:00'),
  ('cat_receita_outros', 'Outros', 'RECEITA', '#757575', 'dots-horizontal', 1, '2026-01-01T00:00:00-03:00')
ON CONFLICT (id) DO NOTHING;

INSERT INTO tarefas_quadros (id, nome, cor, de_fabrica, arquivado, ordem, atualizado_em) VALUES
  ('tqdr_trabalho', 'Trabalho', '#6A1B9A', 1, 0, 0, '2026-01-01T00:00:00-03:00'),
  ('tqdr_pessoal', 'Pessoal', '#1565C0', 1, 0, 1, '2026-01-01T00:00:00-03:00')
ON CONFLICT (id) DO NOTHING;

INSERT INTO zap_modelos (id, rotulo, texto, ordem, favorito, de_fabrica, atualizado_em) VALUES
  ('zmod_militar_sup', 'militar_sup', '{saudacao}, senhor, Cap Cleyton.', 0, 1, 1, '2026-01-01T00:00:00-03:00')
ON CONFLICT (id) DO NOTHING;
