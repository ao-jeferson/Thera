-- =============================================================================
-- 02-normalizacao-indices-fks.sql
-- Normalização, FKs, Constraints, Índices de Performance, Multi-Tenant, SSO/2FA e Outbox
-- Retrocompatível com o schema legado e a massa CSV (seed=20261130)
-- =============================================================================

-- 1. Multi-Tenancy: Tabela de Tenants + vínculo com Planta
CREATE TABLE IF NOT EXISTS tenant (
    id UUID PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    slug VARCHAR(60) UNIQUE NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO tenant (id, nome, slug, ativo)
VALUES ('00000000-0000-0000-0000-000000000001', 'Corporação Industrial Padrão', 'default', TRUE)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE planta
    ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_planta_tenant'
    ) THEN
        ALTER TABLE planta
            ADD CONSTRAINT fk_planta_tenant FOREIGN KEY (tenant_id) REFERENCES tenant(id);
    END IF;
END $$;

-- 2. Normalização do Indicador (direção explícita: maior_melhor para OEE)
ALTER TABLE indicador
    ADD COLUMN IF NOT EXISTS maior_melhor BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE indicador
SET maior_melhor = TRUE
WHERE UPPER(nome) = 'OEE';

-- 3. Integridade Referencial e Constraints no Schema Legado
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_escalonamento_anterior') THEN
        ALTER TABLE escalonamento
            ADD CONSTRAINT fk_escalonamento_anterior
            FOREIGN KEY (campo_escalonado_id) REFERENCES escalonamento(id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_reuniao_nivel') THEN
        ALTER TABLE reuniao
            ADD CONSTRAINT chk_reuniao_nivel CHECK (nivel IN ('N1','N2','N3','N4','N5'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_escalonamento_niveis') THEN
        ALTER TABLE escalonamento
            ADD CONSTRAINT chk_escalonamento_niveis
            CHECK (nivel_origem IN ('N1','N2','N3','N4','N5') AND nivel_destino IN ('N1','N2','N3','N4','N5'));
    END IF;
END $$;

-- 4. Índices de Alta Performance (Eliminando Seq Scans e N+1)
CREATE INDEX IF NOT EXISTS idx_planta_tenant ON planta(tenant_id, ativa);
CREATE INDEX IF NOT EXISTS idx_pessoa_planta ON pessoa(planta_id);

CREATE INDEX IF NOT EXISTS idx_reuniao_planta_nivel_data ON reuniao(planta_id, nivel, data_reuniao DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_reuniao_data_id ON reuniao(data_reuniao DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_reuniao_usuario_reuniao ON reuniao_usuario(reuniao_id);
CREATE INDEX IF NOT EXISTS idx_reuniao_usuario_pessoa ON reuniao_usuario(pessoa_id);
CREATE INDEX IF NOT EXISTS idx_reuniao_pilar_reuniao ON reuniao_pilar(reuniao_id);

CREATE INDEX IF NOT EXISTS idx_indicador_valor_planta_periodo ON indicador_valor(planta_id, periodo DESC, indicador_id);
CREATE INDEX IF NOT EXISTS idx_indicador_valor_reuniao ON indicador_valor(reuniao_id);
CREATE INDEX IF NOT EXISTS idx_meta_indicador_lookup ON meta_indicador(planta_id, indicador_id, periodo DESC);
CREATE INDEX IF NOT EXISTS idx_dashboard_snapshot_planta_periodo ON dashboard_snapshot(planta_id, periodo DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_plano_acao_reuniao ON plano_acao(reuniao_id);
CREATE INDEX IF NOT EXISTS idx_plano_acao_planta_status ON plano_acao(planta_id, status, semaforo);

CREATE INDEX IF NOT EXISTS idx_piap_planta_status_top3 ON piap(planta_id, status, top3, criado_em DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_piap_reuniao ON piap(reuniao_id);

CREATE INDEX IF NOT EXISTS idx_escalonamento_piap ON escalonamento(piap_id, criado_em DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_escalonamento_cadeia ON escalonamento(campo_escalonado_id);

CREATE INDEX IF NOT EXISTS idx_comentario_entidade ON comentario(entidade_tipo, entidade_id, criado_em DESC);

-- 5. Identidade, SSO (SAML / Google / GitHub), 2FA (TOTP) e Níveis de Acesso (RBAC)
CREATE TABLE IF NOT EXISTS usuario (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenant(id),
    pessoa_id INTEGER REFERENCES pessoa(id),
    email VARCHAR(180) NOT NULL,
    nome VARCHAR(160) NOT NULL,
    password_hash TEXT,
    provider VARCHAR(30) NOT NULL DEFAULT 'LOCAL', -- LOCAL | SAML | GOOGLE | GITHUB
    external_subject VARCHAR(255),
    totp_secret_encrypted TEXT,
    totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_usuario_tenant_email UNIQUE (tenant_id, email)
);

CREATE TABLE IF NOT EXISTS usuario_acesso (
    id UUID PRIMARY KEY,
    usuario_id UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    planta_id INTEGER REFERENCES planta(id) ON DELETE CASCADE,
    nivel_maximo VARCHAR(2) NOT NULL CHECK (nivel_maximo IN ('N1','N2','N3','N4','N5')),
    papel VARCHAR(40) NOT NULL, -- OPERADOR | SUPERVISOR | COORDENADOR | GERENTE | DIRETOR | ADMIN
    CONSTRAINT uq_usuario_acesso_planta UNIQUE (usuario_id, planta_id)
);

CREATE TABLE IF NOT EXISTS refresh_token (
    id UUID PRIMARY KEY,
    usuario_id UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    replaced_by_hash VARCHAR(128),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_refresh_token_usuario ON refresh_token(usuario_id) WHERE revoked_at IS NULL;

-- 6. Outbox Pattern (Eventos Distribuídos Confiáveis)
CREATE TABLE IF NOT EXISTS outbox_message (
    id UUID PRIMARY KEY,
    type VARCHAR(200) NOT NULL,
    payload JSONB NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ,
    error TEXT
);
CREATE INDEX IF NOT EXISTS idx_outbox_unprocessed ON outbox_message(occurred_at) WHERE processed_at IS NULL;
