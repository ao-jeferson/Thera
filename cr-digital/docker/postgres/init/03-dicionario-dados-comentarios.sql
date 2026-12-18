-- =============================================================================
-- 03-dicionario-dados-comentarios.sql
-- Documentação estrutural (COMMENT ON TABLE / COLUMN) do modelo de domínio CR Digital
-- =============================================================================

COMMENT ON TABLE tenant IS 'Organizações/corporações isoladas logicamente para operação multi-tenant.';
COMMENT ON TABLE planta IS 'Unidades fabris vinculadas a um tenant operacional.';
COMMENT ON TABLE pessoa IS 'Colaboradores das plantas fabris participantes dos rituais N1-N5.';
COMMENT ON TABLE pilar IS 'Pilares temáticos de excelência operacional (Segurança, Qualidade, Entrega, Custo, Gente, Meio Ambiente).';
COMMENT ON TABLE reuniao IS 'Rituais formais de governança operacional (N1 a N5) com controle de tempo e síntese.';
COMMENT ON TABLE reuniao_usuario IS 'Registro de presença e papel de cada participante em uma reunião.';
COMMENT ON TABLE reuniao_pilar IS 'Cronometragem e observações registradas por pilar temático durante a reunião.';
COMMENT ON TABLE indicador IS 'Catálogo dos indicadores industriais (Delay, Speed Loss, Waste, OEE) com metas e direção de apuração.';
COMMENT ON TABLE indicador_valor IS 'Apurações de indicadores por planta, reunião e período, incluindo overrides auditáveis.';
COMMENT ON TABLE meta_indicador IS 'Metas específicas por planta, indicador e granularidade de período.';
COMMENT ON TABLE dashboard_snapshot IS 'Visão consolidada dos 4 KPIs principais por planta e período.';
COMMENT ON TABLE plano_acao IS 'Compromissos formais com dono nominal e prazo fixo pactuados nas reuniões.';
COMMENT ON TABLE piap IS 'Apontamentos de anomalias operacionais (Problema, Impacto, Ação Imediata) com priorização Top 3 e Go & See.';
COMMENT ON TABLE escalonamento IS 'Trilha hierárquica rastreável de escalonamento de PIAPs entre níveis N1 e N5.';
COMMENT ON TABLE comentario IS 'Comentários vinculados às entidades operacionais (reuniões, PIAPs, planos de ação).';
COMMENT ON TABLE usuario IS 'Contas de acesso autenticadas localmente ou via provedores SSO (SAML, Google, GitHub).';
COMMENT ON TABLE usuario_acesso IS 'Vínculos de permissão por planta e nível hierárquico máximo (N1-N5).';
COMMENT ON TABLE refresh_token IS 'Tokens de renovação rotacionáveis com controle de revogação.';
COMMENT ON TABLE outbox_message IS 'Fila transacional (Outbox Pattern) para publicação confiável de eventos de domínio.';

COMMENT ON COLUMN indicador.maior_melhor IS 'Define a direção positiva do KPI: TRUE para OEE; FALSE para Delay, Speed Loss e Waste.';
COMMENT ON COLUMN escalonamento.campo_escalonado_id IS 'Auto-referência ao escalonamento anterior na cadeia rastreável N1->N5.';
