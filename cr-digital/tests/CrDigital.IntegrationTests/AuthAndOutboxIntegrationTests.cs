using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using OtpNet;

namespace CrDigital.IntegrationTests;

public sealed class AuthAndOutboxIntegrationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public AuthAndOutboxIntegrationTests(WebApplicationFactory<Program> factory)
    {
        Environment.SetEnvironmentVariable("CR_DB_HOST", "localhost");
        Environment.SetEnvironmentVariable("CR_DB_PORT", "55434");
        Environment.SetEnvironmentVariable("CR_DB_NAME", "cr_digital");
        Environment.SetEnvironmentVariable("CR_DB_USER", "cr_dev");
        Environment.SetEnvironmentVariable("CR_DB_PASSWORD", "cr_dev_password");
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task FluxoCompleto_Registro_2FA_SsoJit_RbacNiveis_EOutbox()
    {
        var emailN1 = $"operador.{Guid.NewGuid():N}@planta.local";

        // 1. Registro local nível N1
        var regResp = await _client.PostAsJsonAsync("/api/v1/auth/register", new
        {
            nome = "Operador Turno A",
            email = emailN1,
            password = "SenhaForte@2026",
            plantaId = 1,
            nivelMaximo = "N1",
            papel = "OPERADOR"
        });
        regResp.StatusCode.Should().Be(HttpStatusCode.Created);
        var regJson = JsonDocument.Parse(await regResp.Content.ReadAsStringAsync()).RootElement;
        var tokenN1 = regJson.GetProperty("accessToken").GetString()!;

        // 2. Setup + Ativação 2FA (TOTP)
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenN1);
        var setup2FaResp = await _client.PostAsync("/api/v1/auth/2fa/setup", null);
        setup2FaResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var secret = JsonDocument.Parse(await setup2FaResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("secret_base32").GetString()!;

        var totp = new Totp(Base32Encoding.ToBytes(secret));
        var code = totp.ComputeTotp();

        var verifyResp = await _client.PostAsJsonAsync("/api/v1/auth/2fa/verify", new { code });
        verifyResp.StatusCode.Should().Be(HttpStatusCode.OK);

        // 3. Login com 2FA habilitado: sem código exige 2FA; com código emite JWT
        var loginSem2Fa = await _client.PostAsJsonAsync("/api/v1/auth/login", new { email = emailN1, password = "SenhaForte@2026" });
        loginSem2Fa.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonDocument.Parse(await loginSem2Fa.Content.ReadAsStringAsync())
            .RootElement.GetProperty("requiresTwoFactor").GetBoolean().Should().BeTrue();

        var loginCom2Fa = await _client.PostAsJsonAsync("/api/v1/auth/login", new { email = emailN1, password = "SenhaForte@2026", totpCode = totp.ComputeTotp() });
        loginCom2Fa.StatusCode.Should().Be(HttpStatusCode.OK);
        var loginJson = JsonDocument.Parse(await loginCom2Fa.Content.ReadAsStringAsync()).RootElement;
        loginJson.GetProperty("requiresTwoFactor").GetBoolean().Should().BeFalse();
        var refreshToken = loginJson.GetProperty("refreshToken").GetString()!;

        // 4. Refresh Token rotation
        var refreshResp = await _client.PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken });
        refreshResp.StatusCode.Should().Be(HttpStatusCode.OK);

        // 5. Operador N1 cria PIAP e escalona N1 -> N2 (grava Outbox)
        var piapResp = await _client.PostAsJsonAsync("/api/v1/piaps", new
        {
            plantaId = 1,
            reuniaoId = 1,
            criadoPorId = 1,
            problema = "Vibração excessiva no motor M4",
            impacto = "Risco de parada não programada",
            acaoImediata = "Redução de carga em 15%",
            top3 = true,
            goAndSee = true,
            suporteSolicitado = true
        });
        piapResp.StatusCode.Should().Be(HttpStatusCode.Created);
        var piapId = JsonDocument.Parse(await piapResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt64();

        var escResp = await _client.PostAsJsonAsync($"/api/v1/piaps/{piapId}/escalonar", new
        {
            nivelOrigem = "N1",
            nivelDestino = "N2",
            motivo = "Necessita análise de vibração pela engenharia"
        });
        escResp.StatusCode.Should().Be(HttpStatusCode.Created);

        // 6. RBAC: N1 não pode aplicar override de KPI (exige N3+) -> 403 Forbidden
        var overrideNegado = await _client.PostAsJsonAsync("/api/v1/indicadores/1/override", new
        {
            novoValor = 88.5,
            justificativa = "Tentativa sem permissão N3"
        });
        overrideNegado.StatusCode.Should().Be(HttpStatusCode.Forbidden);

        // 7. SSO Callback (Google/SAML JIT) nível N3 -> aplica override com sucesso (200 OK)
        var ssoResp = await _client.PostAsJsonAsync("/api/v1/auth/sso/callback", new
        {
            provider = "GOOGLE",
            externalSubject = $"google-{Guid.NewGuid():N}",
            email = $"gerente.{Guid.NewGuid():N}@empresa.com",
            nome = "Gerente Industrial",
            nivelMaximo = "N3",
            plantaId = 1
        });
        ssoResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var tokenN3 = JsonDocument.Parse(await ssoResp.Content.ReadAsStringAsync()).RootElement.GetProperty("accessToken").GetString()!;

        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenN3);
        var overrideOk = await _client.PostAsJsonAsync("/api/v1/indicadores/1/override", new
        {
            novoValor = 86.2,
            justificativa = "Falha de telemetria validada pela engenharia"
        });
        overrideOk.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task FluxoReuniao_PlanosAcao_Idempotencia_TeamsTranscricaoTraducao()
    {
        var ssoResp = await _client.PostAsJsonAsync("/api/v1/auth/sso/callback", new
        {
            provider = "SAML",
            externalSubject = $"saml-{Guid.NewGuid():N}",
            email = $"lider.{Guid.NewGuid():N}@empresa.com",
            nome = "Líder Operacional",
            nivelMaximo = "N4",
            plantaId = 1
        });
        ssoResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var token = JsonDocument.Parse(await ssoResp.Content.ReadAsStringAsync()).RootElement.GetProperty("accessToken").GetString()!;
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // 1. Abrir reunião -> registrar pilar -> encerrar com síntese
        var abrirResp = await _client.PostAsJsonAsync("/api/v1/reunioes", new
        {
            plantaId = 1,
            nivel = "N2",
            dataReuniao = "2026-12-17",
            participantesIds = new[] { 1, 2 }
        });
        abrirResp.StatusCode.Should().Be(HttpStatusCode.Created);
        var reuniaoId = JsonDocument.Parse(await abrirResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt64();

        var pilarResp = await _client.PutAsJsonAsync($"/api/v1/reunioes/{reuniaoId}/pilares/1", new { timerSegundos = 320, observacao = "Zero acidentes" });
        pilarResp.StatusCode.Should().Be(HttpStatusCode.OK);

        // 2. Vincular Teams e enviar transcrição + tradução automática
        var teamsResp = await _client.PostAsJsonAsync("/api/v1/integrations/TEAMS/vincular", new { reuniaoId, titulo = "Ritual N2 Planta Alfa" });
        teamsResp.StatusCode.Should().Be(HttpStatusCode.OK);

        var transResp = await _client.PostAsJsonAsync($"/api/v1/reunioes/{reuniaoId}/transcricao", new
        {
            idiomaOrigem = "pt-BR",
            textoOriginal = "Linha 1 operou com OEE de 87% e sem desvios críticos de segurança.",
            idiomasDestino = new[] { "en-US", "es-ES" }
        });
        transResp.StatusCode.Should().Be(HttpStatusCode.Created);
        var transJson = JsonDocument.Parse(await transResp.Content.ReadAsStringAsync()).RootElement;
        transJson.GetProperty("traducoes").GetProperty("en-US").GetString().Should().Contain("[en-US]");

        var encerrarResp = await _client.PostAsJsonAsync($"/api/v1/reunioes/{reuniaoId}/encerrar", new
        {
            resumoTexto = transJson.GetProperty("sinteseSugerida").GetString()!
        });
        encerrarResp.StatusCode.Should().Be(HttpStatusCode.OK);

        // 3. Pactuar e concluir Plano de Ação
        var planoResp = await _client.PostAsJsonAsync("/api/v1/planos-acao", new
        {
            reuniaoId,
            plantaId = 1,
            donoId = 1,
            descricao = "Calibrar sensor óptico da esteira 3",
            prazo = "2026-12-30"
        });
        planoResp.StatusCode.Should().Be(HttpStatusCode.Created);
        var planoId = JsonDocument.Parse(await planoResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt64();

        var concluirResp = await _client.PatchAsync($"/api/v1/planos-acao/{planoId}/concluir", null);
        concluirResp.StatusCode.Should().Be(HttpStatusCode.OK);

        // 4. Idempotency-Key evita criação duplicada de PIAP
        var idemKey = $"idem-{Guid.NewGuid():N}";
        using var req1 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/piaps")
        {
            Content = JsonContent.Create(new
            {
                plantaId = 1, reuniaoId, criadoPorId = 1,
                problema = "Teste idempotência", impacto = "Baixo", acaoImediata = "Monitorar",
                top3 = false, goAndSee = false, suporteSolicitado = false
            })
        };
        req1.Headers.Add("Idempotency-Key", idemKey);
        var r1 = await _client.SendAsync(req1);
        r1.StatusCode.Should().Be(HttpStatusCode.Created);
        var id1 = JsonDocument.Parse(await r1.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt64();

        using var req2 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/piaps")
        {
            Content = JsonContent.Create(new
            {
                plantaId = 1, reuniaoId, criadoPorId = 1,
                problema = "Teste idempotência", impacto = "Baixo", acaoImediata = "Monitorar",
                top3 = false, goAndSee = false, suporteSolicitado = false
            })
        };
        req2.Headers.Add("Idempotency-Key", idemKey);
        var r2 = await _client.SendAsync(req2);
        r2.StatusCode.Should().Be(HttpStatusCode.Created);
        var id2 = JsonDocument.Parse(await r2.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetInt64();
        id2.Should().Be(id1);
    }
}
