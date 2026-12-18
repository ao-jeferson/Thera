using CrDigital.Domain.Common;
using CrDigital.Domain.Entities;
using CrDigital.Domain.ValueObjects;
using FluentAssertions;

namespace CrDigital.UnitTests.Domain;

public sealed class ReuniaoEPiapTests
{
    [Fact]
    public void Reuniao_DeveSomarPilaresClassificarAderenciaEGenerateEventAoEncerrar()
    {
        var inicio = new DateTime(2026, 12, 17, 8, 0, 0, DateTimeKind.Utc);
        var reuniao = Reuniao.Abrir(1, NivelHierarquico.Criar("N1"), new DateOnly(2026, 12, 17), inicio);

        reuniao.RegistrarPresenca(10, true, "Facilitador");
        reuniao.RegistrarTempoPilar(1, 300, "Segurança OK");
        reuniao.RegistrarTempoPilar(2, 250, "Qualidade OK");

        reuniao.CampoTimerSegundos.Should().Be(550);
        reuniao.ClassificarAderenciaTempo().Should().Be("NO_PRAZO");

        reuniao.RegistrarTempoPilar(3, 400, "Estouro de entrega");
        reuniao.ClassificarAderenciaTempo().Should().Be("ESTOURO_CRITICO");

        reuniao.Encerrar(inicio.AddMinutes(16), "Síntese concluída.");
        reuniao.Status.Should().Be("CONCLUIDA");
        reuniao.DomainEvents.Should().ContainSingle(e => e is ReuniaoEncerradaEvent);
    }

    [Fact]
    public void Piap_DevePermitirEscalonamentoAscendenteERejeitarDescendente()
    {
        var piap = Piap.Registrar(1, 100, 5, "Parada linha 2", "Perda 40 u/h", "Reset inversor", true, true, false);

        var esc = piap.Escalonar(NivelHierarquico.Criar("N1"), NivelHierarquico.Criar("N2"), "Necessita engenharia", null);
        esc.NivelDestino.Codigo.Should().Be("N2");
        piap.Status.Should().Be("ESCALONADO");
        piap.DomainEvents.Should().ContainSingle(e => e is PiapEscalonadoEvent);

        var actInvalido = () => piap.Escalonar(NivelHierarquico.Criar("N3"), NivelHierarquico.Criar("N2"), "Descida", null);
        actInvalido.Should().Throw<DomainException>();
    }

    [Fact]
    public void IndicadorValor_OverrideDevePreservarValorOriginalEExigirJustificativa()
    {
        var kpi = IndicadorValor.Criar(1, 10, 4, new DateOnly(2026, 12, 17), 72.0, 74.5);

        var actSemJustificativa = () => kpi.AplicarOverride(86.0, "ok");
        actSemJustificativa.Should().Throw<DomainException>();

        kpi.AplicarOverride(86.0, "Falha de sensor na linha B confirmada pelo CLP");
        kpi.Real.Should().Be(72.0);
        kpi.ObterValorEfetivo().Should().Be(86.0);
        kpi.Origem.Should().Be("OVERRIDE");
        kpi.AvaliarSemaforo(85.0, 75.0, maiorMelhor: true).Should().Be(SemaforoKpi.Verde);
    }

    [Fact]
    public void PlanoAcao_DeveCalcularSemaforoPorPrazo()
    {
        var hoje = new DateOnly(2026, 12, 17);
        var plano = PlanoAcao.Pactuar(1, 1, 7, "Substituir rolamento", hoje.AddDays(2), hoje);

        plano.AtualizarSemaforoPorData(hoje);
        plano.Semaforo.Should().Be("AMARELO");

        plano.AtualizarSemaforoPorData(hoje.AddDays(3));
        plano.Semaforo.Should().Be("VERMELHO");

        plano.Concluir();
        plano.Semaforo.Should().Be("VERDE");
    }
}
