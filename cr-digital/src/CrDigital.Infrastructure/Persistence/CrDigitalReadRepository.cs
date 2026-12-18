using System.Diagnostics;
using System.Globalization;
using CrDigital.Application.Abstractions;
using CrDigital.Application.Contracts;
using CrDigital.Domain.ValueObjects;
using Dapper;
using Npgsql;

namespace CrDigital.Infrastructure.Persistence;

public sealed class CrDigitalReadRepository(NpgsqlDataSource dataSource) : ICrDigitalReadRepository
{
    public async Task<bool> VerificarBancoAsync(CancellationToken ct)
    {
        await using var conn = await dataSource.OpenConnectionAsync(ct);
        var result = await conn.ExecuteScalarAsync<int>(new CommandDefinition("SELECT 1", cancellationToken: ct));
        return result == 1;
    }

    public async Task<ListaReunioesResponse> ListarReunioesAsync(
        int? plantaId,
        string? nivel,
        PagedQuery paginacao,
        CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();
        await using var conn = await dataSource.OpenConnectionAsync(ct);

        const string sql = """
            WITH filtradas AS (
                SELECT r.id, r.planta_id, p.nome AS planta_nome, r.nivel,
                       r.data_reuniao, r.dia_semana, r.inicio, r.fim,
                       r.status, r.campo_timer_segundos, r.resumo_texto,
                       COUNT(*) OVER() AS total_registros
                FROM reuniao r
                INNER JOIN planta p ON p.id = r.planta_id
                WHERE (@PlantaId IS NULL OR r.planta_id = @PlantaId)
                  AND (@Nivel IS NULL OR r.nivel = @Nivel)
                ORDER BY r.data_reuniao DESC, r.id DESC
                LIMIT @Limit OFFSET @Offset
            )
            SELECT f.*,
                   COALESCE(ru.total_participantes, 0) AS total_participantes,
                   COALESCE(ru.total_presentes, 0) AS total_presentes,
                   COALESCE(pi.total_piaps, 0) AS total_piaps,
                   COALESCE(pa.total_planos_abertos, 0) AS total_planos_abertos
            FROM filtradas f
            LEFT JOIN LATERAL (
                SELECT COUNT(*)::int AS total_participantes,
                       COUNT(*) FILTER (WHERE presente)::int AS total_presentes
                FROM reuniao_usuario
                WHERE reuniao_id = f.id
            ) ru ON TRUE
            LEFT JOIN LATERAL (
                SELECT COUNT(*)::int AS total_piaps
                FROM piap
                WHERE reuniao_id = f.id
            ) pi ON TRUE
            LEFT JOIN LATERAL (
                SELECT COUNT(*)::int AS total_planos_abertos
                FROM plano_acao
                WHERE reuniao_id = f.id
                  AND NOT concluido
                  AND UPPER(COALESCE(status, '')) NOT IN ('CONCLUIDO', 'CANCELADO')
            ) pa ON TRUE
            ORDER BY f.data_reuniao DESC, f.id DESC;
            """;

        var nivelNormalizado = string.IsNullOrWhiteSpace(nivel) ? null : nivel.Trim().ToUpperInvariant();
        var rows = (await conn.QueryAsync<ReuniaoRow>(new CommandDefinition(sql, new
        {
            PlantaId = plantaId,
            Nivel = nivelNormalizado,
            Limit = paginacao.NormalizedPageSize,
            Offset = paginacao.Offset
        }, cancellationToken: ct))).AsList();

        var totalRegistros = rows.Count > 0 ? rows[0].total_registros : 0L;
        var itens = rows.Select(r => new ReuniaoItemDto(
            r.id,
            r.planta_id,
            r.planta_nome,
            r.nivel,
            r.data_reuniao.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            r.dia_semana ?? "",
            r.inicio?.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture) ?? "",
            r.fim?.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture) ?? "",
            r.status ?? "",
            r.campo_timer_segundos,
            r.resumo_texto,
            r.total_participantes,
            r.total_presentes,
            r.total_piaps,
            r.total_planos_abertos)).ToList();

        var hasMore = paginacao.Offset + itens.Count < totalRegistros;
        return new ListaReunioesResponse(
            itens.Count,
            totalRegistros,
            paginacao.NormalizedPage,
            paginacao.NormalizedPageSize,
            hasMore,
            sw.ElapsedMilliseconds,
            1,
            itens);
    }

    public async Task<DashboardPlantaResponse?> ObterDashboardPlantaAsync(
        int plantaId,
        int dias,
        CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();
        await using var conn = await dataSource.OpenConnectionAsync(ct);

        var limitSnapshots = Math.Clamp(dias, 1, 60);

        const string sql = """
            SELECT id, nome, codigo FROM planta WHERE id = @PlantaId;

            SELECT id, planta_id, periodo, delay, speed_loss, waste, oee, recalculado
            FROM dashboard_snapshot
            WHERE planta_id = @PlantaId
            ORDER BY periodo DESC, id DESC
            LIMIT @LimitSnapshots;

            WITH periodos AS (
                SELECT DISTINCT periodo
                FROM dashboard_snapshot
                WHERE planta_id = @PlantaId
                ORDER BY periodo DESC
                LIMIT @LimitSnapshots
            )
            SELECT iv.periodo, iv.indicador_id, i.nome, COALESCE(i.unidade, '%') AS unidade,
                   i.meta AS meta_padrao, i.limite_verde, i.limite_amarelo, i.maior_melhor,
                   iv.real, iv.acumulado, iv.override_valor, iv.origem,
                   m.valor AS meta_especifica, m.tipo_periodo
            FROM periodos p
            INNER JOIN indicador_valor iv ON iv.planta_id = @PlantaId AND iv.periodo = p.periodo
            INNER JOIN indicador i ON i.id = iv.indicador_id
            LEFT JOIN LATERAL (
                SELECT valor, tipo_periodo
                FROM meta_indicador mi
                WHERE mi.planta_id = @PlantaId
                  AND mi.indicador_id = iv.indicador_id
                  AND mi.periodo <= iv.periodo
                ORDER BY mi.periodo DESC
                LIMIT 1
            ) m ON TRUE
            ORDER BY iv.periodo DESC, iv.indicador_id ASC;
            """;

        await using var multi = await conn.QueryMultipleAsync(new CommandDefinition(sql, new
        {
            PlantaId = plantaId,
            LimitSnapshots = limitSnapshots
        }, cancellationToken: ct));

        var planta = await multi.ReadFirstOrDefaultAsync<PlantaResumoDto>();
        if (planta is null) return null;

        var snapshotsRaw = (await multi.ReadAsync<SnapshotRow>()).AsList();
        var kpisRaw = (await multi.ReadAsync<KpiRow>()).AsList();

        var kpisPorPeriodo = kpisRaw
            .GroupBy(k => k.periodo)
            .ToDictionary(g => g.Key, g => g.GroupBy(x => x.indicador_id).Select(xg => xg.First()).ToList());

        var serieOee = snapshotsRaw.AsEnumerable().Reverse().Select(s => s.oee).ToList();
        var tendenciaGeral = CalculadoraIndicador.FormatarTendencia(
            CalculadoraIndicador.CalcularTendencia(serieOee, maiorMelhor: true));

        var snapshots = snapshotsRaw.Select(s =>
        {
            var kpis = kpisPorPeriodo.TryGetValue(s.periodo, out var lista)
                ? lista.Select(MapearKpi).ToList()
                : [];

            return new DashboardSnapshotDto(
                s.id,
                s.planta_id,
                s.periodo.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                s.delay,
                s.speed_loss,
                s.waste,
                s.oee,
                tendenciaGeral,
                s.recalculado,
                kpis);
        }).ToList();

        return new DashboardPlantaResponse(planta, sw.ElapsedMilliseconds, 1, snapshots);
    }

    public async Task<ListaPiapsResponse> ListarPiapsAsync(
        string? status,
        bool? apenasTop3,
        PagedQuery paginacao,
        CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();
        await using var conn = await dataSource.OpenConnectionAsync(ct);

        var statusNorm = string.IsNullOrWhiteSpace(status) ? null : status.Trim().ToUpperInvariant();

        const string sql = """
            SELECT p.id, p.planta_id, p.reuniao_id, p.criado_por,
                   pe.nome AS autor_nome, pe.email AS autor_email, pe.cargo AS autor_cargo, pe.planta_id AS autor_planta_id,
                   p.problema, p.impacto, p.acao_imediata, p.top3, p.go_and_see, p.suporte_solicitado,
                   p.status, p.criado_em,
                   COUNT(*) OVER() AS total_registros
            FROM piap p
            LEFT JOIN pessoa pe ON pe.id = p.criado_por
            WHERE (@Status IS NULL OR UPPER(p.status) = @Status)
              AND (@Top3 IS NULL OR p.top3 = @Top3)
            ORDER BY p.criado_em DESC, p.id DESC
            LIMIT @Limit OFFSET @Offset;
            """;

        var piapsRaw = (await conn.QueryAsync<PiapRow>(new CommandDefinition(sql, new
        {
            Status = statusNorm,
            Top3 = apenasTop3,
            Limit = paginacao.NormalizedPageSize,
            Offset = paginacao.Offset
        }, cancellationToken: ct))).AsList();

        var sqlCount = 1;
        Dictionary<long, List<EscalonamentoSimplesDto>> escPorPiap = [];
        Dictionary<long, List<ComentarioDto>> comPorPiap = [];

        if (piapsRaw.Count > 0)
        {
            var ids = piapsRaw.Select(p => p.id).ToArray();
            const string sqlRelacionados = """
                SELECT id, piap_id, nivel_origem, nivel_destino, campo_escalonado_id, motivo, criado_em
                FROM escalonamento
                WHERE piap_id = ANY(@Ids)
                ORDER BY criado_em ASC, id ASC;

                SELECT c.id, c.entidade_id AS piap_id, COALESCE(pe.nome, 'N/A') AS autor, c.texto, c.criado_em
                FROM comentario c
                LEFT JOIN pessoa pe ON pe.id = c.pessoa_id
                WHERE c.entidade_tipo = 'PIAP' AND c.entidade_id = ANY(@Ids)
                ORDER BY c.criado_em DESC, c.id DESC;
                """;

            await using var multi = await conn.QueryMultipleAsync(new CommandDefinition(sqlRelacionados, new { Ids = ids }, cancellationToken: ct));
            sqlCount++;

            escPorPiap = (await multi.ReadAsync<EscSimplesRow>())
                .GroupBy(e => e.piap_id)
                .ToDictionary(g => g.Key, g => g.Select(e => new EscalonamentoSimplesDto(
                    e.id, e.nivel_origem, e.nivel_destino, e.campo_escalonado_id, e.motivo,
                    e.criado_em.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture))).ToList());

            comPorPiap = (await multi.ReadAsync<ComRow>())
                .GroupBy(c => c.piap_id)
                .ToDictionary(g => g.Key, g => g.Select(c => new ComentarioDto(
                    c.id, c.autor, c.texto,
                    c.criado_em.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture))).ToList());
        }

        var totalRegistros = piapsRaw.Count > 0 ? piapsRaw[0].total_registros : 0L;
        var itens = piapsRaw.Select(p => new PiapItemDto(
            p.id,
            p.planta_id,
            p.reuniao_id,
            p.criado_por.HasValue && p.autor_nome is not null
                ? new PessoaResumoDto(p.criado_por.Value, p.autor_nome, p.autor_email, p.autor_cargo, p.autor_planta_id ?? p.planta_id)
                : null,
            p.problema,
            p.impacto,
            p.acao_imediata,
            p.top3,
            p.go_and_see,
            p.suporte_solicitado,
            p.status,
            p.criado_em.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            escPorPiap.GetValueOrDefault(p.id, []),
            comPorPiap.GetValueOrDefault(p.id, []))).ToList();

        return new ListaPiapsResponse(
            itens.Count,
            totalRegistros,
            paginacao.NormalizedPage,
            paginacao.NormalizedPageSize,
            paginacao.Offset + itens.Count < totalRegistros,
            sw.ElapsedMilliseconds,
            sqlCount,
            itens);
    }

    public async Task<ListaEscalonamentosResponse> ListarEscalonamentosAsync(
        string? nivelOrigem,
        string? nivelDestino,
        PagedQuery paginacao,
        CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();
        await using var conn = await dataSource.OpenConnectionAsync(ct);

        const string sql = """
            SELECT e.id, e.piap_id, e.nivel_origem, e.nivel_destino, e.campo_escalonado_id,
                   e.motivo, e.criado_em,
                   ant.id AS ant_id, ant.nivel_origem AS ant_origem, ant.nivel_destino AS ant_destino,
                   p.problema AS piap_problema, p.status AS piap_status, p.planta_id AS piap_planta_id,
                   COUNT(*) OVER() AS total_registros
            FROM escalonamento e
            LEFT JOIN escalonamento ant ON ant.id = e.campo_escalonado_id
            LEFT JOIN piap p ON p.id = e.piap_id
            WHERE (@NivelOrigem IS NULL OR UPPER(e.nivel_origem) = @NivelOrigem)
              AND (@NivelDestino IS NULL OR UPPER(e.nivel_destino) = @NivelDestino)
            ORDER BY e.criado_em DESC, e.id DESC
            LIMIT @Limit OFFSET @Offset;
            """;

        var rows = (await conn.QueryAsync<EscalonamentoFullRow>(new CommandDefinition(sql, new
        {
            NivelOrigem = string.IsNullOrWhiteSpace(nivelOrigem) ? null : nivelOrigem.Trim().ToUpperInvariant(),
            NivelDestino = string.IsNullOrWhiteSpace(nivelDestino) ? null : nivelDestino.Trim().ToUpperInvariant(),
            Limit = paginacao.NormalizedPageSize,
            Offset = paginacao.Offset
        }, cancellationToken: ct))).AsList();

        var totalRegistros = rows.Count > 0 ? rows[0].total_registros : 0L;
        var itens = rows.Select(r => new EscalonamentoItemDto(
            r.id,
            r.piap_id,
            r.nivel_origem,
            r.nivel_destino,
            r.campo_escalonado_id,
            r.ant_id.HasValue
                ? new EscalonamentoAnteriorDto(r.ant_id.Value, r.ant_origem ?? "", r.ant_destino ?? "")
                : null,
            r.motivo,
            r.criado_em.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            r.piap_planta_id.HasValue
                ? new PiapResumoDto(r.piap_problema, r.piap_status, r.piap_planta_id.Value)
                : null)).ToList();

        return new ListaEscalonamentosResponse(
            itens.Count,
            totalRegistros,
            paginacao.NormalizedPage,
            paginacao.NormalizedPageSize,
            paginacao.Offset + itens.Count < totalRegistros,
            sw.ElapsedMilliseconds,
            1,
            itens);
    }

    public async Task<ReuniaoResumoResponse?> ObterResumoReuniaoAsync(long reuniaoId, CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();
        await using var conn = await dataSource.OpenConnectionAsync(ct);

        const string sql = """
            SELECT r.id, r.planta_id, p.nome AS planta_nome, r.nivel, r.data_reuniao, r.dia_semana,
                   r.inicio, r.fim, r.status, r.campo_timer_segundos, r.resumo_texto
            FROM reuniao r
            INNER JOIN planta p ON p.id = r.planta_id
            WHERE r.id = @ReuniaoId;

            SELECT ru.pessoa_id AS PessoaId, pe.nome AS Nome, pe.cargo AS Cargo, ru.presente AS Presente, ru.papel AS Papel
            FROM reuniao_usuario ru
            INNER JOIN pessoa pe ON pe.id = ru.pessoa_id
            WHERE ru.reuniao_id = @ReuniaoId
            ORDER BY pe.nome;

            SELECT rp.pilar_id AS PilarId, pl.descricao AS Descricao, pl.ordem::int AS Ordem, rp.timer_segundos AS TimerSegundos, rp.observacao AS Observacao
            FROM reuniao_pilar rp
            INNER JOIN pilar pl ON pl.id = rp.pilar_id
            WHERE rp.reuniao_id = @ReuniaoId
            ORDER BY pl.ordem;

            SELECT iv.periodo, iv.indicador_id, i.nome, COALESCE(i.unidade, '%') AS unidade,
                   i.meta AS meta_padrao, i.limite_verde, i.limite_amarelo, i.maior_melhor,
                   iv.real, iv.acumulado, iv.override_valor, iv.origem,
                   NULL::varchar AS meta_especifica, NULL::varchar AS tipo_periodo
            FROM indicador_valor iv
            INNER JOIN indicador i ON i.id = iv.indicador_id
            WHERE iv.reuniao_id = @ReuniaoId
            ORDER BY iv.indicador_id;

            SELECT pa.id, COALESCE(pe.nome, 'N/A') AS dono, pa.descricao, pa.prazo, pa.status, pa.semaforo, pa.concluido
            FROM plano_acao pa
            LEFT JOIN pessoa pe ON pe.id = pa.dono_id
            WHERE pa.reuniao_id = @ReuniaoId
            ORDER BY pa.prazo ASC, pa.id ASC;

            SELECT p.id, p.planta_id, p.reuniao_id, p.criado_por,
                   pe.nome AS autor_nome, pe.email AS autor_email, pe.cargo AS autor_cargo, pe.planta_id AS autor_planta_id,
                   p.problema, p.impacto, p.acao_imediata, p.top3, p.go_and_see, p.suporte_solicitado,
                   p.status, p.criado_em, 0::bigint AS total_registros
            FROM piap p
            LEFT JOIN pessoa pe ON pe.id = p.criado_por
            WHERE p.reuniao_id = @ReuniaoId
            ORDER BY p.top3 DESC, p.criado_em DESC;

            SELECT c.id, COALESCE(pe.nome, 'N/A') AS autor, c.texto, c.criado_em
            FROM comentario c
            LEFT JOIN pessoa pe ON pe.id = c.pessoa_id
            WHERE c.entidade_tipo = 'REUNIAO' AND c.entidade_id = @ReuniaoId
            ORDER BY c.criado_em DESC;
            """;

        await using var multi = await conn.QueryMultipleAsync(new CommandDefinition(sql, new { ReuniaoId = reuniaoId }, cancellationToken: ct));

        var cabecalhoRow = await multi.ReadFirstOrDefaultAsync<ReuniaoCabecalhoRow>();
        if (cabecalhoRow is null) return null;

        var participantes = (await multi.ReadAsync<ParticipanteResumoDto>()).AsList();
        var pilares = (await multi.ReadAsync<PilarResumoDto>()).AsList();
        var indicadores = (await multi.ReadAsync<KpiRow>()).Select(MapearKpi).ToList();
        var planosRaw = (await multi.ReadAsync<PlanoRow>()).AsList();
        var piapsRaw = (await multi.ReadAsync<PiapRow>()).AsList();
        var comentariosReuniao = (await multi.ReadAsync<ComSimpleRow>())
            .Select(c => new ComentarioDto(c.id, c.autor, c.texto, c.criado_em.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture)))
            .ToList();

        var cabecalho = new ReuniaoResumoCabecalhoDto(
            cabecalhoRow.id,
            cabecalhoRow.planta_id,
            cabecalhoRow.planta_nome,
            cabecalhoRow.nivel,
            cabecalhoRow.data_reuniao.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            cabecalhoRow.dia_semana ?? "",
            cabecalhoRow.inicio?.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture) ?? "",
            cabecalhoRow.fim?.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture) ?? "",
            cabecalhoRow.status ?? "",
            cabecalhoRow.campo_timer_segundos,
            cabecalhoRow.resumo_texto);

        var planos = planosRaw.Select(pa => new PlanoAcaoResumoDto(
            pa.id, pa.dono, pa.descricao,
            pa.prazo.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            pa.status, pa.semaforo, pa.concluido, [])).ToList();

        var piaps = piapsRaw.Select(p => new PiapItemDto(
            p.id, p.planta_id, p.reuniao_id,
            p.criado_por.HasValue && p.autor_nome is not null
                ? new PessoaResumoDto(p.criado_por.Value, p.autor_nome, p.autor_email, p.autor_cargo, p.autor_planta_id ?? p.planta_id)
                : null,
            p.problema, p.impacto, p.acao_imediata, p.top3, p.go_and_see, p.suporte_solicitado,
            p.status, p.criado_em.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture), [], [])).ToList();

        return new ReuniaoResumoResponse(
            sw.ElapsedMilliseconds,
            1,
            cabecalho,
            pilares.Sum(p => p.TimerSegundos),
            participantes,
            pilares,
            indicadores,
            planos,
            piaps,
            comentariosReuniao);
    }

    private static KpiDetalheDto MapearKpi(KpiRow r)
    {
        double? overrideNum = double.TryParse(r.override_valor?.Replace(",", "."), NumberStyles.Any, CultureInfo.InvariantCulture, out var ov)
            ? ov
            : null;
        var valorEfetivo = overrideNum ?? r.real;
        var meta = double.TryParse(r.meta_especifica?.Replace(",", "."), NumberStyles.Any, CultureInfo.InvariantCulture, out var me)
            ? me
            : r.meta_padrao;

        var semaforo = CalculadoraIndicador.FormatarSemaforo(
            CalculadoraIndicador.CalcularSemaforo(valorEfetivo, r.limite_verde, r.limite_amarelo, r.maior_melhor));

        return new KpiDetalheDto(
            r.indicador_id,
            r.nome,
            r.unidade,
            r.real,
            r.acumulado,
            overrideNum,
            valorEfetivo,
            meta,
            r.tipo_periodo,
            r.origem ?? "TELEMETRIA",
            semaforo);
    }

    private sealed record ReuniaoRow(
        long id, int planta_id, string planta_nome, string nivel, DateOnly data_reuniao, string? dia_semana,
        DateTime? inicio, DateTime? fim, string? status, int campo_timer_segundos, string? resumo_texto,
        long total_registros, int total_participantes, int total_presentes, int total_piaps, int total_planos_abertos);

    private sealed record ReuniaoCabecalhoRow(
        long id, int planta_id, string planta_nome, string nivel, DateOnly data_reuniao, string? dia_semana,
        DateTime? inicio, DateTime? fim, string? status, int campo_timer_segundos, string? resumo_texto);

    private sealed record SnapshotRow(long id, int planta_id, DateOnly periodo, double delay, double speed_loss, double waste, double oee, bool recalculado);

    private sealed record KpiRow(
        DateOnly periodo, int indicador_id, string nome, string unidade,
        double meta_padrao, double limite_verde, double limite_amarelo, bool maior_melhor,
        double real, double acumulado, string? override_valor, string? origem,
        string? meta_especifica, string? tipo_periodo);

    private sealed record PiapRow(
        long id, int planta_id, long reuniao_id, int? criado_por,
        string? autor_nome, string? autor_email, string? autor_cargo, int? autor_planta_id,
        string? problema, string? impacto, string? acao_imediata,
        bool top3, bool go_and_see, bool suporte_solicitado, string? status, DateTime criado_em, long total_registros);

    private sealed record EscSimplesRow(long id, long piap_id, string nivel_origem, string nivel_destino, long? campo_escalonado_id, string? motivo, DateTime criado_em);
    private sealed record ComRow(long id, long piap_id, string autor, string? texto, DateTime criado_em);
    private sealed record ComSimpleRow(long id, string autor, string? texto, DateTime criado_em);
    private sealed record PlanoRow(long id, string dono, string? descricao, DateOnly prazo, string? status, string? semaforo, bool concluido);
    private sealed record EscalonamentoFullRow(
        long id, long piap_id, string nivel_origem, string nivel_destino, long? campo_escalonado_id,
        string? motivo, DateTime criado_em, long? ant_id, string? ant_origem, string? ant_destino,
        string? piap_problema, string? piap_status, int? piap_planta_id, long total_registros);
}
