using CrDigital.Application.Abstractions;

namespace CrDigital.Infrastructure.Security;

public sealed class HttpTenantContext : ITenantContext
{
    public static readonly Guid DefaultTenantId = Guid.Parse("00000000-0000-0000-0000-000000000001");

    public Guid TenantId { get; set; } = DefaultTenantId;
    public string? UserId { get; set; }
    public string? NivelMaximo { get; set; }
    public IReadOnlyCollection<int> PlantaIds { get; set; } = [];
    public bool IsAuthenticated { get; set; }
}
