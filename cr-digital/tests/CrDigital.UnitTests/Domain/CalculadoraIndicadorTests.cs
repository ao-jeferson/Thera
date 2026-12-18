using CrDigital.Domain.ValueObjects;
using FluentAssertions;

namespace CrDigital.UnitTests.Domain;

public sealed class CalculadoraIndicadorTests
{
    [Theory]
    [InlineData(88.0, 85.0, 75.0, true, SemaforoKpi.Verde)]
    [InlineData(80.0, 85.0, 75.0, true, SemaforoKpi.Amarelo)]
    [InlineData(70.0, 85.0, 75.0, true, SemaforoKpi.Vermelho)]
    [InlineData(3.5, 4.0, 8.0, false, SemaforoKpi.Verde)]
    [InlineData(6.0, 4.0, 8.0, false, SemaforoKpi.Amarelo)]
    [InlineData(9.2, 4.0, 8.0, false, SemaforoKpi.Vermelho)]
    public void CalcularSemaforo_DeveRespeitarDirecaoDoIndicador(
        double valor, double verde, double amarelo, bool maiorMelhor, SemaforoKpi esperado)
    {
        var resultado = CalculadoraIndicador.CalcularSemaforo(valor, verde, amarelo, maiorMelhor);

        resultado.Should().Be(esperado);
    }

    [Fact]
    public void CalcularTendencia_DeveIdentificarMelhoraEQuedaPorDirecao()
    {
        CalculadoraIndicador.CalcularTendencia([78.0, 82.5], maiorMelhor: true).Should().Be(TendenciaKpi.Melhora);
        CalculadoraIndicador.CalcularTendencia([9.0, 5.5], maiorMelhor: false).Should().Be(TendenciaKpi.Melhora);
        CalculadoraIndicador.CalcularTendencia([5.0, 8.0], maiorMelhor: false).Should().Be(TendenciaKpi.Queda);
        CalculadoraIndicador.CalcularTendencia([85.0, 85.1], maiorMelhor: true).Should().Be(TendenciaKpi.Estavel);
    }
}
