namespace CrDigital.Domain.ValueObjects;

public enum SemaforoKpi
{
    Verde,
    Amarelo,
    Vermelho
}

public enum TendenciaKpi
{
    Melhora,
    Estavel,
    Queda
}

public static class CalculadoraIndicador
{
    /// <summary>
    /// Calcula o semáforo respeitando a direção do indicador:
    /// - OEE: maior é melhor (ex.: >= 85 Verde, >= 75 Amarelo, &lt; 75 Vermelho).
    /// - Delay / Speed Loss / Waste: menor é melhor (ex.: &lt;= limiteVerde Verde, &lt;= limiteAmarelo Amarelo, &gt; limiteAmarelo Vermelho).
    /// </summary>
    public static SemaforoKpi CalcularSemaforo(
        double valorEfetivo,
        double limiteVerde,
        double limiteAmarelo,
        bool maiorMelhor)
    {
        if (maiorMelhor)
        {
            if (valorEfetivo >= limiteVerde) return SemaforoKpi.Verde;
            return valorEfetivo >= limiteAmarelo ? SemaforoKpi.Amarelo : SemaforoKpi.Vermelho;
        }

        if (valorEfetivo <= limiteVerde) return SemaforoKpi.Verde;
        return valorEfetivo <= limiteAmarelo ? SemaforoKpi.Amarelo : SemaforoKpi.Vermelho;
    }

    public static string FormatarSemaforo(SemaforoKpi semaforo) => semaforo switch
    {
        SemaforoKpi.Verde => "VERDE",
        SemaforoKpi.Amarelo => "AMARELO",
        _ => "VERMELHO"
    };

    public static TendenciaKpi CalcularTendencia(IReadOnlyList<double> serieCronologica, bool maiorMelhor)
    {
        if (serieCronologica.Count < 2)
        {
            return TendenciaKpi.Estavel;
        }

        var diferenca = serieCronologica[^1] - serieCronologica[0];
        if (Math.Abs(diferenca) < 0.35)
        {
            return TendenciaKpi.Estavel;
        }

        if (maiorMelhor)
        {
            return diferenca > 0 ? TendenciaKpi.Melhora : TendenciaKpi.Queda;
        }

        return diferenca < 0 ? TendenciaKpi.Melhora : TendenciaKpi.Queda;
    }

    public static string FormatarTendencia(TendenciaKpi tendencia) => tendencia switch
    {
        TendenciaKpi.Melhora => "MELHORA",
        TendenciaKpi.Queda => "QUEDA",
        _ => "ESTAVEL"
    };
}
