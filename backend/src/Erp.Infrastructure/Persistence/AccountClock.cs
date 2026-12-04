using Microsoft.EntityFrameworkCore;

namespace Erp.Infrastructure.Persistence;

public static class AccountClock
{
    public static async Task<DateOnly> TodayAsync(this ErpDbContext db, CancellationToken cancellationToken)
    {
        var zone = await db.Accounts.Where(a => a.Id == db.CurrentAccountId).Select(a => a.TimeZone).SingleOrDefaultAsync(cancellationToken);
        var now = zone is not null && TimeZoneInfo.TryFindSystemTimeZoneById(zone, out var timeZone)
            ? TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, timeZone)
            : DateTimeOffset.Now;
        return DateOnly.FromDateTime(now.DateTime);
    }
}
