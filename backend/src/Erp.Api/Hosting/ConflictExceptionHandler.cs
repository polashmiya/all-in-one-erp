using Erp.Core.Domain;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Erp.Api.Hosting;

internal sealed class ConflictExceptionHandler(IProblemDetailsService problems) : IExceptionHandler
{
    public const string RecordChangedType = "record-changed";

    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not (RecordChangedException or DbUpdateConcurrencyException or DbUpdateException { InnerException: SqlException { Number: 2601 or 2627 } }))
        {
            return false;
        }

        var changed = exception is RecordChangedException;
        context.Response.StatusCode = StatusCodes.Status409Conflict;
        return await problems.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails =
            {
                Type = changed ? RecordChangedType : null,
                Title = changed ? "Changed by someone else" : "Saved by someone else",
                Detail = changed
                    ? "Someone else changed this record after you opened it. Reload to see the latest version."
                    : "Someone else saved this at the same moment. Try again.",
                Status = StatusCodes.Status409Conflict,
            },
        });
    }
}
