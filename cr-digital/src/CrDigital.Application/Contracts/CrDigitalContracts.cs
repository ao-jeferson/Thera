using System.Text.Json.Serialization;

namespace CrDigital.Application.Contracts;

public sealed record HealthResponse(
    [property: JsonPropertyName("status")] string Status,
    [property: JsonPropertyName("servico")] string Servico,
    [property: JsonPropertyName("banco")] string Banco,
    [property: JsonPropertyName("timestamp_utc")] string TimestampUtc);

public sealed record PagedQuery(int Page = 1, int PageSize = 12)
{
    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => Math.Clamp(PageSize, 1, 100);
    public int Offset => (NormalizedPage - 1) * NormalizedPageSize;
}

public sealed record ReuniaoItemDto(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("planta_id")] int PlantaId,
    [property: JsonPropertyName("planta_nome")] string PlantaNome,
    [property: JsonPropertyName("nivel")] string Nivel,
    [property: JsonPropertyName("data_reuniao")] string DataReuniao,
    [property: JsonPropertyName("dia_semana")] string DiaSemana,
    [property: JsonPropertyName("inicio")] string Inicio,
    [property: JsonPropertyName("fim")] string Fim,
    [property: JsonPropertyName("status")] string Status,
    [property: JsonPropertyName("campo_timer_segundos")] int CampoTimerSegundos,
    [property: JsonPropertyName("resumo_texto")] string? ResumoTexto,
    [property: JsonPropertyName("total_participantes")] int TotalParticipantes,
    [property: JsonPropertyName("total_presentes")] int TotalPresentes,
    [property: JsonPropertyName("total_piaps")] int TotalPiaps,
    [property: JsonPropertyName("total_planos_abertos")] int TotalPlanosAbertos);

public sealed record ListaReunioesResponse(
    [property: JsonPropertyName("total")] int Total,
    [property: JsonPropertyName("total_registros")] long TotalRegistros,
    [property: JsonPropertyName("page")] int Page,
    [property: JsonPropertyName("page_size")] int PageSize,
    [property: JsonPropertyName("has_more")] bool HasMore,
    [property: JsonPropertyName("tempo_ms")] long TempoMs,
    [property: JsonPropertyName("consultas_sql")] int ConsultasSql,
    [property: JsonPropertyName("itens")] IReadOnlyList<ReuniaoItemDto> Itens);

public sealed record PlantaResumoDto(
    [property: JsonPropertyName("id")] int Id,
    [property: JsonPropertyName("nome")] string Nome,
    [property: JsonPropertyName("codigo")] string Codigo);

public sealed record KpiDetalheDto(
    [property: JsonPropertyName("indicador_id")] int IndicadorId,
    [property: JsonPropertyName("nome")] string Nome,
    [property: JsonPropertyName("unidade")] string Unidade,
    [property: JsonPropertyName("real")] double Real,
    [property: JsonPropertyName("acumulado")] double Acumulado,
    [property: JsonPropertyName("override_valor")] double? OverrideValor,
    [property: JsonPropertyName("valor_efetivo")] double ValorEfetivo,
    [property: JsonPropertyName("meta")] double Meta,
    [property: JsonPropertyName("tipo_periodo")] string? TipoPeriodo,
    [property: JsonPropertyName("origem")] string Origem,
    [property: JsonPropertyName("semaforo")] string Semaforo);

public sealed record DashboardSnapshotDto(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("planta_id")] int PlantaId,
    [property: JsonPropertyName("periodo")] string Periodo,
    [property: JsonPropertyName("delay")] double Delay,
    [property: JsonPropertyName("speed_loss")] double SpeedLoss,
    [property: JsonPropertyName("waste")] double Waste,
    [property: JsonPropertyName("oee")] double Oee,
    [property: JsonPropertyName("tendencia")] string Tendencia,
    [property: JsonPropertyName("recalculado")] bool Recalculado,
    [property: JsonPropertyName("kpis")] IReadOnlyList<KpiDetalheDto> Kpis);

