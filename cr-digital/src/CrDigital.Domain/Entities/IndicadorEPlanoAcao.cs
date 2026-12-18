using CrDigital.Domain.Common;
using CrDigital.Domain.ValueObjects;

namespace CrDigital.Domain.Entities;

public sealed record KpiOverrideAplicadoEvent(
    long IndicadorValorId,
    int PlantaId,
    int IndicadorId,
    double ValorOriginal,
    double ValorOverride,
    string Justificativa,
    DateTimeOffset OccurredAt) : IDomainEvent;

public sealed class IndicadorValor : AggregateRoot
{
    public long Id { get; private set; }
    public int PlantaId { get; private set; }
    public long ReuniaoId { get; private set; }
    public int IndicadorId { get; private set; }
    public DateOnly Periodo { get; private set; }
    public double Real { get; private set; }
    public double Acumulado { get; private set; }
    public double? OverrideValor { get; private set; }
    public string Origem { get; private set; } = "TELEMETRIA";
    public string? JustificativaOverride { get; private set; }

    private IndicadorValor() { }

    public static IndicadorValor Criar(int plantaId, long reuniaoId, int indicadorId, DateOnly periodo, double real, double acumulado, string origem = "TELEMETRIA")
    {
        if (plantaId <= 0 || indicadorId <= 0)
            throw new DomainException("Planta e indicador são obrigatórios.");

        return new IndicadorValor
        {
            PlantaId = plantaId,
            ReuniaoId = reuniaoId,
            IndicadorId = indicadorId,
            Periodo = periodo,
            Real = real,
            Acumulado = acumulado,
            Origem = string.IsNullOrWhiteSpace(origem) ? "TELEMETRIA" : origem.Trim().ToUpperInvariant()
        };
    }

    public double ObterValorEfetivo() => OverrideValor ?? Real;

    public void AplicarOverride(double novoValor, string justificativa)
    {
        if (string.IsNullOrWhiteSpace(justificativa) || justificativa.Trim().Length < 5)
            throw new DomainException("Override de contingência exige justificativa registrada (mínimo 5 caracteres).");

        OverrideValor = novoValor;
        JustificativaOverride = justificativa.Trim();
        Origem = "OVERRIDE";

        AddDomainEvent(new KpiOverrideAplicadoEvent(Id, PlantaId, IndicadorId, Real, novoValor, JustificativaOverride, DateTimeOffset.UtcNow));
    }

    public SemaforoKpi AvaliarSemaforo(double limiteVerde, double limiteAmarelo, bool maiorMelhor) =>
        CalculadoraIndicador.CalcularSemaforo(ObterValorEfetivo(), limiteVerde, limiteAmarelo, maiorMelhor);
}

public sealed class PlanoAcao : AggregateRoot
{
    public long Id { get; private set; }
    public long ReuniaoId { get; private set; }
    public int PlantaId { get; private set; }
    public int DonoId { get; private set; }
    public string Descricao { get; private set; } = string.Empty;
    public DateOnly Prazo { get; private set; }
    public string Status { get; private set; } = "NAO_INICIADO";
    public string Semaforo { get; private set; } = "NO_PRAZO";
    public bool Concluido { get; private set; }

    private PlanoAcao() { }

    public static PlanoAcao Pactuar(long reuniaoId, int plantaId, int donoId, string descricao, DateOnly prazo, DateOnly dataReferencia)
    {
        if (donoId <= 0) throw new DomainException("Plano de ação exige um dono nominal.");
        if (string.IsNullOrWhiteSpace(descricao)) throw new DomainException("Descrição da contramedida é obrigatória.");
        if (prazo < dataReferencia) throw new DomainException("Prazo inicial do plano de ação não pode ser retroativo.");

        return new PlanoAcao
        {
            ReuniaoId = reuniaoId,
            PlantaId = plantaId,
            DonoId = donoId,
            Descricao = descricao.Trim(),
            Prazo = prazo,
            Status = "NAO_INICIADO",
            Semaforo = "VERDE",
            Concluido = false
        };
    }

    public void AtualizarSemaforoPorData(DateOnly hoje)
    {
        if (Concluido || Status == "CANCELADO")
        {
            Semaforo = "VERDE";
            return;
        }

        if (hoje > Prazo) Semaforo = "VERMELHO";
        else if (Prazo.DayNumber - hoje.DayNumber <= 2) Semaforo = "AMARELO";
        else Semaforo = "VERDE";
    }

    public void Concluir()
    {
        Concluido = true;
        Status = "CONCLUIDO";
        Semaforo = "VERDE";
    }
}
