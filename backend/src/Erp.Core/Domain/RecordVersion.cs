using System.Globalization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;

namespace Erp.Core.Domain;

/// <summary>The version of a record the caller opened, checked when the record is saved.</summary>
public sealed class RecordVersion
{
    public const string Header = "X-Record-Version";

    public Type? Type { get; private set; }

    public int Id { get; private set; }

    public DateTime Expected { get; private set; }

    public void Expect(Type type, int id, DateTime expected)
    {
        Type = type;
        Id = id;
        Expected = expected;
    }

    public void Clear() => Type = null;
}

public sealed class RecordChangedException() : Exception("The record was changed by someone else.");

public sealed class RecordVersionFilter<T> : IEndpointFilter where T : MasterRecord
{
    public ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var request = context.HttpContext.Request;
        if (request.Headers.TryGetValue(RecordVersion.Header, out var header) &&
            int.TryParse(request.RouteValues["id"]?.ToString(), out var id) &&
            DateTimeOffset.TryParse(header.ToString(), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var expected))
        {
            context.HttpContext.RequestServices.GetRequiredService<RecordVersion>().Expect(typeof(T), id, expected.UtcDateTime);
        }

        return next(context);
    }
}

public static class RecordVersionEndpoints
{
    public static RouteHandlerBuilder WithRecordVersion<T>(this RouteHandlerBuilder builder) where T : MasterRecord =>
        builder.AddEndpointFilter<RecordVersionFilter<T>>();
}
