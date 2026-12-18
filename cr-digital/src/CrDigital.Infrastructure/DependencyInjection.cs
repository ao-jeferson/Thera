using CrDigital.Application.Abstractions;
using CrDigital.Application.Validators;
using CrDigital.Infrastructure.Integrations;
using CrDigital.Infrastructure.Persistence;
using CrDigital.Infrastructure.Security;
using FluentValidation;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Npgsql;
using StackExchange.Redis;

namespace CrDigital.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connStr = configuration.GetConnectionString("Postgres") ?? BuildConnectionStringFromEnv();

        services.AddSingleton(_ => new NpgsqlDataSourceBuilder(connStr).Build());

        var redisConn = configuration.GetConnectionString("Redis")
            ?? $"{Environment.GetEnvironmentVariable("REDIS_HOST") ?? "localhost"}:{Environment.GetEnvironmentVariable("REDIS_PORT") ?? "6380"},abortConnect=false";

        services.AddSingleton<IConnectionMultiplexer?>(sp =>
        {
            try
            {
                return ConnectionMultiplexer.Connect(redisConn);
            }
            catch
            {
                return null;
            }
        });

        services.AddScoped<HttpTenantContext>();
        services.AddScoped<ITenantContext>(sp => sp.GetRequiredService<HttpTenantContext>());
        services.AddScoped<IAuditOutboxWriter, PostgresAuditOutboxWriter>();
        services.AddScoped<CrDigitalReadRepository>();
        services.AddScoped<ICrDigitalReadRepository>(sp => new CachedCrDigitalReadRepository(
            sp.GetRequiredService<CrDigitalReadRepository>(),
            sp.GetService<IConnectionMultiplexer?>(),
            sp.GetRequiredService<ILogger<CachedCrDigitalReadRepository>>()));

        services.AddScoped<ICrDigitalWriteRepository, CrDigitalWriteRepository>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddSingleton<ITranslationService, TranslationService>();
        services.AddSingleton<IMeetingIntegrationProvider, TeamsMeetingProvider>();
        services.AddSingleton<IMeetingIntegrationProvider, GoogleMeetProvider>();
        services.AddValidatorsFromAssemblyContaining<AbrirReuniaoRequestValidator>();

        return services;
    }

    private static string BuildConnectionStringFromEnv()
    {
        var host = Environment.GetEnvironmentVariable("CR_DB_HOST") ?? "localhost";
        var port = Environment.GetEnvironmentVariable("CR_DB_PORT") ?? "55434";
        var db = Environment.GetEnvironmentVariable("CR_DB_NAME") ?? "cr_digital";
        var user = Environment.GetEnvironmentVariable("CR_DB_USER") ?? "cr_dev";
        var pass = Environment.GetEnvironmentVariable("CR_DB_PASSWORD") ?? "cr_dev_password";
        return $"Host={host};Port={port};Database={db};Username={user};Password={pass};Pooling=true;Minimum Pool Size=5;Maximum Pool Size=50;";
    }
}
