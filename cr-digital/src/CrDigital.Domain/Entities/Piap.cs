using CrDigital.Domain.Common;
using CrDigital.Domain.ValueObjects;

namespace CrDigital.Domain.Entities;

public sealed record PiapEscalonadoEvent(
    long PiapId,
    int PlantaId,
    string NivelOrigem,
    string NivelDestino,
    string Motivo,
    DateTimeOffset OccurredAt) : IDomainEvent;

public sealed class Piap : AggregateRoot
{
    private static readonly HashSet<string> StatusEncerrados = new(StringComparer.OrdinalIgnoreCase)
    {
        "CONCLUIDO", "FECHADO", "RESOLVIDO"
    };

    private readonly List<Escalonamento> _escalonamentos = [];

    public long Id { get; private set; }
    public int PlantaId { get; private set; }
    public long ReuniaoId { get; private set; }
    public int CriadoPorId { get; private set; }
    public string Problema { get; private set; } = string.Empty;
    public string Impacto { get; private set; } = string.Empty;
    public string AcaoImediata { get; private set; } = string.Empty;
    public bool Top3 { get; private set; }
    public bool GoAndSee { get; private set; }
    public bool SuporteSolicitado { get; private set; }
    public string Status { get; private set; } = "ABERTO";
    public DateTime CriadoEm { get; private set; }

    public IReadOnlyCollection<Escalonamento> Escalonamentos => _escalonamentos.AsReadOnly();

    private Piap() { }

    public static Piap Registrar(
        int plantaId,
        long reuniaoId,
        int criadoPorId,
        string problema,
        string impacto,
        string acaoImediata,
        bool top3,
        bool goAndSee,
        bool suporteSolicitado)
    {
        if (plantaId <= 0 || reuniaoId <= 0 || criadoPorId <= 0)
            throw new DomainException("Planta, reunião e autor são obrigatórios para registrar PIAP.");
        if (string.IsNullOrWhiteSpace(problema))
            throw new DomainException("Descrição do problema é obrigatória.");
        if (string.IsNullOrWhiteSpace(impacto))
            throw new DomainException("Impacto operacional é obrigatório.");
        if (string.IsNullOrWhiteSpace(acaoImediata))
            throw new DomainException("Ação imediata de contenção é obrigatória.");

        return new Piap
        {
            PlantaId = plantaId,
            ReuniaoId = reuniaoId,
            CriadoPorId = criadoPorId,
            Problema = problema.Trim(),
            Impacto = impacto.Trim(),
            AcaoImediata = acaoImediata.Trim(),
            Top3 = top3,
            GoAndSee = goAndSee,
            SuporteSolicitado = suporteSolicitado,
            Status = "ABERTO",
            CriadoEm = DateTime.UtcNow
        };
    }

    public Escalonamento Escalonar(NivelHierarquico origem, NivelHierarquico destino, string motivo, long? escalonamentoAnteriorId)
    {
        if (StatusEncerrados.Contains(Status))
            throw new DomainException("Não é possível escalonar um PIAP já encerrado.");
        if (!origem.PodeEscalonarPara(destino))
            throw new DomainException($"Escalonamento inválido: destino ({destino}) deve ser superior à origem ({origem}).");
        if (string.IsNullOrWhiteSpace(motivo))
            throw new DomainException("Justificativa formal do escalonamento é obrigatória.");

        var esc = new Escalonamento(Id, origem, destino, escalonamentoAnteriorId, motivo.Trim(), DateTime.UtcNow);
        _escalonamentos.Add(esc);
        Status = "ESCALONADO";

        AddDomainEvent(new PiapEscalonadoEvent(Id, PlantaId, origem.Codigo, destino.Codigo, esc.Motivo, DateTimeOffset.UtcNow));
        return esc;
    }
}

public sealed class Escalonamento(
    long piapId,
    NivelHierarquico nivelOrigem,
    NivelHierarquico nivelDestino,
    long? campoEscalonadoId,
    string motivo,
    DateTime criadoEm)
{
    public long Id { get; private set; }
    public long PiapId { get; } = piapId;
    public NivelHierarquico NivelOrigem { get; } = nivelOrigem;
    public NivelHierarquico NivelDestino { get; } = nivelDestino;
    public long? CampoEscalonadoId { get; } = campoEscalonadoId;
    public string Motivo { get; } = motivo;
    public DateTime CriadoEm { get; } = criadoEm;
}