public sealed record DashboardPlantaResponse(
    [property: JsonPropertyName("planta")] PlantaResumoDto Planta,
    [property: JsonPropertyName("tempo_ms")] long TempoMs,
    [property: JsonPropertyName("consultas_sql")] int ConsultasSql,
    [property: JsonPropertyName("snapshots")] IReadOnlyList<DashboardSnapshotDto> Snapshots);

public sealed record PessoaResumoDto(
    [property: JsonPropertyName("id")] int Id,
    [property: JsonPropertyName("nome")] string Nome,
    [property: JsonPropertyName("email")] string? Email,
    [property: JsonPropertyName("cargo")] string? Cargo,
    [property: JsonPropertyName("planta_id")] int PlantaId);

public sealed record EscalonamentoSimplesDto(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("nivel_origem")] string NivelOrigem,
    [property: JsonPropertyName("nivel_destino")] string NivelDestino,
    [property: JsonPropertyName("campo_escalonado_id")] long? CampoEscalonadoId,
    [property: JsonPropertyName("motivo")] string? Motivo,
    [property: JsonPropertyName("criado_em")] string CriadoEm);

public sealed record ComentarioDto(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("autor")] string Autor,
    [property: JsonPropertyName("texto")] string? Texto,
    [property: JsonPropertyName("criado_em")] string CriadoEm);

public sealed record PiapItemDto(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("planta_id")] int PlantaId,
    [property: JsonPropertyName("reuniao_id")] long ReuniaoId,
    [property: JsonPropertyName("criado_por")] PessoaResumoDto? CriadoPor,
    [property: JsonPropertyName("problema")] string? Problema,
    [property: JsonPropertyName("impacto")] string? Impacto,
    [property: JsonPropertyName("acao_imediata")] string? AcaoImediata,
    [property: JsonPropertyName("top3")] bool Top3,
    [property: JsonPropertyName("go_and_see")] bool GoAndSee,
    [property: JsonPropertyName("suporte_solicitado")] bool SuporteSolicitado,
    [property: JsonPropertyName("status")] string? Status,
    [property: JsonPropertyName("criado_em")] string CriadoEm,
    [property: JsonPropertyName("escalonamentos")] IReadOnlyList<EscalonamentoSimplesDto> Escalonamentos,
    [property: JsonPropertyName("comentarios")] IReadOnlyList<ComentarioDto> Comentarios);

public sealed record ListaPiapsResponse(
    [property: JsonPropertyName("total")] int Total,
    [property: JsonPropertyName("total_registros")] long TotalRegistros,
    [property: JsonPropertyName("page")] int Page,
    [property: JsonPropertyName("page_size")] int PageSize,
    [property: JsonPropertyName("has_more")] bool HasMore,
    [property: JsonPropertyName("tempo_ms")] long TempoMs,
    [property: JsonPropertyName("consultas_sql")] int ConsultasSql,
    [property: JsonPropertyName("itens")] IReadOnlyList<PiapItemDto> Itens);

public sealed record EscalonamentoAnteriorDto(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("nivel_origem")] string NivelOrigem,
    [property: JsonPropertyName("nivel_destino")] string NivelDestino);

public sealed record PiapResumoDto(
    [property: JsonPropertyName("problema")] string? Problema,
    [property: JsonPropertyName("status")] string? Status,
    [property: JsonPropertyName("planta_id")] int PlantaId);

public sealed record EscalonamentoItemDto(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("piap_id")] long PiapId,
    [property: JsonPropertyName("nivel_origem")] string NivelOrigem,
    [property: JsonPropertyName("nivel_destino")] string NivelDestino,
    [property: JsonPropertyName("campo_escalonado_id")] long? CampoEscalonadoId,
    [property: JsonPropertyName("escalonamento_anterior")] EscalonamentoAnteriorDto? EscalonamentoAnterior,
    [property: JsonPropertyName("motivo")] string? Motivo,
    [property: JsonPropertyName("criado_em")] string CriadoEm,
    [property: JsonPropertyName("piap_resumo")] PiapResumoDto? PiapResumo);

