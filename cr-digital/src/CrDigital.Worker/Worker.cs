using Dapper;
using Npgsql;

namespace CrDigital.Worker;

public sealed class OutboxProcessorWorker(ILogger<OutboxProcessorWorker> logger, IConfiguration configuration) : BackgroundService
{
    private readonly string _connStr = configuration.GetConnectionString("Postgres")
        ?? $"Host={Environment.GetEnvironmentVariable("CR_DB_HOST") ?? "localhost"};Port={Environment.GetEnvironmentVariable("CR_DB_PORT") ?? "55434"};Database={Environment.GetEnvironmentVariable("CR_DB_NAME") ?? "cr_digital"};Username={Environment.GetEnvironmentVariable("CR_DB_USER") ?? "cr_dev"};Password={Environment.GetEnvironmentVariable("CR_DB_PASSWORD") ?? "cr_dev_password"};Pooling=true;";

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await using var dataSource = new NpgsqlDataSourceBuilder(_connStr).Build();

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var conn = await dataSource.OpenConnectionAsync(stoppingToken);
                await using var tx = await conn.BeginTransactionAsync(stoppingToken);

                var messages = (await conn.QueryAsync<OutboxRow>(new CommandDefinition("""
                    SELECT id, type, payload::text AS payload
                    FROM outbox_message
                    WHERE processed_at IS NULL
                    ORDER BY occurred_at ASC
                    LIMIT 20
                    FOR UPDATE SKIP LOCKED;
                    """, transaction: tx, cancellationToken: stoppingToken))).AsList();

                foreach (var msg in messages)
                {
                    logger.LogInformation("Outbox processado: {Type} ({Id}) -> {Payload}", msg.type, msg.id, msg.payload);
                    await conn.ExecuteAsync(new CommandDefinition(
                        "UPDATE outbox_message SET processed_at = NOW() WHERE id = @Id;",
                        new { msg.id }, tx, cancellationToken: stoppingToken));
                }

                await tx.CommitAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Erro ao processar fila Outbox; tentando novamente em 5s.");
            }

            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }

    private sealed record OutboxRow(Guid id, string type, string payload);
}
