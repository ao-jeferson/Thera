#!/usr/bin/env bash
set -euo pipefail

ROOT_NEW="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ROOT_REPO="$(cd "$ROOT_NEW/.." && pwd)"

DB_NAME="${CR_DB_NAME:-cr_digital}"
DB_USER="${CR_DB_USER:-cr_dev}"

if [ ! -f "$ROOT_REPO/sql/dados/reuniao.csv" ]; then
  node "$ROOT_REPO/scripts/gerar-dados.js" "${SEED:-20261130}"
fi

docker compose -f "$ROOT_NEW/docker-compose.yml" up -d postgres

for i in {1..40}; do
  docker compose -f "$ROOT_NEW/docker-compose.yml" exec -T postgres psql -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1" >/dev/null 2>&1 && break
  sleep 2
done

docker compose -f "$ROOT_NEW/docker-compose.yml" exec -T postgres psql -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1" >/dev/null

docker compose -f "$ROOT_NEW/docker-compose.yml" exec -T postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" < "$ROOT_NEW/docker/postgres/init/01-schema-base.sql"
docker compose -f "$ROOT_NEW/docker-compose.yml" exec -T postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" -c 'TRUNCATE TABLE comentario,escalonamento,piap,plano_acao,dashboard_snapshot,meta_indicador,indicador_valor,reuniao_pilar,reuniao_usuario,reuniao,pilar,indicador,pessoa,planta RESTART IDENTITY CASCADE;'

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
  'comentario:id,entidade_tipo,entidade_id,pessoa_id,texto,criado_em'; do
  table=${spec%%:*}
  cols=${spec#*:}
  docker compose -f "$ROOT_NEW/docker-compose.yml" exec -T postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" -c "COPY $table($cols) FROM STDIN WITH (FORMAT csv, HEADER true, NULL '');" < "$ROOT_REPO/sql/dados/$table.csv"
done

docker compose -f "$ROOT_NEW/docker-compose.yml" exec -T postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" < "$ROOT_NEW/docker/postgres/init/02-normalizacao-indices-fks.sql"
docker compose -f "$ROOT_NEW/docker-compose.yml" exec -T postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" < "$ROOT_NEW/docker/postgres/init/03-dicionario-dados-comentarios.sql"
docker compose -f "$ROOT_NEW/docker-compose.yml" exec -T postgres psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" < "$ROOT_NEW/docker/postgres/init/04-evolucao-auditoria-integracoes-particionamento.sql"

echo "Banco cr-postgres carregado e normalizado com sucesso!"
