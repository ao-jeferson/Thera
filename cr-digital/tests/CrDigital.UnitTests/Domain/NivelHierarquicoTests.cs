using CrDigital.Domain.Common;
using CrDigital.Domain.ValueObjects;
using FluentAssertions;

namespace CrDigital.UnitTests.Domain;

public sealed class NivelHierarquicoTests
{
    [Theory]
    [InlineData("N1", 1, 600)]
    [InlineData("n2", 2, 900)]
    [InlineData("N3", 3, 1200)]
    [InlineData("N4", 4, 1800)]
    [InlineData("N5", 5, 2400)]
    public void Criar_DeveNormalizarNivelETempoEsperado(string entrada, int ordemEsperada, int tempoEsperado)
    {
        var nivel = NivelHierarquico.Criar(entrada);

        nivel.Codigo.Should().Be(entrada.ToUpperInvariant());
        nivel.Ordem.Should().Be(ordemEsperada);
        nivel.TempoEsperadoSegundos.Should().Be(tempoEsperado);
    }

    [Theory]
    [InlineData("")]
    [InlineData("N0")]
    [InlineData("N6")]
    [InlineData("DIRETORIA")]
    public void Criar_ComNivelInvalido_DeveLancarDomainException(string entrada)
    {
        var act = () => NivelHierarquico.Criar(entrada);

        act.Should().Throw<DomainException>();
    }

    [Fact]
    public void PodeEscalonarPara_DevePermitirApenasNiveisSuperiores()
    {
        var n1 = NivelHierarquico.Criar("N1");
        var n2 = NivelHierarquico.Criar("N2");
        var n5 = NivelHierarquico.Criar("N5");

        n1.PodeEscalonarPara(n2).Should().BeTrue();
        n1.PodeEscalonarPara(n5).Should().BeTrue();
        n2.PodeEscalonarPara(n2).Should().BeFalse();
        n5.PodeEscalonarPara(n1).Should().BeFalse();
    }
}
