-- =============================================================================
-- 04-evolucao-auditoria-integracoes-particionamento.sql
-- Audit Log imutável, Integrações Teams/Meet, Transcrição/Tradução,
-- Idempotência e Particionamento Temporal
-- =============================================================================

CREATE TABLE IF NOT EXISTS audit_log (
    id BIGSERIAL PRIMARY KEY,
    tenant_id UUID NOT NULL,
    actor_id VARCHAR(120) NOT NULL,
    entidade VARCHAR(80) NOT NULL,
    entidade_id VARCHAR(80) NOT NULL,
    acao VARCHAR(40) NOT NULL,
    antes_json JSONB,
    depois_json JSONB,
    ip_origem VARCHAR(64),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_log_tenant_data ON audit_log(tenant_id, criado_em DESC);
COMMENT ON TABLE audit_log IS 'Trilha de auditoria imutável (append-only) para overrides de KPI, metas e escalonamentos.';

CREATE TABLE IF NOT EXISTS reuniao_integracao (
    id BIGSERIAL PRIMARY KEY,
    reuniao_id BIGINT NOT NULL REFERENCES reuniao(id) ON DELETE CASCADE,
    provider VARCHAR(30) NOT NULL CHECK (provider IN ('TEAMS', 'GOOGLE_MEET', 'LIVEKIT')),
    external_meeting_id VARCHAR(200) NOT NULL,
    join_url TEXT,
    transcript_status VARCHAR(30) NOT NULL DEFAULT 'PENDENTE',
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_reuniao_provider UNIQUE (reuniao_id, provider)
);
COMMENT ON TABLE reuniao_integracao IS 'Vínculo entre reuniões do CR Digital e plataformas externas de videochamada (Teams, Meet, LiveKit).';

CREATE TABLE IF NOT EXISTS reuniao_transcricao (
    id BIGSERIAL PRIMARY KEY,
    reuniao_id BIGINT NOT NULL REFERENCES reuniao(id) ON DELETE CASCADE,
    idioma_origem VARCHAR(15) NOT NULL DEFAULT 'pt-BR',
    texto_original TEXT NOT NULL,
    traducoes_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    sintese_sugerida TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'CONCLUIDA',
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reuniao_transcricao_reuniao ON reuniao_transcricao(reuniao_id, criado_em DESC);
COMMENT ON TABLE reuniao_transcricao IS 'Transcrições de áudio (presencial ou vídeo) e traduções multilíngues por reunião.';

CREATE TABLE IF NOT EXISTS idempotency_record (
    key VARCHAR(128) PRIMARY KEY,
    tenant_id UUID NOT NULL,
    response_status INT NOT NULL,
    response_body JSONB NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE idempotency_record IS 'Registro de chaves de idempotência para evitar duplicidade em comandos sob oscilação de rede.';

-- Particionamento temporal para séries históricas de KPIs em larga escala
CREATE TABLE IF NOT EXISTS indicador_valor_historico (
    id BIGINT NOT NULL,
    planta_id INTEGER NOT NULL,
    indicador_id INTEGER NOT NULL,
    periodo DATE NOT NULL,
    real FLOAT NOT NULL,
    acumulado FLOAT NOT NULL,
    override_valor VARCHAR(40),
    PRIMARY KEY (id, periodo)
) PARTITION BY RANGE (periodo);

CREATE TABLE IF NOT EXISTS indicador_valor_historico_2025 PARTITION OF indicador_valor_historico
    FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE IF NOT EXISTS indicador_valor_historico_2026 PARTITION OF indicador_valor_historico
    FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
CREATE TABLE IF NOT EXISTS indicador_valor_historico_2027 PARTITION OF indicador_valor_historico
    FOR VALUES FROM ('2027-01-01') TO ('2028-01-01');

COMMENT ON TABLE indicador_valor_historico IS 'Tabela particionada por RANGE(periodo) para arquivamento e consultas históricas multi-ano de KPIs.';
