using System.Security.Claims;
using CrDigital.Application.Abstractions;
using CrDigital.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CrDigital.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public sealed class AuthController(IAuthService authService, ITenantContext tenantContext) : ControllerBase
{
    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        var resp = await authService.RegisterAsync(tenantContext.TenantId, request, ct);
        return Created(string.Empty, resp);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
        => Ok(await authService.LoginAsync(tenantContext.TenantId, request, ct));

    [HttpGet("sso/providers")]
    [AllowAnonymous]
    public IActionResult GetSsoProviders()
        => Ok(authService.GetSsoProvidersConfig());

    [HttpPost("sso/callback")]
    [AllowAnonymous]
    public async Task<IActionResult> SsoCallback([FromBody] SsoCallbackRequest request, CancellationToken ct)
        => Ok(await authService.ProcessSsoCallbackAsync(tenantContext.TenantId, request, ct));

    [HttpPost("sso/google")]
    [AllowAnonymous]
    public async Task<IActionResult> GoogleOAuth([FromBody] GoogleOAuthRequest request, CancellationToken ct)
        => Ok(await authService.LoginWithGoogleAsync(tenantContext.TenantId, request, ct));

    [HttpPost("sso/github")]
    [AllowAnonymous]
    public async Task<IActionResult> GitHubOAuth([FromBody] GitHubOAuthRequest request, CancellationToken ct)
        => Ok(await authService.LoginWithGitHubAsync(tenantContext.TenantId, request, ct));

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<IActionResult> Refresh([FromBody] RefreshTokenRequest request, CancellationToken ct)
        => Ok(await authService.RefreshAsync(request.RefreshToken, ct));

    [HttpPost("2fa/setup")]
    [Authorize]
    public async Task<IActionResult> Setup2Fa(CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(userIdStr, out var userId))
            return Unauthorized();

        var (secret, uri) = await authService.SetupTwoFactorAsync(userId, ct);
        return Ok(new TwoFactorSetupResponse(secret, uri));
    }

    [HttpPost("2fa/verify")]
    [Authorize]
    public async Task<IActionResult> Verify2Fa([FromBody] Verify2FaRequest request, CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(userIdStr, out var userId))
            return Unauthorized();

        var ok = await authService.EnableAndVerifyTwoFactorAsync(userId, request.Code, ct);
        return ok ? Ok(new TwoFactorVerifyResponse(true)) : BadRequest(new ApiErrorResponse("Código 2FA inválido."));
    }

    [HttpPost("2fa/email/send")]
    [AllowAnonymous]
    public async Task<IActionResult> SendEmailOtp([FromBody] SendEmailOtpRequest request, CancellationToken ct)
    {
        var code = await authService.SendEmailOtpAsync(tenantContext.TenantId, request.Email, ct);
        return Ok(new { enviado = true, canal = "EMAIL", codigo_dev = code });
    }

    [HttpPost("2fa/email/enable")]
    [Authorize]
    public async Task<IActionResult> EnableEmail2Fa(CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(userIdStr, out var userId))
            return Unauthorized();

        await authService.EnableEmailTwoFactorAsync(userId, ct);
        return Ok(new { email_2fa_enabled = true });
    }
}
