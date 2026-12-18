using System.Security.Claims;
using CrDigital.Infrastructure.Security;

namespace CrDigital.Api.Middleware;

public sealed class TenantResolutionMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, HttpTenantContext tenantCtx)
    {
        if (context.User.Identity?.IsAuthenticated == true)
        {
            tenantCtx.IsAuthenticated = true;
            tenantCtx.UserId = context.User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? context.User.FindFirstValue("sub");
            tenantCtx.NivelMaximo = context.User.FindFirstValue("nivel_maximo");

            if (Guid.TryParse(context.User.FindFirstValue("tenant_id"), out var claimTenant))
                tenantCtx.TenantId = claimTenant;

            var plantasRaw = context.User.FindFirstValue("planta_ids");
            if (!string.IsNullOrWhiteSpace(plantasRaw))
            {
                tenantCtx.PlantaIds = plantasRaw.Split(',', StringSplitOptions.RemoveEmptyEntries)
                    .Select(s => int.TryParse(s, out var id) ? id : 0)
                    .Where(id => id > 0)
                    .ToArray();
            }
        }
        else if (context.Request.Headers.TryGetValue("X-Tenant-Id", out var headerTenant)
                 && Guid.TryParse(headerTenant.ToString(), out var parsedTenant))
        {
            tenantCtx.TenantId = parsedTenant;
        }

        await next(context);
    }
}
