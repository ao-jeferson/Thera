using System.Text;
using Dapper;
using Npgsql;
using RabbitMQ.Client;

namespace CrDigital.Worker;

public sealed class OutboxProcessorWorker(ILogger<OutboxProcessorWorker> logger, IConfiguration configuration) : BackgroundService
{
    private readonly string _connStr = configuration.GetConnectionString("Postgres")
        ?? $"Host={Environment.GetEnvironmentVariable("CR_DB_HOST") ?? "localhost"};Port={Environment.GetEnvironmentVariable("CR_DB_PORT") ?? "55434"};Database={Environment.GetEnvironmentVariable("CR_DB_NAME") ?? "cr_digital"};Username={Environment.GetEnvironmentVariable("CR_DB_USER") ?? "cr_dev"};Password={Environment.GetEnvironmentVariable("CR_DB_PASSWORD") ?? "cr_dev_password"};Pooling=true;";

    private readonly string _rabbitHost = Environment.GetEnvironmentVariable("RABBITMQ_HOST") ?? "localhost";
    private readonly string _rabbitUser = Environment.GetEnvironmentVariable("RABBITMQ_USER") ?? "cr_mq";
    private readonly string _rabbitPass = Environment.GetEnvironmentVariable("RABBITMQ_PASSWORD") ?? "cr_mq_password";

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

                if (messages.Count > 0)
                {
                    await PublicarNoRabbitMqSeDisponivelAsync(messages, stoppingToken);

                    foreach (var msg in messages)
                    {
                        logger.LogInformation("Outbox processado: {Type} ({Id})", msg.type, msg.id);
                        await conn.ExecuteAsync(new CommandDefinition(
                            "UPDATE outbox_message SET processed_at = NOW() WHERE id = @Id;",
                            new { msg.id }, tx, cancellationToken: stoppingToken));
                    }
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

    private async Task PublicarNoRabbitMqSeDisponivelAsync(List<OutboxRow> messages, CancellationToken ct)
    {
        try
        {
            var factory = new ConnectionFactory
            {
                HostName = _rabbitHost,
                UserName = _rabbitUser,
                Password = _rabbitPass
            };
            await using var mqConn = await factory.CreateConnectionAsync(ct);
            await using var channel = await mqConn.CreateChannelAsync(cancellationToken: ct);
            await channel.ExchangeDeclareAsync("cr.digital.events", ExchangeType.Topic, durable: true, cancellationToken: ct);

            foreach (var msg in messages)
            {
                var body = Encoding.UTF8.GetBytes(msg.payload);
                await channel.BasicPublishAsync("cr.digital.events", msg.type, body: body, cancellationToken: ct);
            }
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "RabbitMQ indisponível em {Host}; eventos mantidos apenas em log local.", _rabbitHost);
        }
    }

    private sealed record OutboxRow(Guid id, string type, string payload);
}
