using Erp.Api.Approvals;
using Erp.Api.Inventory;
using Erp.Api.Procurement;
using Erp.Api.Sales;
using Erp.Core.Authorization;
using Erp.Core.Domain.Approvals;
using Erp.Core.Modules;
using Erp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Erp.Api.Dashboard;

public sealed record DashboardKpi(decimal Value, decimal Previous, IReadOnlyList<decimal> Trend);

public sealed record DashboardPoint(DateOnly Start, decimal? Sales, decimal? Purchases);

public sealed record DashboardCategory(string Category, decimal Value);

public sealed record DashboardStockOut(int Id, string Code, string Name, decimal OnHand);

public sealed record DashboardPending(
    string Feature, int Id, string Code, string? Party, decimal Amount, string? RequestedBy, DateTime? CreatedAt);

public sealed record DashboardDue(decimal Amount, decimal Overdue);

public sealed record DashboardSummary(
    DashboardKpi? Sales,
    DashboardKpi? Collections,
    DashboardDue? CustomerDue,
    decimal? StockValue,
    IReadOnlyList<DashboardPoint> Chart,
    IReadOnlyList<DashboardCategory>? StockByCategory,
    int? OutOfStockCount,
    IReadOnlyList<DashboardStockOut>? OutOfStock,
    int PendingCount,
    IReadOnlyList<DashboardPending> Pending);

public static class DashboardModule
{
    public static IServiceCollection AddDashboardModule(this IServiceCollection services) =>
        services.AddSingleton<IErpEndpoints, DashboardEndpoints>();
}

internal sealed class DashboardEndpoints : IErpEndpoints
{
    private const int TrendPoints = 8;
    private const int ListSize = 6;
    private const int TopCategories = 6;

    public void Map(IEndpointRouteBuilder erp)
    {
        erp.MapGet("/dashboard", Summary)
            .WithName("GetDashboard")
            .WithTags("Dashboard")
            .WithSummary("Sales, collections, dues, stock and waiting approvals of the current business unit");
    }

    private static int RangeDays(string? range) => range switch
    {
        "today" => 1,
        "7d" => 7,
        "qtr" => 90,
        _ => 30,
    };

    private static async Task<DashboardSummary> Summary(
        string? range,
        string? chart,
        IEnumerable<IApprovalSource> sources,
        IPermissionService permissions,
        ErpDbContext db,
        CancellationToken ct)
    {
        var granted = await permissions.GetCurrentAsync(ct);
        bool Can(string feature) => granted.Has($"{feature}.{FeatureActions.View}");

        var today = DateOnly.FromDateTime(DateTime.Today);
        var days = RangeDays(range);
        var from = today.AddDays(1 - days);
        var previousFrom = from.AddDays(-days);

        var deliveries = db.SalesDeliveries.AsNoTracking().Where(d => d.IsActive && d.Status == ApprovalStatus.Approved);
        var collections = db.SalesCollections.AsNoTracking().Where(c => c.IsActive && c.Status == ApprovalStatus.Approved);
        var receives = db.PurchaseReceives.AsNoTracking().Where(r => r.IsActive && r.Status == ApprovalStatus.Approved);

        DashboardKpi? sales = null;
        if (Can(SalesMenu.SalesReport))
        {
            var daily = await Daily(deliveries.Where(d => d.DeliveryDate >= previousFrom)
                .GroupBy(d => d.DeliveryDate).Select(g => new DayAmount(g.Key, g.Sum(d => d.NetAmount))), ct);
            sales = Kpi(daily, from, today);
        }

        DashboardKpi? collected = null;
        if (Can(SalesMenu.CollectionReport))
        {
            var daily = await Daily(collections.Where(c => c.CollectionDate >= previousFrom)
                .GroupBy(c => c.CollectionDate).Select(g => new DayAmount(g.Key, g.Sum(c => c.CollectionAmount))), ct);
            collected = Kpi(daily, from, today);
        }

        DashboardDue? due = null;
        if (Can(SalesMenu.CustomerDue))
        {
            var bills = await deliveries.Where(d => d.PendingAmount > 0)
                .Select(d => new { d.DeliveryDate, d.PaymentTermDays, d.PendingAmount })
                .ToListAsync(ct);
            due = new DashboardDue(
                bills.Sum(b => b.PendingAmount),
                bills.Where(b => b.DeliveryDate.AddDays(b.PaymentTermDays) < today).Sum(b => b.PendingAmount));
        }

        var points = await ChartAsync(chart, today, Can(SalesMenu.SalesReport) ? deliveries : null,
            Can(ProcurementMenu.PurchaseReport) ? receives : null, ct);

        decimal? stockValue = null;
        List<DashboardCategory>? byCategory = null;
        int? outCount = null;
        List<DashboardStockOut>? outOfStock = null;
        if (Can(InventoryMenu.StockBalance))
        {
            var balances = db.StockBalances.AsNoTracking();
            stockValue = await balances.SumAsync(b => b.Value, ct);
            var categories = await balances
                .GroupBy(b => b.Item!.MinorCategory!.Category!.Name)
                .Select(g => new DashboardCategory(g.Key, g.Sum(b => b.Value)))
                .ToListAsync(ct);
            byCategory = [.. categories.Where(c => c.Value > 0).OrderByDescending(c => c.Value).Take(TopCategories)];

            var empty = balances
                .GroupBy(b => b.ItemId)
                .Where(g => g.Sum(b => b.Quantity) <= 0)
                .Select(g => new { ItemId = g.Key, OnHand = g.Sum(b => b.Quantity) });
            var items = db.Items.AsNoTracking().Where(i => i.IsActive)
                .Join(empty, i => i.Id, e => e.ItemId, (i, e) => new { i.Id, i.Code, i.Name, e.OnHand });
            outCount = await items.CountAsync(ct);
            outOfStock = await items.OrderBy(i => i.Name).Take(ListSize)
                .Select(i => new DashboardStockOut(i.Id, i.Code, i.Name, i.OnHand))
                .ToListAsync(ct);
        }

        var pending = new List<DashboardPending>();
        foreach (var source in sources.Where(s => Can(s.Feature)))
        {
            pending.AddRange((await source.Documents(db, ApprovalStatus.Pending, null).ToListAsync(ct))
                .Select(d => new DashboardPending(source.Feature, d.Id, d.Code, d.Party, d.Amount, d.RequestedBy, d.CreatedAt)));
        }

        return new DashboardSummary(sales, collected, due, stockValue, points, byCategory, outCount, outOfStock,
            pending.Count, [.. pending.OrderBy(p => p.CreatedAt).Take(ListSize)]);
    }

