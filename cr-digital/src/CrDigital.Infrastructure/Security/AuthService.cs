using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using CrDigital.Application.Abstractions;
using CrDigital.Domain.Common;
using CrDigital.Domain.ValueObjects;
using Dapper;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using OtpNet;

namespace CrDigital.Infrastructure.Security;

public sealed class AuthService(NpgsqlDataSource dataSource, IConfiguration configuration) : IAuthService
{
    private readonly string _issuer = configuration["Jwt:Issuer"]
        ?? Environment.GetEnvironmentVariable("JWT_ISSUER")
        ?? "cr-digital-api";

    private readonly string _audience = configuration["Jwt:Audience"]
        ?? Environment.GetEnvironmentVariable("JWT_AUDIENCE")
        ?? "cr-digital-clients";

    private readonly string _signingKey = configuration["Jwt:SigningKey"]
        ?? Environment.GetEnvironmentVariable("JWT_SIGNING_KEY")
        ?? "ChaveDesenvolvimentoCrDigitalNet10ComMaisDe32Bytes!!";

    public async Task<AuthTokenResponse> RegisterAsync(Guid tenantId, RegisterRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            throw new DomainException("E-mail e senha são obrigatórios.");
        if (request.Password.Length < 8)
            throw new DomainException("A senha deve ter pelo menos 8 caracteres.");

        var nivel = NivelHierarquico.Criar(request.NivelMaximo);
        var emailNorm = request.Email.Trim().ToLowerInvariant();
        var passwordHash = HashPassword(request.Password);
        var usuarioId = Guid.NewGuid();

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var existe = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(1) FROM usuario WHERE tenant_id = @TenantId AND email = @Email",
            new { TenantId = tenantId, Email = emailNorm }, tx, cancellationToken: ct));

        if (existe > 0)
            throw new DomainException("E-mail já cadastrado neste tenant.");

        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO usuario (id, tenant_id, email, nome, password_hash, provider, totp_enabled, ativo)
            VALUES (@Id, @TenantId, @Email, @Nome, @PasswordHash, 'LOCAL', FALSE, TRUE);
            """,
            new { Id = usuarioId, TenantId = tenantId, Email = emailNorm, Nome = request.Nome.Trim(), PasswordHash = passwordHash },
            tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO usuario_acesso (id, usuario_id, planta_id, nivel_maximo, papel)
            VALUES (@Id, @UsuarioId, @PlantaId, @NivelMaximo, @Papel);
            """,
            new { Id = Guid.NewGuid(), UsuarioId = usuarioId, PlantaId = request.PlantaId ?? 1, NivelMaximo = nivel.Codigo, Papel = request.Papel.Trim().ToUpperInvariant() },
            tx, cancellationToken: ct));

        var refresh = await CriarRefreshTokenAsync(conn, tx, usuarioId, ct);
        await tx.CommitAsync(ct);

        var (accessToken, expiresAt) = GerarJwt(usuarioId, tenantId, emailNorm, request.Nome.Trim(), nivel.Codigo, [request.PlantaId ?? 1], mfaVerified: false);
        return new AuthTokenResponse(false, accessToken, refresh, expiresAt, null, request.Nome.Trim(), nivel.Codigo, tenantId);
    }

    public async Task<AuthTokenResponse> LoginAsync(Guid tenantId, LoginRequest request, CancellationToken ct)
    {
        var emailNorm = request.Email.Trim().ToLowerInvariant();
        await using var conn = await dataSource.OpenConnectionAsync(ct);

        var user = await conn.QueryFirstOrDefaultAsync<UsuarioRow>("""
            SELECT id, tenant_id, email, nome, password_hash, totp_secret_encrypted, totp_enabled, email_2fa_enabled, email_otp_code, email_otp_expires_at, ativo
            FROM usuario
            WHERE tenant_id = @TenantId AND email = @Email;
            """, new { TenantId = tenantId, Email = emailNorm });

        if (user is null || !user.ativo || string.IsNullOrEmpty(user.password_hash) || !VerifyPassword(request.Password, user.password_hash))
            throw new UnauthorizedAccessException("Credenciais inválidas.");

        var mfaAtivo = user.totp_enabled || user.email_2fa_enabled;
        if (mfaAtivo)
        {
            if (string.IsNullOrWhiteSpace(request.TotpCode))
            {
                if (user.email_2fa_enabled)
                {
                    await GerarESalvarEmailOtpAsync(conn, user.id, ct);
                }
                return new AuthTokenResponse(true, null, null, null, null, user.nome, null, tenantId);
            }

            var totpValido = user.totp_enabled && !string.IsNullOrEmpty(user.totp_secret_encrypted) && ValidarTotp(user.totp_secret_encrypted, request.TotpCode);
            var emailValido = user.email_2fa_enabled
                && !string.IsNullOrEmpty(user.email_otp_code)
                && user.email_otp_expires_at.HasValue
                && user.email_otp_expires_at.Value > DateTime.UtcNow
                && string.Equals(user.email_otp_code.Trim(), request.TotpCode.Trim(), StringComparison.Ordinal);

            if (!totpValido && !emailValido)
                throw new UnauthorizedAccessException("Código 2FA inválido ou expirado.");

            if (emailValido)
            {
                await conn.ExecuteAsync("UPDATE usuario SET email_otp_code = NULL, email_otp_expires_at = NULL WHERE id = @Id", new { Id = user.id });
            }
        }

        return await EmitirTokensUsuarioAsync(conn, user.id, tenantId, user.email, user.nome, mfaAtivo, ct);
    }

    public async Task<AuthTokenResponse> ProcessSsoCallbackAsync(Guid tenantId, SsoCallbackRequest request, CancellationToken ct)
    {
        var emailNorm = request.Email.Trim().ToLowerInvariant();
        var providerNorm = request.Provider.Trim().ToUpperInvariant();
        var nivel = NivelHierarquico.Criar(request.NivelMaximo ?? "N2");

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var user = await conn.QueryFirstOrDefaultAsync<UsuarioRow>("""
            SELECT id, tenant_id, email, nome, password_hash, totp_secret_encrypted, totp_enabled, email_2fa_enabled, email_otp_code, email_otp_expires_at, ativo
            FROM usuario
            WHERE tenant_id = @TenantId AND email = @Email;
            """, new { TenantId = tenantId, Email = emailNorm }, tx);

        Guid usuarioId;
        if (user is null)
        {
            usuarioId = Guid.NewGuid();
            await conn.ExecuteAsync("""
                INSERT INTO usuario (id, tenant_id, email, nome, provider, external_subject, totp_enabled, ativo)
                VALUES (@Id, @TenantId, @Email, @Nome, @Provider, @ExternalSubject, FALSE, TRUE);
                """,
                new { Id = usuarioId, TenantId = tenantId, Email = emailNorm, Nome = request.Nome.Trim(), Provider = providerNorm, ExternalSubject = request.ExternalSubject },
                tx);

            await conn.ExecuteAsync("""
                INSERT INTO usuario_acesso (id, usuario_id, planta_id, nivel_maximo, papel)
                VALUES (@Id, @UsuarioId, @PlantaId, @NivelMaximo, 'SSO_USER');
                """,
                new { Id = Guid.NewGuid(), UsuarioId = usuarioId, PlantaId = request.PlantaId ?? 1, NivelMaximo = nivel.Codigo },
                tx);
        }
        else
        {
            usuarioId = user.id;
            await conn.ExecuteAsync("""
                UPDATE usuario SET provider = @Provider, external_subject = @ExternalSubject, nome = @Nome
                WHERE id = @Id;
                """, new { Id = usuarioId, Provider = providerNorm, ExternalSubject = request.ExternalSubject, Nome = request.Nome.Trim() }, tx);
        }

        await tx.CommitAsync(ct);
        return await EmitirTokensUsuarioAsync(conn, usuarioId, tenantId, emailNorm, request.Nome.Trim(), mfaVerified: true, ct);
    }

    public async Task<(string SecretBase32, string OtpAuthUri)> SetupTwoFactorAsync(Guid usuarioId, CancellationToken ct)
    {
        var key = KeyGeneration.GenerateRandomKey(20);
        var secretBase32 = Base32Encoding.ToString(key);

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        var email = await conn.ExecuteScalarAsync<string?>("SELECT email FROM usuario WHERE id = @Id", new { Id = usuarioId })
            ?? throw new DomainException("Usuário não encontrado.");

        await conn.ExecuteAsync(
            "UPDATE usuario SET totp_secret_encrypted = @Secret WHERE id = @Id",
            new { Id = usuarioId, Secret = secretBase32 });

        var uri = $"otpauth://totp/CRDigital:{Uri.EscapeDataString(email)}?secret={secretBase32}&issuer=CRDigital";
        return (secretBase32, uri);
    }

    public async Task<bool> EnableAndVerifyTwoFactorAsync(Guid usuarioId, string code, CancellationToken ct)
    {
        await using var conn = await dataSource.OpenConnectionAsync(ct);
        var secret = await conn.ExecuteScalarAsync<string?>("SELECT totp_secret_encrypted FROM usuario WHERE id = @Id", new { Id = usuarioId });
        if (string.IsNullOrEmpty(secret) || !ValidarTotp(secret, code))
            return false;

        await conn.ExecuteAsync("UPDATE usuario SET totp_enabled = TRUE WHERE id = @Id", new { Id = usuarioId });
        return true;
    }

    public async Task<string> SendEmailOtpAsync(Guid tenantId, string email, CancellationToken ct)
    {
        var emailNorm = email.Trim().ToLowerInvariant();
        await using var conn = await dataSource.OpenConnectionAsync(ct);
        var userId = await conn.ExecuteScalarAsync<Guid?>(
            "SELECT id FROM usuario WHERE tenant_id = @TenantId AND email = @Email AND ativo = TRUE;",
            new { TenantId = tenantId, Email = emailNorm })
            ?? throw new DomainException("Usuário não encontrado para envio de OTP por e-mail.");

        return await GerarESalvarEmailOtpAsync(conn, userId, ct);
    }

    public async Task EnableEmailTwoFactorAsync(Guid usuarioId, CancellationToken ct)
    {
        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await conn.ExecuteAsync("UPDATE usuario SET email_2fa_enabled = TRUE WHERE id = @Id", new { Id = usuarioId });
    }

    private static async Task<string> GerarESalvarEmailOtpAsync(NpgsqlConnection conn, Guid usuarioId, CancellationToken ct)
    {
        var code = RandomNumberGenerator.GetInt32(100000, 999999).ToString();
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE usuario
            SET email_otp_code = @Code,
                email_otp_expires_at = NOW() + INTERVAL '5 minutes'
            WHERE id = @Id;
            """, new { Id = usuarioId, Code = code }, cancellationToken: ct));
        return code;
    }

    public async Task<AuthTokenResponse> RefreshAsync(string refreshToken, CancellationToken ct)
    {
        var hash = HashSha256(refreshToken);
        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var row = await conn.QueryFirstOrDefaultAsync<RefreshRow>("""
            SELECT rt.id, rt.usuario_id, rt.expires_at, rt.revoked_at,
                   u.tenant_id, u.email, u.nome, u.totp_enabled
            FROM refresh_token rt
            INNER JOIN usuario u ON u.id = rt.usuario_id
            WHERE rt.token_hash = @Hash;
            """, new { Hash = hash }, tx);

        if (row is null || row.revoked_at.HasValue || row.expires_at < DateTime.UtcNow)
            throw new UnauthorizedAccessException("Refresh token inválido ou expirado.");

        var novoRefresh = await CriarRefreshTokenAsync(conn, tx, row.usuario_id, ct);
        await conn.ExecuteAsync("""
            UPDATE refresh_token SET revoked_at = NOW(), replaced_by_hash = @NovoHash WHERE id = @Id;
            """, new { Id = row.id, NovoHash = HashSha256(novoRefresh) }, tx);

        await tx.CommitAsync(ct);
        return await EmitirTokensUsuarioAsync(conn, row.usuario_id, row.tenant_id, row.email, row.nome, row.totp_enabled, ct, novoRefresh);
    }

    private async Task<AuthTokenResponse> EmitirTokensUsuarioAsync(
        NpgsqlConnection conn, Guid usuarioId, Guid tenantId, string email, string nome, bool mfaVerified, CancellationToken ct, string? existingRefresh = null)
    {
        var acessos = (await conn.QueryAsync<AcessoRow>(
            "SELECT planta_id, nivel_maximo FROM usuario_acesso WHERE usuario_id = @UsuarioId",
            new { UsuarioId = usuarioId })).AsList();

        var nivelMaximo = acessos
            .Select(a => NivelHierarquico.Criar(a.nivel_maximo))
            .OrderByDescending(n => n.Ordem)
            .Select(n => n.Codigo)
            .FirstOrDefault() ?? "N1";

        var plantaIds = acessos.Where(a => a.planta_id.HasValue).Select(a => a.planta_id!.Value).Distinct().ToArray();

        string refresh;
        if (existingRefresh is not null)
        {
            refresh = existingRefresh;
        }
        else
        {
            await using var tx = await conn.BeginTransactionAsync(ct);
            refresh = await CriarRefreshTokenAsync(conn, tx, usuarioId, ct);
            await tx.CommitAsync(ct);
        }

        var (accessToken, expiresAt) = GerarJwt(usuarioId, tenantId, email, nome, nivelMaximo, plantaIds, mfaVerified);
        return new AuthTokenResponse(false, accessToken, refresh, expiresAt, null, nome, nivelMaximo, tenantId);
    }

    private (string Token, DateTimeOffset ExpiresAt) GerarJwt(
        Guid usuarioId, Guid tenantId, string email, string nome, string nivelMaximo, int[] plantaIds, bool mfaVerified)
    {
        var expiresAt = DateTimeOffset.UtcNow.AddMinutes(30);
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, usuarioId.ToString()),
            new(JwtRegisteredClaimNames.Email, email),
            new("name", nome),
            new("tenant_id", tenantId.ToString()),
            new("nivel_maximo", nivelMaximo),
            new("mfa", mfaVerified ? "true" : "false"),
            new("planta_ids", string.Join(",", plantaIds))
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_signingKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var jwt = new JwtSecurityToken(_issuer, _audience, claims, expires: expiresAt.UtcDateTime, signingCredentials: creds);
        return (new JwtSecurityTokenHandler().WriteToken(jwt), expiresAt);
    }

    private static async Task<string> CriarRefreshTokenAsync(NpgsqlConnection conn, NpgsqlTransaction tx, Guid usuarioId, CancellationToken ct)
    {
        var raw = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO refresh_token (id, usuario_id, token_hash, expires_at)
            VALUES (@Id, @UsuarioId, @Hash, @ExpiresAt);
            """,
            new { Id = Guid.NewGuid(), UsuarioId = usuarioId, Hash = HashSha256(raw), ExpiresAt = DateTimeOffset.UtcNow.AddDays(7) },
            tx, cancellationToken: ct));
        return raw;
    }

    private static bool ValidarTotp(string secretBase32, string code)
    {
        var totp = new Totp(Base32Encoding.ToBytes(secretBase32));
        return totp.VerifyTotp(code.Trim(), out _, new VerificationWindow(previous: 1, future: 1));
    }

    private static string HashPassword(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, 100_000, HashAlgorithmName.SHA256, 32);
        return $"{Convert.ToBase64String(salt)}.{Convert.ToBase64String(hash)}";
    }

    private static bool VerifyPassword(string password, string stored)
    {
        var parts = stored.Split('.');
        if (parts.Length != 2) return false;
        var salt = Convert.FromBase64String(parts[0]);
        var expected = Convert.FromBase64String(parts[1]);
        var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, 100_000, HashAlgorithmName.SHA256, 32);
        return CryptographicOperations.FixedTimeEquals(expected, actual);
    }

    private static string HashSha256(string input) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(input)));

    private sealed record UsuarioRow(
        Guid id,
        Guid tenant_id,
        string email,
        string nome,
        string? password_hash,
        string? totp_secret_encrypted,
        bool totp_enabled,
        bool email_2fa_enabled,
        string? email_otp_code,
        DateTime? email_otp_expires_at,
        bool ativo);
    private sealed record AcessoRow(int? planta_id, string nivel_maximo);
    private sealed record RefreshRow(Guid id, Guid usuario_id, DateTime expires_at, DateTime? revoked_at, Guid tenant_id, string email, string nome, bool totp_enabled);
}
