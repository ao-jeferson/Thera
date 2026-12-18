using CrDigital.Application.Abstractions;
using Dapper;
using Npgsql;

namespace CrDigital.Api.Middleware;

public sealed class IdempotencyMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, NpgsqlDataSource dataSource, ITenantContext tenantCtx)
    {
        if (context.Request.Method is not ("POST" or "PUT" or "PATCH")
            || !context.Request.Headers.TryGetValue("Idempotency-Key", out var idemKey)
            || string.IsNullOrWhiteSpace(idemKey))
        {
            await next(context);
            return;
        }

        var key = idemKey.ToString().Trim();
        await using var conn = await dataSource.OpenConnectionAsync(context.RequestAborted);
        var cached = await conn.QueryFirstOrDefaultAsync<(int response_status, string response_body)>(
            "SELECT response_status, response_body::text FROM idempotency_record WHERE key = @Key;",
            new { Key = key });

        if (cached.response_status > 0)
        {
            context.Response.StatusCode = cached.response_status;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync(cached.response_body, context.RequestAborted);
            return;
        }

        var originalBody = context.Response.Body;
        await using var memStream = new MemoryStream();
        context.Response.Body = memStream;

        await next(context);

        memStream.Seek(0, SeekOrigin.Begin);
        var bodyText = await new StreamReader(memStream).ReadToEndAsync();
        if (context.Response.StatusCode is >= 200 and < 300 && !string.IsNullOrWhiteSpace(bodyText))
        {
            await conn.ExecuteAsync("""
                INSERT INTO idempotency_record (key, tenant_id, response_status, response_body)
                VALUES (@Key, @TenantId, @Status, @Body::jsonb)
                ON CONFLICT (key) DO NOTHING;
                """, new { Key = key, TenantId = tenantCtx.TenantId, Status = context.Response.StatusCode, Body = bodyText });
        }

        memStream.Seek(0, SeekOrigin.Begin);
        await memStream.CopyToAsync(originalBody);
        context.Response.Body = originalBody;
    }
}
