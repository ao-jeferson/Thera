using CrDigital.Application.Abstractions;
using CrDigital.Application.Contracts;
using Microsoft.AspNetCore.Mvc;

namespace CrDigital.Api.Controllers;

[ApiController]
public sealed class HealthController(ICrDigitalReadRepository repository) : ControllerBase
{
    [HttpGet("/health")]
    public async Task<IActionResult> Health(CancellationToken ct)
    {
        var ok = await repository.VerificarBancoAsync(ct);
        if (!ok)
        {
            return StatusCode(500, new HealthErrorResponse("erro", "cr-digital-api", "offline"));
        }

        return Ok(new HealthResponse("ok", "cr-digital-api", "postgres", DateTime.UtcNow.ToString("O")));
    }
}