    private sealed record DayAmount(DateOnly Day, decimal Amount);

    private static async Task<Dictionary<DateOnly, decimal>> Daily(IQueryable<DayAmount> query, CancellationToken ct) =>
        await query.ToDictionaryAsync(d => d.Day, d => d.Amount, ct);

    private static decimal Sum(Dictionary<DateOnly, decimal> daily, DateOnly from, DateOnly to) =>
        daily.Where(d => d.Key >= from && d.Key <= to).Sum(d => d.Value);

    private static DashboardKpi Kpi(Dictionary<DateOnly, decimal> daily, DateOnly from, DateOnly to)
    {
        var days = to.DayNumber - from.DayNumber + 1;
        var size = Math.Max(1, (int)Math.Ceiling(days / (double)TrendPoints));
        var trend = new List<decimal>();
        for (var start = from; start <= to; start = start.AddDays(size))
        {
            var end = start.AddDays(size - 1);
            trend.Add(Sum(daily, start, end < to ? end : to));
        }

        return new DashboardKpi(Sum(daily, from, to), Sum(daily, from.AddDays(-days), from.AddDays(-1)), trend);
    }

    private static async Task<List<DashboardPoint>> ChartAsync(
        string? chart,
        DateOnly today,
        IQueryable<Core.Domain.Sales.SalesDelivery>? deliveries,
        IQueryable<Core.Domain.Procurement.PurchaseReceive>? receives,
        CancellationToken ct)
    {
        var weekly = chart == "30d";
        var starts = weekly
            ? Enumerable.Range(0, 5).Select(i => today.AddDays(-7 * (4 - i) - 6)).ToList()
            : Enumerable.Range(0, chart == "6m" ? 6 : 12)
                .Select(i => new DateOnly(today.Year, today.Month, 1).AddMonths(i - (chart == "6m" ? 5 : 11)))
                .ToList();
        var from = starts[0];

        var sales = deliveries is null
            ? null
            : await Daily(deliveries.Where(d => d.DeliveryDate >= from)
                .GroupBy(d => d.DeliveryDate).Select(g => new DayAmount(g.Key, g.Sum(d => d.NetAmount))), ct);
        var purchases = receives is null
            ? null
            : await Daily(receives.Where(r => r.ReceiveDate >= from)
                .GroupBy(r => r.ReceiveDate).Select(g => new DayAmount(g.Key, g.Sum(r => r.NetAmount))), ct);

        return [.. starts.Select((start, i) =>
        {
            var end = i + 1 < starts.Count ? starts[i + 1].AddDays(-1) : today;
            return new DashboardPoint(start,
                sales is null ? null : Sum(sales, start, end),
                purchases is null ? null : Sum(purchases, start, end));
        })];
    }
}
