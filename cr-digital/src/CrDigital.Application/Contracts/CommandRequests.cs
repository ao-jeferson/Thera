namespace CrDigital.Application.Contracts;

public sealed record AbrirReuniaoRequest(int PlantaId, string Nivel, DateOnly DataReuniao, int[]? ParticipantesIds = null);
public sealed record RegistrarTempoPilarRequest(int TimerSegundos, string? Observacao);
public sealed record EncerrarReuniaoRequest(string ResumoTexto);
public sealed record RegistrarTranscricaoRequest(string? IdiomaOrigem, string TextoOriginal, string[]? IdiomasDestino);
public sealed record PactuarPlanoAcaoRequest(long ReuniaoId, int PlantaId, int DonoId, string Descricao, DateOnly Prazo);
public sealed record RegistrarPiapRequest(
    int PlantaId,
    long ReuniaoId,
    int CriadoPorId,
    string Problema,
    string Impacto,
    string AcaoImediata,
    bool Top3,
    bool GoAndSee,
    bool SuporteSolicitado);
public sealed record EscalonarPiapRequest(string NivelOrigem, string NivelDestino, string Motivo);
public sealed record OverrideKpiRequest(double NovoValor, string Justificativa);
public sealed record VincularSalaRequest(long ReuniaoId, string Titulo);
