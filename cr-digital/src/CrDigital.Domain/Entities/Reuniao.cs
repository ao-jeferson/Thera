using CrDigital.Domain.Common;
using CrDigital.Domain.ValueObjects;

namespace CrDigital.Domain.Entities;

public sealed record ReuniaoEncerradaEvent(long ReuniaoId, int PlantaId, string Nivel, int TempoTotalSegundos, DateTimeOffset OccurredAt) : IDomainEvent;

public sealed class Reuniao : AggregateRoot
{
    private readonly List<ParticipanteReuniao> _participantes = [];
    private readonly List<PilarCronometrado> _pilares = [];

    public long Id { get; private set; }
    public int PlantaId { get; private set; }
    public NivelHierarquico Nivel { get; private set; }
    public DateOnly DataReuniao { get; private set; }
    public DateTime? Inicio { get; private set; }
    public DateTime? Fim { get; private set; }
    public string Status { get; private set; } = "ABERTA";
    public int CampoTimerSegundos { get; private set; }
    public string? ResumoTexto { get; private set; }

    public IReadOnlyCollection<ParticipanteReuniao> Participantes => _participantes.AsReadOnly();
    public IReadOnlyCollection<PilarCronometrado> Pilares => _pilares.AsReadOnly();

    private Reuniao() { }

    public static Reuniao Abrir(int plantaId, NivelHierarquico nivel, DateOnly dataReuniao, DateTime inicio)
    {
        if (plantaId <= 0) throw new DomainException("Planta inválida para abertura de reunião.");

        return new Reuniao
        {
            PlantaId = plantaId,
            Nivel = nivel,
            DataReuniao = dataReuniao,
            Inicio = inicio,
            Status = "EM_ANDAMENTO"
        };
    }

    public void RegistrarPresenca(int pessoaId, bool presente, string papel)
    {
        if (pessoaId <= 0) throw new DomainException("Pessoa inválida.");
        if (string.IsNullOrWhiteSpace(papel)) throw new DomainException("Papel do participante é obrigatório.");

        var existente = _participantes.Find(p => p.PessoaId == pessoaId);
        if (existente is not null)
        {
            existente.AtualizarPresenca(presente, papel.Trim());
            return;
        }

        _participantes.Add(new ParticipanteReuniao(pessoaId, presente, papel.Trim()));
    }

    public void RegistrarTempoPilar(int pilarId, int timerSegundos, string? observacao)
    {
        if (pilarId <= 0) throw new DomainException("Pilar inválido.");
        if (timerSegundos < 0) throw new DomainException("Tempo do cronômetro não pode ser negativo.");

        var existente = _pilares.Find(p => p.PilarId == pilarId);
        if (existente is not null)
        {
            existente.Atualizar(timerSegundos, observacao);
        }
        else
        {
            _pilares.Add(new PilarCronometrado(pilarId, timerSegundos, observacao));
        }

        CampoTimerSegundos = _pilares.Sum(p => p.TimerSegundos);
    }

    public string ClassificarAderenciaTempo()
    {
        if (CampoTimerSegundos <= 0) return "NO_PRAZO";

        var esperado = Nivel.TempoEsperadoSegundos;
        if (CampoTimerSegundos > esperado + 300) return "ESTOURO_CRITICO";
        if (CampoTimerSegundos > esperado) return "ACIMA_DO_PREVISTO";
        if (CampoTimerSegundos < esperado / 3) return "MUITO_CURTA";
        return "NO_PRAZO";
    }

    public void Encerrar(DateTime fim, string resumoTexto)
    {
        if (Status == "CONCLUIDA") throw new DomainException("Reunião já está concluída.");
        if (Inicio.HasValue && fim < Inicio.Value) throw new DomainException("Horário de término não pode ser anterior ao início.");
        if (string.IsNullOrWhiteSpace(resumoTexto)) throw new DomainException("Síntese da reunião é obrigatória para encerramento.");

        Fim = fim;
        ResumoTexto = resumoTexto.Trim();
        Status = "CONCLUIDA";

        AddDomainEvent(new ReuniaoEncerradaEvent(Id, PlantaId, Nivel.Codigo, CampoTimerSegundos, DateTimeOffset.UtcNow));
    }
}

public sealed class ParticipanteReuniao(int pessoaId, bool presente, string papel)
{
    public int PessoaId { get; } = pessoaId;
    public bool Presente { get; private set; } = presente;
    public string Papel { get; private set; } = papel;

    public void AtualizarPresenca(bool presente, string papel)
    {
        Presente = presente;
        Papel = papel;
    }
}

public sealed class PilarCronometrado(int pilarId, int timerSegundos, string? observacao)
{
    public int PilarId { get; } = pilarId;
    public int TimerSegundos { get; private set; } = timerSegundos;
    public string? Observacao { get; private set; } = observacao;

    public void Atualizar(int timerSegundos, string? observacao)
    {
        TimerSegundos = timerSegundos;
        Observacao = observacao;
    }
}
