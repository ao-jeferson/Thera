namespace CrDigital.Application.Abstractions;

public interface ITenantContext
{
    Guid TenantId { get; }
    string? UserId { get; }
    string? NivelMaximo { get; }
    IReadOnlyCollection<int> PlantaIds { get; }
    bool IsAuthenticated { get; }
}

public sealed record RegisterRequest(
    string Nome,
    string Email,
    string Password,
    int? PlantaId,
    string NivelMaximo = "N1",
    string Papel = "OPERADOR");

public sealed record LoginRequest(string Email, string Password, string? TotpCode = null);

public sealed record SsoCallbackRequest(
    string Provider, // SAML | GOOGLE | GITHUB
    string ExternalSubject,
    string Email,
    string Nome,
    string? NivelMaximo = "N2",
    int? PlantaId = 1);

public sealed record Verify2FaRequest(string Code);
public sealed record RefreshTokenRequest(string RefreshToken);

public sealed record AuthTokenResponse(
    bool RequiresTwoFactor,
    string? AccessToken,
    string? RefreshToken,
    DateTimeOffset? ExpiresAt,
    string? TwoFactorSetupUri,
    string? UsuarioNome,
    string? NivelMaximo,
    Guid TenantId);

public sealed record SendEmailOtpRequest(string Email);
public sealed record GoogleOAuthRequest(string IdToken, int? PlantaId = 1);
public sealed record GitHubOAuthRequest(string Code, string? RedirectUri = null, int? PlantaId = 1);
public sealed record SsoProvidersConfigResponse(bool GoogleConfigured, bool GitHubConfigured, bool SamlConfigured);

public interface IAuthService
{
    Task<AuthTokenResponse> RegisterAsync(Guid tenantId, RegisterRequest request, CancellationToken ct);
    Task<AuthTokenResponse> LoginAsync(Guid tenantId, LoginRequest request, CancellationToken ct);
    Task<AuthTokenResponse> ProcessSsoCallbackAsync(Guid tenantId, SsoCallbackRequest request, CancellationToken ct);
    Task<AuthTokenResponse> LoginWithGoogleAsync(Guid tenantId, GoogleOAuthRequest request, CancellationToken ct);
    Task<AuthTokenResponse> LoginWithGitHubAsync(Guid tenantId, GitHubOAuthRequest request, CancellationToken ct);
    SsoProvidersConfigResponse GetSsoProvidersConfig();
    Task<(string SecretBase32, string OtpAuthUri)> SetupTwoFactorAsync(Guid usuarioId, CancellationToken ct);
    Task<bool> EnableAndVerifyTwoFactorAsync(Guid usuarioId, string code, CancellationToken ct);
    Task<string> SendEmailOtpAsync(Guid tenantId, string email, CancellationToken ct);
    Task EnableEmailTwoFactorAsync(Guid usuarioId, CancellationToken ct);
    Task<AuthTokenResponse> RefreshAsync(string refreshToken, CancellationToken ct);
}
