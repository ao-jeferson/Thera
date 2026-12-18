using System.Globalization;
using System.Text.Json;
using CrDigital.Application.Abstractions;
using CrDigital.Domain.Common;
using CrDigital.Domain.Entities;
using CrDigital.Domain.ValueObjects;
using Dapper;
using Npgsql;

namespace CrDigital.Infrastructure.Persistence;

public sealed class CrDigitalWriteRepository(
    NpgsqlDataSource dataSource,
    ITranslationService translationService,
    IAuditOutboxWriter auditOutbox) : ICrDigitalWriteRepository
{
    public async Task<long> RegistrarPiapAsync(Guid tenantId, string actorId, RegistrarPiapCommand cmd, CancellationToken ct)
    {
        var piap = Piap.Registrar(
            cmd.PlantaId, cmd.ReuniaoId, cmd.CriadoPorId,
            cmd.Problema, cmd.Impacto, cmd.AcaoImediata,
            cmd.Top3, cmd.GoAndSee, cmd.SuporteSolicitado);

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        await GarantirPlantaPertenceAoTenantAsync(conn, tx, cmd.PlantaId, tenantId, ct);

        var id = await conn.ExecuteScalarAsync<long>(new CommandDefinition("""
            INSERT INTO piap (planta_id, reuniao_id, criado_por, problema, impacto, acao_imediata, top3, go_and_see, suporte_solicitado, status, criado_em)
            VALUES (@PlantaId, @ReuniaoId, @CriadoPorId, @Problema, @Impacto, @AcaoImediata, @Top3, @GoAndSee, @SuporteSolicitado, @Status, @CriadoEm)
            RETURNING id;
            """,
            new
            {
                piap.PlantaId, piap.ReuniaoId, piap.CriadoPorId,
                piap.Problema, piap.Impacto, piap.AcaoImediata,
                piap.Top3, piap.GoAndSee, piap.SuporteSolicitado,
                piap.Status, piap.CriadoEm
            }, tx, cancellationToken: ct));

        await auditOutbox.RegistrarAuditAsync(conn, tx, tenantId, actorId, "PIAP", id.ToString(), "CREATE", null, piap, ct);
        await auditOutbox.PublicarOutboxAsync(conn, tx, "PiapRegistrado", new { Id = id, piap.PlantaId, piap.ReuniaoId, piap.Top3 }, ct);
        await tx.CommitAsync(ct);
        return id;
    }

    public async Task<long> EscalonarPiapAsync(Guid tenantId, string actorId, EscalonarPiapCommand cmd, CancellationToken ct)
    {
        var origem = NivelHierarquico.Criar(cmd.NivelOrigem);
        var destino = NivelHierarquico.Criar(cmd.NivelDestino);

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var piapRow = await conn.QueryFirstOrDefaultAsync<PiapInfoRow>(new CommandDefinition("""
            SELECT p.id, p.planta_id, p.status
            FROM piap p
            INNER JOIN planta pl ON pl.id = p.planta_id
            WHERE p.id = @PiapId AND pl.tenant_id = @TenantId;
            """, new { cmd.PiapId, TenantId = tenantId }, tx, cancellationToken: ct))
            ?? throw new DomainException("PIAP não encontrado para este tenant.");

        if (piapRow.status is "CONCLUIDO" or "FECHADO" or "RESOLVIDO")
            throw new DomainException("Não é possível escalonar um PIAP já encerrado.");

        if (!origem.PodeEscalonarPara(destino))
            throw new DomainException($"Escalonamento inválido: destino ({destino}) deve ser superior à origem ({origem}).");

        if (string.IsNullOrWhiteSpace(cmd.Motivo))
            throw new DomainException("Justificativa formal do escalonamento é obrigatória.");

        var anteriorId = await conn.ExecuteScalarAsync<long?>(new CommandDefinition("""
            SELECT id FROM escalonamento WHERE piap_id = @PiapId ORDER BY criado_em DESC, id DESC LIMIT 1;
            """, new { cmd.PiapId }, tx, cancellationToken: ct));

        var escId = await conn.ExecuteScalarAsync<long>(new CommandDefinition("""
            INSERT INTO escalonamento (piap_id, nivel_origem, nivel_destino, campo_escalonado_id, motivo, criado_em)
            VALUES (@PiapId, @Origem, @Destino, @AnteriorId, @Motivo, NOW())
            RETURNING id;
            """, new { cmd.PiapId, Origem = origem.Codigo, Destino = destino.Codigo, AnteriorId = anteriorId, Motivo = cmd.Motivo.Trim() },
            tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE piap SET status = 'ESCALONADO' WHERE id = @PiapId;",
            new { cmd.PiapId }, tx, cancellationToken: ct));

        await auditOutbox.RegistrarAuditAsync(conn, tx, tenantId, actorId, "ESCALONAMENTO", escId.ToString(), "ESCALONAR",
            new { status = piapRow.status }, new { cmd.PiapId, Origem = origem.Codigo, Destino = destino.Codigo }, ct);
        await auditOutbox.PublicarOutboxAsync(conn, tx, nameof(PiapEscalonadoEvent),
            new { EscalonamentoId = escId, cmd.PiapId, piapRow.planta_id, Origem = origem.Codigo, Destino = destino.Codigo }, ct);

        await tx.CommitAsync(ct);
        return escId;
    }

    public async Task AplicarOverrideKpiAsync(Guid tenantId, string actorId, AplicarOverrideKpiCommand cmd, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(cmd.Justificativa) || cmd.Justificativa.Trim().Length < 5)
            throw new DomainException("Override de contingência exige justificativa registrada (mínimo 5 caracteres).");

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var kpiRow = await conn.QueryFirstOrDefaultAsync<KpiInfoRow>(new CommandDefinition("""
            SELECT iv.id, iv.planta_id, iv.indicador_id, iv.real, iv.override_valor
            FROM indicador_valor iv
            INNER JOIN planta pl ON pl.id = iv.planta_id
            WHERE iv.id = @Id AND pl.tenant_id = @TenantId;
            """, new { Id = cmd.IndicadorValorId, TenantId = tenantId }, tx, cancellationToken: ct))
            ?? throw new DomainException("Indicador não encontrado para este tenant.");

        var novoValorTxt = cmd.NovoValor.ToString("0.###", CultureInfo.InvariantCulture);
        var payloadJson = JsonSerializer.Serialize(new { justificativa_override = cmd.Justificativa.Trim(), atualizado_em = DateTimeOffset.UtcNow });

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE indicador_valor
            SET override_valor = @OverrideValor,
                origem = 'OVERRIDE',
                payload = COALESCE(payload, '{}'::jsonb) || @Payload::jsonb
            WHERE id = @Id;
            """, new { Id = cmd.IndicadorValorId, OverrideValor = novoValorTxt, Payload = payloadJson }, tx, cancellationToken: ct));

        await auditOutbox.RegistrarAuditAsync(conn, tx, tenantId, actorId, "INDICADOR_VALOR", cmd.IndicadorValorId.ToString(), "OVERRIDE",
            new { kpiRow.real, kpiRow.override_valor }, new { novoValor = cmd.NovoValor, cmd.Justificativa }, ct);
        await auditOutbox.PublicarOutboxAsync(conn, tx, nameof(KpiOverrideAplicadoEvent),
            new { cmd.IndicadorValorId, kpiRow.planta_id, kpiRow.indicador_id, kpiRow.real, cmd.NovoValor, Justificativa = cmd.Justificativa.Trim() }, ct);

        await tx.CommitAsync(ct);
    }

    public async Task<long> AbrirReuniaoAsync(Guid tenantId, string actorId, AbrirReuniaoCommand cmd, CancellationToken ct)
    {
        var nivel = NivelHierarquico.Criar(cmd.Nivel);
        var reuniao = Reuniao.Abrir(cmd.PlantaId, nivel, cmd.DataReuniao, DateTime.UtcNow);
        var diaSemana = cmd.DataReuniao.ToDateTime(TimeOnly.MinValue).ToString("dddd", new CultureInfo("pt-BR"));

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        await GarantirPlantaPertenceAoTenantAsync(conn, tx, cmd.PlantaId, tenantId, ct);

        var id = await conn.ExecuteScalarAsync<long>(new CommandDefinition("""
            INSERT INTO reuniao (planta_id, nivel, data_reuniao, dia_semana, inicio, status, campo_timer_segundos)
            VALUES (@PlantaId, @Nivel, @DataReuniao, @DiaSemana, @Inicio, @Status, 0)
            RETURNING id;
            """,
            new { reuniao.PlantaId, Nivel = nivel.Codigo, DataReuniao = cmd.DataReuniao.ToDateTime(TimeOnly.MinValue), DiaSemana = diaSemana, reuniao.Inicio, reuniao.Status },
            tx, cancellationToken: ct));

        if (cmd.ParticipantesIds is { Length: > 0 })
        {
            foreach (var pessoaId in cmd.ParticipantesIds.Distinct())
            {
                await conn.ExecuteAsync(new CommandDefinition("""
                    INSERT INTO reuniao_usuario (reuniao_id, pessoa_id, presente, papel)
                    VALUES (@ReuniaoId, @PessoaId, TRUE, 'PARTICIPANTE')
                    ON CONFLICT (reuniao_id, pessoa_id) DO NOTHING;
                    """, new { ReuniaoId = id, PessoaId = pessoaId }, tx, cancellationToken: ct));
            }
        }

        await auditOutbox.RegistrarAuditAsync(conn, tx, tenantId, actorId, "REUNIAO", id.ToString(), "OPEN", null, new { cmd.PlantaId, Nivel = nivel.Codigo }, ct);
        await tx.CommitAsync(ct);
        return id;
    }

    public async Task RegistrarTempoPilarAsync(Guid tenantId, RegistrarTempoPilarCommand cmd, CancellationToken ct)
    {
        if (cmd.TimerSegundos < 0) throw new DomainException("Tempo do pilar não pode ser negativo.");

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var existe = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(1) FROM reuniao r INNER JOIN planta pl ON pl.id = r.planta_id
            WHERE r.id = @ReuniaoId AND pl.tenant_id = @TenantId;
            """, new { cmd.ReuniaoId, TenantId = tenantId }, tx, cancellationToken: ct));

        if (existe == 0) throw new DomainException("Reunião não encontrada para este tenant.");

        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO reuniao_pilar (reuniao_id, pilar_id, timer_segundos, observacao)
            VALUES (@ReuniaoId, @PilarId, @TimerSegundos, @Observacao)
            ON CONFLICT (reuniao_id, pilar_id)
            DO UPDATE SET timer_segundos = EXCLUDED.timer_segundos, observacao = EXCLUDED.observacao;
            """, cmd, tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE reuniao
            SET campo_timer_segundos = COALESCE((SELECT SUM(timer_segundos) FROM reuniao_pilar WHERE reuniao_id = @ReuniaoId), 0)
            WHERE id = @ReuniaoId;
            """, new { cmd.ReuniaoId }, tx, cancellationToken: ct));

        await tx.CommitAsync(ct);
    }

    public async Task<string> EncerrarReuniaoAsync(Guid tenantId, string actorId, EncerrarReuniaoCommand cmd, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(cmd.ResumoTexto))
            throw new DomainException("Síntese da reunião é obrigatória para encerramento.");

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var row = await conn.QueryFirstOrDefaultAsync<ReuniaoEncerrarRow>(new CommandDefinition("""
            SELECT r.id, r.planta_id, r.nivel, r.status, r.campo_timer_segundos
            FROM reuniao r INNER JOIN planta pl ON pl.id = r.planta_id
            WHERE r.id = @ReuniaoId AND pl.tenant_id = @TenantId;
            """, new { cmd.ReuniaoId, TenantId = tenantId }, tx, cancellationToken: ct))
            ?? throw new DomainException("Reunião não encontrada para este tenant.");

        if (row.status == "CONCLUIDA") throw new DomainException("Reunião já está concluída.");

        var nivel = NivelHierarquico.Criar(row.nivel);
        var aderencia = row.campo_timer_segundos <= 0 ? "NO_PRAZO"
            : row.campo_timer_segundos > nivel.TempoEsperadoSegundos + 300 ? "ESTOURO_CRITICO"
            : row.campo_timer_segundos > nivel.TempoEsperadoSegundos ? "ACIMA_DO_PREVISTO"
            : row.campo_timer_segundos < nivel.TempoEsperadoSegundos / 3 ? "MUITO_CURTA"
            : "NO_PRAZO";

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE reuniao
            SET status = 'CONCLUIDA', fim = NOW(), resumo_texto = @Resumo, calculado_at = NOW()
            WHERE id = @ReuniaoId;
            """, new { cmd.ReuniaoId, Resumo = cmd.ResumoTexto.Trim() }, tx, cancellationToken: ct));

        await auditOutbox.RegistrarAuditAsync(conn, tx, tenantId, actorId, "REUNIAO", cmd.ReuniaoId.ToString(), "CLOSE",
            new { row.status }, new { status = "CONCLUIDA", aderencia }, ct);
        await auditOutbox.PublicarOutboxAsync(conn, tx, nameof(ReuniaoEncerradaEvent),
            new { cmd.ReuniaoId, row.planta_id, row.nivel, row.campo_timer_segundos, aderencia }, ct);

        await tx.CommitAsync(ct);
        return aderencia;
    }

    public async Task<long> PactuarPlanoAcaoAsync(Guid tenantId, string actorId, PactuarPlanoAcaoCommand cmd, CancellationToken ct)
    {
        var plano = PlanoAcao.Pactuar(cmd.ReuniaoId, cmd.PlantaId, cmd.DonoId, cmd.Descricao, cmd.Prazo, DateOnly.FromDateTime(DateTime.UtcNow));

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        await GarantirPlantaPertenceAoTenantAsync(conn, tx, cmd.PlantaId, tenantId, ct);

        var id = await conn.ExecuteScalarAsync<long>(new CommandDefinition("""
            INSERT INTO plano_acao (reuniao_id, planta_id, dono_id, descricao, prazo, status, semaforo, concluido)
            VALUES (@ReuniaoId, @PlantaId, @DonoId, @Descricao, @Prazo, @Status, @Semaforo, @Concluido)
            RETURNING id;
            """,
            new { plano.ReuniaoId, plano.PlantaId, plano.DonoId, plano.Descricao, Prazo = plano.Prazo.ToDateTime(TimeOnly.MinValue), plano.Status, plano.Semaforo, plano.Concluido },
            tx, cancellationToken: ct));

        await auditOutbox.RegistrarAuditAsync(conn, tx, tenantId, actorId, "PLANO_ACAO", id.ToString(), "CREATE", null, plano, ct);
        await tx.CommitAsync(ct);
        return id;
    }

    public async Task ConcluirPlanoAcaoAsync(Guid tenantId, string actorId, long planoAcaoId, CancellationToken ct)
    {
        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var rows = await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE plano_acao pa
            SET status = 'CONCLUIDO', semaforo = 'VERDE', concluido = TRUE
            FROM planta pl
            WHERE pa.id = @Id AND pa.planta_id = pl.id AND pl.tenant_id = @TenantId;
            """, new { Id = planoAcaoId, TenantId = tenantId }, tx, cancellationToken: ct));

        if (rows == 0) throw new DomainException("Plano de ação não encontrado para este tenant.");

        await auditOutbox.RegistrarAuditAsync(conn, tx, tenantId, actorId, "PLANO_ACAO", planoAcaoId.ToString(), "CONCLUIR", null, new { concluido = true }, ct);
        await tx.CommitAsync(ct);
    }

    public async Task<TranscricaoResultadoDto> SalvarTranscricaoAsync(Guid tenantId, RegistrarTranscricaoCommand cmd, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(cmd.TextoOriginal))
            throw new DomainException("Texto da transcrição não pode ser vazio.");

        var destinos = cmd.IdiomasDestino is { Length: > 0 } ? cmd.IdiomasDestino : ["en-US", "es-ES"];
        var traducoes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var dest in destinos)
        {
            traducoes[dest] = await translationService.TraduzirAsync(cmd.TextoOriginal, cmd.IdiomaOrigem, dest, ct);
        }

        var sintese = translationService.GerarSinteseSugerida(cmd.TextoOriginal);

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var existe = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(1) FROM reuniao r INNER JOIN planta pl ON pl.id = r.planta_id
            WHERE r.id = @ReuniaoId AND pl.tenant_id = @TenantId;
            """, new { cmd.ReuniaoId, TenantId = tenantId }, tx, cancellationToken: ct));
        if (existe == 0) throw new DomainException("Reunião não encontrada para este tenant.");

        var id = await conn.ExecuteScalarAsync<long>(new CommandDefinition("""
            INSERT INTO reuniao_transcricao (reuniao_id, idioma_origem, texto_original, traducoes_json, sintese_sugerida, status)
            VALUES (@ReuniaoId, @IdiomaOrigem, @TextoOriginal, @Traducoes::jsonb, @Sintese, 'CONCLUIDA')
            RETURNING id;
            """,
            new { cmd.ReuniaoId, cmd.IdiomaOrigem, cmd.TextoOriginal, Traducoes = JsonSerializer.Serialize(traducoes), Sintese = sintese },
            tx, cancellationToken: ct));

        await auditOutbox.PublicarOutboxAsync(conn, tx, "ReuniaoTranscrita", new { TranscricaoId = id, cmd.ReuniaoId, cmd.IdiomaOrigem }, ct);
        await tx.CommitAsync(ct);

        return new TranscricaoResultadoDto(id, cmd.ReuniaoId, cmd.IdiomaOrigem, cmd.TextoOriginal, traducoes, sintese);
    }

    private static async Task GarantirPlantaPertenceAoTenantAsync(NpgsqlConnection conn, NpgsqlTransaction tx, int plantaId, Guid tenantId, CancellationToken ct)
    {
        var ok = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(1) FROM planta WHERE id = @PlantaId AND tenant_id = @TenantId AND ativa = TRUE;",
            new { PlantaId = plantaId, TenantId = tenantId }, tx, cancellationToken: ct));

        if (ok == 0) throw new DomainException("Planta não encontrada ou não pertence ao tenant autenticado.");
    }

    private sealed record PiapInfoRow(long id, int planta_id, string? status);
    private sealed record KpiInfoRow(long id, int planta_id, int indicador_id, double real, string? override_valor);
    private sealed record ReuniaoEncerrarRow(long id, int planta_id, string nivel, string? status, int campo_timer_segundos);
}
