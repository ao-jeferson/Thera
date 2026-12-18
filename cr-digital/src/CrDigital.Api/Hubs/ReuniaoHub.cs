using Microsoft.AspNetCore.SignalR;

namespace CrDigital.Api.Hubs;

public sealed class ReuniaoHub : Hub
{
    public Task EntrarSalaReuniao(long reuniaoId) =>
        Groups.AddToGroupAsync(Context.ConnectionId, $"reuniao:{reuniaoId}");

    public Task SairSalaReuniao(long reuniaoId) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, $"reuniao:{reuniaoId}");

    public Task SincronizarCronometro(long reuniaoId, string pilar, int segundos, bool ativo) =>
        Clients.Group($"reuniao:{reuniaoId}").SendAsync("CronometroAtualizado", new
        {
            reuniaoId,
            pilar,
            segundos,
            ativo,
            timestampUtc = DateTimeOffset.UtcNow
        });
}
