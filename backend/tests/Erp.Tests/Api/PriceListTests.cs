using System.Net;
using System.Net.Http.Json;
using Erp.Api.PartnerManagement;
using Erp.Api.Pricing;
using Erp.Api.Sales.PriceLists;
using Erp.Api.Sales.SalesOrders;
using Erp.Infrastructure.Persistence;
using Erp.Tests.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using static Erp.Tests.Api.ProcurementTestData;
using static Erp.Tests.Api.SalesTestData;

namespace Erp.Tests.Api;

[Collection(ApiCollection.Name)]
public sealed class PriceListTests(ApiFactory factory)
{
    private const string Url = "/api/erp/sales/price-lists";
    private const string ApplyUrl = "/api/erp/pricing/apply";

    private static DateOnly Day() => new DateOnly(2200, 1, 1).AddDays(Random.Shared.Next(0, 300_000));

    private static SavePriceListRequest List(DateOnly from, params SavePriceListLine[] lines) => new()
    {
        Code = null,
        Name = $"List {Unique()}",
        CustomerId = null,
        CustomerGroupId = null,
        PriceTypeId = null,
        ValidFrom = from,
        ValidTo = from,
        Remarks = null,
        Lines = lines,
    };

    private static SavePriceListLine Slab(int itemId, decimal quantity, decimal price) =>
        new() { ItemId = itemId, Quantity = quantity, Price = price };

    private static async Task<int> LookupAsync(string type, string code)
    {
        await using var db = ApiFactory.CreateDbContext();
        return await db.LookupValues.AcrossTenants()
            .Where(v => v.Code == code && v.LookupType!.Key == type)
            .Join(db.BusinessUnits.AcrossTenants().Where(u => u.Code == "DHK"), v => v.AccountId, u => u.AccountId, (v, _) => v.Id)
            .FirstAsync();
    }

    private static async Task<int> PricedItemAsync(Guid unitId, decimal salesPrice)
    {
        var id = await ItemAsync(unitId, 1m);
        await using var db = ApiFactory.CreateDbContext();
        await db.Items.AcrossTenants().Where(i => i.Id == id).ExecuteUpdateAsync(s => s.SetProperty(i => i.SalesPrice, salesPrice));
        return id;
    }

