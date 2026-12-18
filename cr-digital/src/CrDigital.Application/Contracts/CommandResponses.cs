using System.Text.Json.Serialization;

namespace CrDigital.Application.Contracts;

public sealed record ApiErrorResponse(
    [property: JsonPropertyName("erro")] string Erro);

public sealed record HealthErrorResponse(
    [property: JsonPropertyName("status")] string Status,
    [property: JsonPropertyName("servico")] string Servico,
    [property: JsonPropertyName("banco")] string Banco);

public sealed record TwoFactorSetupResponse(
    [property: JsonPropertyName("secret_base32")] string SecretBase32,
    [property: JsonPropertyName("otpauth_uri")] string OtpAuthUri);

public sealed record TwoFactorVerifyResponse(
    [property: JsonPropertyName("totp_enabled")] bool TotpEnabled);

public sealed record ReuniaoAbertaResponse(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("status")] string Status);

public sealed record TempoPilarRegistradoResponse(
    [property: JsonPropertyName("reuniao_id")] long ReuniaoId,
    [property: JsonPropertyName("pilar_id")] int PilarId,
    [property: JsonPropertyName("timer_segundos")] int TimerSegundos);

public sealed record ReuniaoEncerradaResponse(
    [property: JsonPropertyName("reuniao_id")] long ReuniaoId,
    [property: JsonPropertyName("status")] string Status,
    [property: JsonPropertyName("aderencia")] string Aderencia);

public sealed record PlanoAcaoCriadoResponse(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("status")] string Status);

public sealed record PlanoAcaoConcluidoResponse(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("status")] string Status,
    [property: JsonPropertyName("concluido")] bool Concluido);

public sealed record PiapCriadoResponse(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("status")] string Status);

public sealed record EscalonamentoCriadoResponse(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("piap_id")] long PiapId,
    [property: JsonPropertyName("status")] string Status);

public sealed record OverrideKpiResponse(
    [property: JsonPropertyName("indicador_valor_id")] long IndicadorValorId,
    [property: JsonPropertyName("origem")] string Origem);

public sealed record IntegrationWebhookResponse(
    [property: JsonPropertyName("status")] string Status,
    [property: JsonPropertyName("provider")] string Provider,
    [property: JsonPropertyName("reuniao_id")] long ReuniaoId);
