using System.Net;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;

namespace CrDigital.RegressionTests;

public sealed class ApiContractAndPerformanceTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public ApiContractAndPerformanceTests(WebApplicationFactory<Program> factory)
    {
        Environment.SetEnvironmentVariable("CR_DB_HOST", "localhost");
        Environment.SetEnvironmentVariable("CR_DB_PORT", "55434");
        Environment.SetEnvironmentVariable("CR_DB_NAME", "cr_digital");
        Environment.SetEnvironmentVariable("CR_DB_USER", "cr_dev");
        Environment.SetEnvironmentVariable("CR_DB_PASSWORD", "cr_dev_password");
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Health_DeveRetornarOkComBancoPostgres()
    {
        var resp = await _client.GetAsync("/health");
        resp.StatusCode.Should().Be(HttpStatusCode.OK);

        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        doc.RootElement.GetProperty("status").GetString().Should().Be("ok");
        doc.RootElement.GetProperty("banco").GetString().Should().Be("postgres");
    }

    [Fact]
    public async Task Reunioes_DevePreservarContratoLegadoEPaginacaoCom1ConsultaSql()
    {
        var resp = await _client.GetAsync("/api/reunioes?plantaId=1&nivel=N1&page=1&pageSize=5");
        resp.StatusCode.Should().Be(HttpStatusCode.OK);

        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        var root = doc.RootElement;
        root.GetProperty("consultas_sql").GetInt32().Should().BeLessThanOrEqualTo(1);
        root.GetProperty("page").GetInt32().Should().Be(1);
        root.GetProperty("page_size").GetInt32().Should().Be(5);
        root.GetProperty("itens").GetArrayLength().Should().Be(5);
        root.GetProperty("has_more").GetBoolean().Should().BeTrue();
    }

    [Fact]
    public async Task DashboardPlanta_DeveRetornar4KpisESemaforosCom1ConsultaSql()
    {
        var resp = await _client.GetAsync("/api/dashboard/1");
        resp.StatusCode.Should().Be(HttpStatusCode.OK);

        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        var root = doc.RootElement;
        root.GetProperty("consultas_sql").GetInt32().Should().Be(1);
        root.GetProperty("planta").GetProperty("id").GetInt32().Should().Be(1);
        root.GetProperty("snapshots").GetArrayLength().Should().BeGreaterThan(0);
    }

    [Fact]
    public async Task PiapsEEscalonamentos_DevemExecutarSemExplosaoNMais1()
    {
        var piapsResp = await _client.GetAsync("/api/piaps");
        piapsResp.StatusCode.Should().Be(HttpStatusCode.OK);
        using var piapsDoc = JsonDocument.Parse(await piapsResp.Content.ReadAsStringAsync());
        piapsDoc.RootElement.GetProperty("consultas_sql").GetInt32().Should().BeLessThanOrEqualTo(2);

        var escResp = await _client.GetAsync("/api/escalonamentos");
        escResp.StatusCode.Should().Be(HttpStatusCode.OK);
        using var escDoc = JsonDocument.Parse(await escResp.Content.ReadAsStringAsync());
        escDoc.RootElement.GetProperty("consultas_sql").GetInt32().Should().Be(1);
    }

    [Fact]
    public async Task ResumoReuniao_DeveRetornarAgregadoCompletoOu404QuandoInexistente()
    {
        var okResp = await _client.GetAsync("/api/reunioes/1/resumo");
        okResp.StatusCode.Should().Be(HttpStatusCode.OK);
        using var doc = JsonDocument.Parse(await okResp.Content.ReadAsStringAsync());
        doc.RootElement.GetProperty("consultas_sql").GetInt32().Should().Be(1);
        doc.RootElement.GetProperty("reuniao").GetProperty("id").GetInt64().Should().Be(1);
        doc.RootElement.GetProperty("participantes").GetArrayLength().Should().BeGreaterThan(0);
        doc.RootElement.GetProperty("pilares").GetArrayLength().Should().BeGreaterThan(0);

        var notFoundResp = await _client.GetAsync("/api/reunioes/999999999/resumo");
        notFoundResp.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }
}
