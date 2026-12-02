using System.Net.Http.Json;
using Erp.Api.Dashboard;
using Erp.Tests.Infrastructure;
using static Erp.Tests.Api.SalesTestData;

namespace Erp.Tests.Api;

[Collection(ApiCollection.Name)]
public sealed class DashboardTests(ApiFactory factory)
{
    private static async Task<DashboardSummary> SummaryAsync(HttpClient admin, string range = "today", string chart = "12m") =>
        (await admin.GetFromJsonAsync<DashboardSummary>($"/api/erp/dashboard?range={range}&chart={chart}"))!;

    [Fact]
    public async Task An_approved_delivery_shows_in_sales_due_chart_and_out_of_stock()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var item = await StockedItemAsync(factory, admin, 2, 40m);
        var before = await SummaryAsync(admin);

        var delivery = await DeliveredAsync(admin, await DeliveryAsync(factory.DhakaId, DeliveryLine(item, 2, 100m)));
        var after = await SummaryAsync(admin);

        Assert.Equal(before.Sales!.Value + delivery.NetAmount, after.Sales!.Value);
        Assert.Equal(before.CustomerDue!.Amount + delivery.PendingAmount, after.CustomerDue!.Amount);
        Assert.Equal(before.Chart[^1].Sales + delivery.NetAmount, after.Chart[^1].Sales);
        Assert.Equal(12, after.Chart.Count);
        Assert.Equal(before.OutOfStockCount + 1, after.OutOfStockCount);
        Assert.NotNull(after.StockValue);
        Assert.NotEmpty(after.Sales.Trend);
    }

    [Theory]
    [InlineData("7d", "6m", 6)]
    [InlineData("30d", "30d", 5)]
    [InlineData("qtr", "12m", 12)]
    public async Task Every_range_and_chart_period_works(string range, string chart, int points)
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var summary = await SummaryAsync(admin, range, chart);

        Assert.Equal(points, summary.Chart.Count);
        Assert.True(summary.Sales!.Trend.Count <= 8);
    }
}
