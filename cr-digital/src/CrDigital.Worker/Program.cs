using CrDigital.Worker;

var builder = Host.CreateApplicationBuilder(args);
builder.Services.AddHostedService<OutboxProcessorWorker>();

var host = builder.Build();
host.Run();
