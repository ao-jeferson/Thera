using CrDigital.Application.Abstractions;
using CrDigital.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CrDigital.Api.Controllers;

[ApiController]
public sealed class IndicadoresController(
    ICrDigitalReadRepository readRepository,
    ICrDigitalWriteRepository writeRepository,
    ITenantContext tenantContext) : ControllerBase
{
    [HttpGet("/api/dashboard/{plantaId:int}")]
    public async Task<IActionResult> ObterDashboard(int plantaId, [FromQuery] int dias = 10, CancellationToken ct = default)
    {
        if (plantaId <= 0)
            return BadRequest(new ApiErrorResponse("Parâmetro plantaId inválido."));

        var dashboard = await readRepository.ObterDashboardPlantaAsync(plantaId, dias, ct);
        return dashboard is null
            ? NotFound(new ApiErrorResponse($"Planta {plantaId} não encontrada."))
            : Ok(dashboard);
    }

    [HttpPost("/api/v1/indicadores/{indicadorValorId:long}/override")]
    [Authorize(Policy = "NivelMinimoN3")]
    public async Task<IActionResult> AplicarOverride(
        long indicadorValorId, [FromBody] OverrideKpiRequest req, CancellationToken ct)
    {
        var actor = tenantContext.UserId ?? "system";
        await writeRepository.AplicarOverrideKpiAsync(
            tenantContext.TenantId,
            actor,
            new AplicarOverrideKpiCommand(indicadorValorId, req.NovoValor, req.Justificativa),
            ct);

        return Ok(new OverrideKpiResponse(indicadorValorId, "OVERRIDE"));
    }
}