public sealed record ListaEscalonamentosResponse(
    [property: JsonPropertyName("total")] int Total,
    [property: JsonPropertyName("total_registros")] long TotalRegistros,
    [property: JsonPropertyName("page")] int Page,
    [property: JsonPropertyName("page_size")] int PageSize,
    [property: JsonPropertyName("has_more")] bool HasMore,
    [property: JsonPropertyName("tempo_ms")] long TempoMs,
    [property: JsonPropertyName("consultas_sql")] int ConsultasSql,
    [property: JsonPropertyName("itens")] IReadOnlyList<EscalonamentoItemDto> Itens);

public sealed record ParticipanteResumoDto(
    [property: JsonPropertyName("pessoa_id")] int PessoaId,
    [property: JsonPropertyName("nome")] string Nome,
    [property: JsonPropertyName("cargo")] string? Cargo,
    [property: JsonPropertyName("presente")] bool Presente,
    [property: JsonPropertyName("papel")] string? Papel);

public sealed record PilarResumoDto(
    [property: JsonPropertyName("pilar_id")] int PilarId,
    [property: JsonPropertyName("descricao")] string Descricao,
    [property: JsonPropertyName("ordem")] int Ordem,
    [property: JsonPropertyName("timer_segundos")] int TimerSegundos,
    [property: JsonPropertyName("observacao")] string? Observacao);

public sealed record PlanoAcaoResumoDto(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("dono")] string Dono,
    [property: JsonPropertyName("descricao")] string? Descricao,
    [property: JsonPropertyName("prazo")] string Prazo,
    [property: JsonPropertyName("status")] string? Status,
    [property: JsonPropertyName("semaforo")] string? Semaforo,
    [property: JsonPropertyName("concluido")] bool Concluido,
    [property: JsonPropertyName("comentarios")] IReadOnlyList<ComentarioDto> Comentarios);

public sealed record ReuniaoResumoCabecalhoDto(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("planta_id")] int PlantaId,
    [property: JsonPropertyName("planta_nome")] string PlantaNome,
    [property: JsonPropertyName("nivel")] string Nivel,
    [property: JsonPropertyName("data_reuniao")] string DataReuniao,
    [property: JsonPropertyName("dia_semana")] string DiaSemana,
    [property: JsonPropertyName("inicio")] string Inicio,
    [property: JsonPropertyName("fim")] string Fim,
    [property: JsonPropertyName("status")] string Status,
    [property: JsonPropertyName("campo_timer_segundos")] int CampoTimerSegundos,
    [property: JsonPropertyName("resumo_texto")] string? ResumoTexto);

public sealed record ReuniaoResumoResponse(
    [property: JsonPropertyName("tempo_ms")] long TempoMs,
    [property: JsonPropertyName("consultas_sql")] int ConsultasSql,
    [property: JsonPropertyName("reuniao")] ReuniaoResumoCabecalhoDto Reuniao,
    [property: JsonPropertyName("tempo_total_pilares_segundos")] int TempoTotalPilaresSegundos,
    [property: JsonPropertyName("participantes")] IReadOnlyList<ParticipanteResumoDto> Participantes,
    [property: JsonPropertyName("pilares")] IReadOnlyList<PilarResumoDto> Pilares,
    [property: JsonPropertyName("indicadores")] IReadOnlyList<KpiDetalheDto> Indicadores,
    [property: JsonPropertyName("planos_acao")] IReadOnlyList<PlanoAcaoResumoDto> PlanosAcao,
    [property: JsonPropertyName("piaps")] IReadOnlyList<PiapItemDto> Piaps,
    [property: JsonPropertyName("comentarios")] IReadOnlyList<ComentarioDto> Comentarios);
