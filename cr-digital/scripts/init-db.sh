#!/usr/bin/env bash
set -euo pipefail

ROOT_CR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ROOT_LEGACY="$(cd "$ROOT_CR/.." && pwd)"

DB_USER="${CR_DB_USER:-cr_dev}"
DB_NAME="${CR_DB_NAME:-cr_digital}"
DB_PORT="${CR_DB_PORT:-55434}"

if [ ! -f "$ROOT_LEGACY/sql/dados/reuniao.csv" ]; then
  echo "Gerando massa de dados sintéticos..."
  node "$ROOT_LEGACY/scripts/gerar-dados.js" "${SEED:-20261130}"
fi

docker compose -f "$ROOT_CR/docker-compose.yml" up -d cr-postgres

for i in {1..40}; do
  docker compose -f "$ROOT_CR/docker-compose.yml" exec -T cr-postgres pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1 && break
  sleep 2
done

docker compose -f "$ROOT_CR/docker-compose.yml" exec -T cr-postgres pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null

echo "Aplicando schema base retrocompatível..."
docker compose -f "$ROOT_CR/docker-compose.yml" exec -T cr-postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" < "$ROOT_LEGACY/sql/schema.sql"

echo "Limpando tabelas base para carga idempotente..."
docker compose -f "$ROOT_CR/docker-compose.yml" exec -T cr-postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" -c \
  'TRUNCATE TABLE comentario,escalonamento,piap,plano_acao,dashboard_snapshot,meta_indicador,indicador_valor,reuniao_pilar,reuniao_usuario,reuniao,pilar,indicador,pessoa,planta RESTART IDENTITY CASCADE;'

echo "Carregando CSVs..."
for spec in \
  'planta:id,nome,codigo,ativa' \
  'pessoa:id,nome,email,cargo,planta_id' \
  'pilar:id,descricao,ordem' \
  'indicador:id,nome,unidade,meta,limite_verde,limite_amarelo' \
  'reuniao:id,planta_id,nivel,data_reuniao,dia_semana,inicio,fim,status,campo_timer_segundos,resumo_texto' \
  'reuniao_usuario:reuniao_id,pessoa_id,presente,papel' \
  'reuniao_pilar:reuniao_id,pilar_id,timer_segundos,observacao' \
  'indicador_valor:id,planta_id,reuniao_id,indicador_id,periodo,real,acumulado,override_valor,origem,payload' \
  'meta_indicador:id,planta_id,indicador_id,periodo,valor,tipo_periodo' \
  'dashboard_snapshot:id,planta_id,periodo,delay,speed_loss,waste,oee,kpi_json,recalculado' \
  'plano_acao:id,reuniao_id,planta_id,dono_id,descricao,prazo,status,semaforo,concluido' \
  'piap:id,planta_id,reuniao_id,criado_por,problema,impacto,acao_imediata,top3,go_and_see,suporte_solicitado,status,criado_em' \
  'escalonamento:id,piap_id,nivel_origem,nivel_destino,campo_escalonado_id,motivo,criado_em' \
  'comentario:id,entidade_tipo,entidade_id,pessoa_id,texto,criado_em'
do
  table=${spec%%:*}
  cols=${spec#*:}
  docker compose -f "$ROOT_CR/docker-compose.yml" exec -T cr-postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" \
    -c "COPY $table($cols) FROM STDIN WITH (FORMAT csv, HEADER true, NULL '');" < "$ROOT_LEGACY/sql/dados/$table.csv"
done

echo "Sincronizando sequences..."
docker compose -f "$ROOT_CR/docker-compose.yml" exec -T cr-postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" -c "
SELECT setval(pg_get_serial_sequence('planta', 'id'), COALESCE((SELECT MAX(id) FROM planta), 1));
SELECT setval(pg_get_serial_sequence('pessoa', 'id'), COALESCE((SELECT MAX(id) FROM pessoa), 1));
SELECT setval(pg_get_serial_sequence('pilar', 'id'), COALESCE((SELECT MAX(id) FROM pilar), 1));
SELECT setval(pg_get_serial_sequence('indicador', 'id'), COALESCE((SELECT MAX(id) FROM indicador), 1));
SELECT setval(pg_get_serial_sequence('reuniao', 'id'), COALESCE((SELECT MAX(id) FROM reuniao), 1));
SELECT setval(pg_get_serial_sequence('indicador_valor', 'id'), COALESCE((SELECT MAX(id) FROM indicador_valor), 1));
SELECT setval(pg_get_serial_sequence('meta_indicador', 'id'), COALESCE((SELECT MAX(id) FROM meta_indicador), 1));
SELECT setval(pg_get_serial_sequence('dashboard_snapshot', 'id'), COALESCE((SELECT MAX(id) FROM dashboard_snapshot), 1));
SELECT setval(pg_get_serial_sequence('plano_acao', 'id'), COALESCE((SELECT MAX(id) FROM plano_acao), 1));
SELECT setval(pg_get_serial_sequence('piap', 'id'), COALESCE((SELECT MAX(id) FROM piap), 1));
SELECT setval(pg_get_serial_sequence('escalonamento', 'id'), COALESCE((SELECT MAX(id) FROM escalonamento), 1));
SELECT setval(pg_get_serial_sequence('comentario', 'id'), COALESCE((SELECT MAX(id) FROM comentario), 1));
"

echo "Aplicando normalização, FKs, índices e tabelas de identidade/outbox..."
docker compose -f "$ROOT_CR/docker-compose.yml" exec -T cr-postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" < "$ROOT_CR/docker/postgres/01-normalizacao-indices.sql"

echo "Banco cr-postgres inicializado e normalizado na porta $DB_PORT!"
