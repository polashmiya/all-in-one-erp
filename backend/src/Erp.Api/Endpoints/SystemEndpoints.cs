using System.Reflection;
using Erp.Api.Hosting;

namespace Erp.Api.Endpoints;

public sealed record ApiInfo(string Name, string Version, string Environment, DateTimeOffset ServerTime);

public sealed record ClientErrorReport(string App, string Message, string? Stack, string? Url, string? Version);

public static class SystemEndpoints
{
    private static readonly string Version =
        typeof(SystemEndpoints).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
            .Split('+')[0]
        ?? "0.0.0";

    public static IEndpointRouteBuilder MapSystemEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/info", (IHostEnvironment env) =>
                TypedResults.Ok(new ApiInfo("myErp API", Version, env.EnvironmentName, DateTimeOffset.UtcNow)))
            .WithName("GetApiInfo")
            .WithTags("System")
            .WithSummary("API name, version and environment")
            .AllowAnonymous();

        app.MapPost("/api/client-errors", (ClientErrorReport report, HttpContext http, ILoggerFactory loggers) =>
            {
                loggers.CreateLogger("ClientError").LogWarning(
                    "Client error in {App} {Version} at {Url}: {Message} {Stack} ({UserAgent})",
                    Cut(report.App), Cut(report.Version), Cut(report.Url), Cut(report.Message), Cut(report.Stack),
                    Cut(http.Request.Headers.UserAgent.ToString()));
                return TypedResults.NoContent();
            })
            .WithName("ReportClientError")
            .WithTags("System")
            .WithSummary("Logs an error that happened in a browser app")
            .AllowAnonymous()
            .RequireRateLimiting(RateLimitSetup.ClientErrorPolicy);

        return app;
    }

    private const int MaxLength = 4000;

    private static string? Cut(string? value) => value is { Length: > MaxLength } ? value[..MaxLength] : value;
}