    private static async Task<int> CustomerOfAsync(Guid unitId, int groupId, int priceTypeId)
    {
        var id = await CustomerAsync(unitId);
        await using var db = ApiFactory.CreateDbContext();
        await db.Customers.AcrossTenants().Where(c => c.Id == id)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.GroupId, groupId).SetProperty(c => c.PriceTypeId, priceTypeId));
        return id;
    }

    private static async Task<IEnumerable<string>> ErrorKeysAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<ValidationProblemDetails>())!.Errors.Keys;
    }

    private static async Task<List<PricedLine>> ApplyAsync(HttpClient admin, PricingRequest request) =>
        [.. (await ReadAsync<PricingResult>(await admin.PostAsJsonAsync(ApplyUrl, request))).Lines];

    [Fact]
    public async Task The_most_specific_list_wins_and_slabs_follow_the_quantity()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var day = Day();
        var (dealer, wholesale) = (await LookupAsync(PartnerLookups.CustomerGroup, "DEALER"), await LookupAsync(PartnerLookups.PriceType, "WHOLESALE"));
        var customer = await CustomerOfAsync(factory.DhakaId, dealer, wholesale);
        var (item, own, plain) = (await PricedItemAsync(factory.DhakaId, 100m), await PricedItemAsync(factory.DhakaId, 60m), await PricedItemAsync(factory.DhakaId, 30m));

        await ReadAsync<PriceListDetail>(await admin.PostAsJsonAsync(Url, List(day, Slab(item, 1, 90m)) with { PriceTypeId = wholesale }));
        var group = await ReadAsync<PriceListDetail>(await admin.PostAsJsonAsync(Url,
            List(day, Slab(item, 1, 85m), Slab(item, 10, 80m)) with { CustomerGroupId = dealer }));
        await ReadAsync<PriceListDetail>(await admin.PostAsJsonAsync(Url, List(day, Slab(own, 1, 50m)) with { CustomerId = customer }));

        var forCustomer = await ApplyAsync(admin, new PricingRequest(day, customer, null,
            [new(item, 5), new(item, 12), new(own, 1), new(plain, 1)]));
        var byType = await ApplyAsync(admin, new PricingRequest(day, null, wholesale, [new(item, 1)]));
        var later = await ApplyAsync(admin, new PricingRequest(day.AddDays(1), customer, null, [new(item, 1)]));

        Assert.StartsWith("PL-", group.Code);
        Assert.Equal([85m, 80m, 50m, 30m], forCustomer.Select(l => l.Price));
        Assert.Equal(
            [PricingSources.PriceList, PricingSources.PriceList, PricingSources.PriceList, PricingSources.Item],
            forCustomer.Select(l => l.Source));
        Assert.Equal(group.Id, forCustomer[0].PriceListId);
        Assert.Equal(90m, Assert.Single(byType).Price);
        Assert.Equal((100m, PricingSources.Item), (Assert.Single(later).Price, later[0].Source));
    }

    [Fact]
    public async Task A_list_has_one_target_and_never_overlaps_an_active_list()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var day = Day();
        var regular = await LookupAsync(PartnerLookups.CustomerGroup, "CORPORATE");
        var item = await PricedItemAsync(factory.DhakaId, 10m);
        var list = List(day, Slab(item, 1, 9m)) with { CustomerGroupId = regular };

        var none = await ErrorKeysAsync(await admin.PostAsJsonAsync(Url, List(day, Slab(item, 1, 9m))));
        var twice = await ErrorKeysAsync(await admin.PostAsJsonAsync(Url, list with { Lines = [Slab(item, 1, 9m), Slab(item, 1, 8m)] }));
        var first = await ReadAsync<PriceListDetail>(await admin.PostAsJsonAsync(Url, list));
        var overlap = await ErrorKeysAsync(await admin.PostAsJsonAsync(Url, list));
        await admin.PostAsJsonAsync($"{Url}/status", new PartnerStatusRequest([first.Id], false));
        var second = await ReadAsync<PriceListDetail>(await admin.PostAsJsonAsync(Url, list));
        var reopen = await ErrorKeysAsync(await admin.PostAsJsonAsync($"{Url}/status", new PartnerStatusRequest([first.Id], true)));

        Assert.Contains("customerId", none);
        Assert.Contains("lines", twice);
        Assert.Contains("validFrom", overlap);
        Assert.True(second.IsActive);
        Assert.Contains("ids", reopen);
    }

    [Fact]
    public async Task A_list_used_by_an_order_keeps_its_prices()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var item = await PricedItemAsync(factory.DhakaId, 100m);
        var customer = await CustomerAsync(factory.DhakaId);
        var request = List(Today, Slab(item, 1, 70m)) with { CustomerId = customer, ValidTo = null };
        var list = await ReadAsync<PriceListDetail>(await admin.PostAsJsonAsync(Url, request));

        await ReadAsync<SalesOrderDetail>(await admin.PostAsJsonAsync(OrdersUrl,
            await OrderAsync(factory.DhakaId, OrderLine(item, 2, 70m)) with { CustomerId = customer }));
        var used = await admin.GetFromJsonAsync<PriceListDetail>($"{Url}/{list.Id}");
        var cheaper = await ErrorKeysAsync(await admin.PutAsJsonAsync($"{Url}/{list.Id}", request with { Lines = [Slab(item, 1, 60m)] }));
        var renamed = await ReadAsync<PriceListDetail>(await admin.PutAsJsonAsync($"{Url}/{list.Id}", request with { Name = "Renamed" }));

        Assert.False(list.IsUsed);
        Assert.True(used!.IsUsed);
        Assert.Contains("lines", cheaper);
        Assert.Equal(("Renamed", 70m), (renamed.Name, renamed.Lines[0].Price));
    }
}
