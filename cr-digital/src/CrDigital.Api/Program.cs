using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using CrDigital.Api.Hubs;
using CrDigital.Api.Middleware;
using CrDigital.Domain.ValueObjects;
using CrDigital.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using OpenTelemetry.Metrics;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddSignalR();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "CR Digital API",
        Version = "v1",
        Description = "API de Rotinas Industriais (N1–N5), KPIs, PIAPs, Escalonamentos, SSO/2FA e Transcrição."
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "Informe o JWT no formato: Bearer {seu_token}",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT"
    });
});

builder.Services.AddOpenTelemetry()
    .WithMetrics(metrics => metrics
        .AddAspNetCoreInstrumentation()
        .AddPrometheusExporter());

builder.Services.AddInfrastructure(builder.Configuration);

var rateLimitPerMin = int.TryParse(Environment.GetEnvironmentVariable("RATE_LIMIT_PER_MIN"), out var rl) && rl > 0 ? rl : 300;
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
    {
        var tenantKey = context.Request.Headers["X-Tenant-Id"].FirstOrDefault() ?? "default";
        return RateLimitPartition.GetFixedWindowLimiter(tenantKey, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = rateLimitPerMin,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        });
    });
});

var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? Environment.GetEnvironmentVariable("JWT_ISSUER") ?? "cr-digital-api";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? Environment.GetEnvironmentVariable("JWT_AUDIENCE") ?? "cr-digital-clients";
var jwtKey = builder.Configuration["Jwt:SigningKey"] ?? Environment.GetEnvironmentVariable("JWT_SIGNING_KEY") ?? "ChaveDesenvolvimentoCrDigitalNet10ComMaisDe32Bytes!!";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,
            ValidateAudience = true,
            ValidAudience = jwtAudience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("NivelMinimoN3", policy => policy.RequireAssertion(ctx =>
        NivelHierarquico.TryParse(ctx.User.FindFirstValue("nivel_maximo"), out var parsed) && parsed.Ordem >= 3))
    .AddPolicy("NivelMinimoN4", policy => policy.RequireAssertion(ctx =>
        NivelHierarquico.TryParse(ctx.User.FindFirstValue("nivel_maximo"), out var parsed) && parsed.Ordem >= 4));

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
        policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials());
});

var app = builder.Build();

app.UseExceptionHandler();
app.UseCors("FrontendPolicy");
app.UseRateLimiter();

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "CR Digital API v1");
    c.RoutePrefix = "swagger";
});

app.UseAuthentication();
app.UseMiddleware<TenantResolutionMiddleware>();
app.UseMiddleware<IdempotencyMiddleware>();
app.UseAuthorization();

app.MapControllers();
app.MapHub<ReuniaoHub>("/hubs/reuniao");
app.MapPrometheusScrapingEndpoint("/metrics");

app.Run();

public partial class Program;
