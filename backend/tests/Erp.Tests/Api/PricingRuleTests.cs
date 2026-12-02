using System.Net;
using System.Net.Http.Json;
using Erp.Api.Pricing;
using Erp.Api.Sales;
using Erp.Api.Sales.PricingRules;
using Erp.Api.Sales.SalesOrders;
using Erp.Infrastructure.Persistence;
using Erp.Tests.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using static Erp.Tests.Api.ProcurementTestData;
using static Erp.Tests.Api.SalesTestData;

namespace Erp.Tests.Api;

[Collection(ApiCollection.Name)]
public sealed class PricingRuleTests(ApiFactory factory)
{
    private const string Url = "/api/erp/sales/pricing-rules";
    private const string ApplyUrl = "/api/erp/pricing/apply";

    private static DateOnly Day() => new DateOnly(2200, 1, 1).AddDays(Random.Shared.Next(0, 300_000));

    private static SavePricingRuleRequest Rule(DateOnly from, params SavePricingRuleSlab[] slabs) => new()
    {
        Code = null,
        Name = $"Rule {Unique()}",
        ValidFrom = from,
        ValidTo = from,
        Priority = 10,
        IsExclusive = false,
        AppliesOn = PricingScopes.Line,
        SlabOn = PricingScopes.Quantity,
        CountedOn = PricingScopes.EachLine,
        ForQuotation = true,
        ForOrder = true,
        ForDelivery = true,
        Remarks = null,
        Targets = [],
        Slabs = slabs,
    };

    private static SavePricingRuleSlab Percent(decimal from, decimal value) => new()
    {
        FromValue = from, Reward = PricingRewards.Percent, Value = value, FreeItemId = null, FreeQuantity = null, ForEvery = false,
    };

    private static async Task<int> CategoryOfAsync(int itemId)
    {
        await using var db = ApiFactory.CreateDbContext();
        return await db.Items.AcrossTenants().Where(i => i.Id == itemId).Select(i => i.CategoryId).SingleAsync();
    }

    private static async Task<PricingResult> ApplyAsync(HttpClient admin, DateOnly day, int? customerId, params PricingLine[] lines) =>
        await ReadAsync<PricingResult>(await admin.PostAsJsonAsync(ApplyUrl,
            new PricingRequest(day, customerId, null, lines, SalesMenu.SalesOrder)));

    private async Task<PricingRuleDetail> SaveAsync(HttpClient admin, SavePricingRuleRequest rule) =>
        await ReadAsync<PricingRuleDetail>(await admin.PostAsJsonAsync(Url, rule));

    [Fact]
    public async Task A_category_slab_gives_a_discount_and_a_more_specific_rule_wins()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var day = Day();
        var (item, other) = (await ItemAsync(factory.DhakaId, 1m), await ItemAsync(factory.DhakaId, 1m));
        var customer = await CustomerAsync(factory.DhakaId);
        var category = await CategoryOfAsync(item);

        var slabs = await SaveAsync(admin, Rule(day, Percent(1, 5), Percent(10, 10)) with
        {
            Targets = [new(PricingTargets.Category, category)],
        });
        var special = await SaveAsync(admin, Rule(day, Percent(1, 20)) with
        {
            Targets = [new(PricingTargets.Customer, customer), new(PricingTargets.Item, item)],
        });

        var mine = await ApplyAsync(admin, day, customer, new PricingLine(item, 2, 100m), new PricingLine(other, 12, 50m));
        var anyone = await ApplyAsync(admin, day, null, new PricingLine(item, 2, 100m));

        Assert.StartsWith("PR-", slabs.Code);
        Assert.Equal([40m, 60m], mine.Lines.Select(l => l.Discount));
        Assert.Equal([special.Id, slabs.Id], mine.Lines.Select(l => l.RuleId));
        Assert.Equal((10m, slabs.Id), (anyone.Lines[0].Discount, anyone.Lines[0].RuleId));
    }

    [Fact]
    public async Task Buy_ten_get_one_free_repeats_and_an_order_rule_shares_its_discount()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var day = Day();
        var item = await ItemAsync(factory.DhakaId, 1m);
        var customer = await CustomerAsync(factory.DhakaId);

        var free = await SaveAsync(admin, Rule(day, new SavePricingRuleSlab
        {
            FromValue = 10, Reward = PricingRewards.FreeItem, Value = null, FreeItemId = null, FreeQuantity = 1, ForEvery = true,
        }) with { Targets = [new(PricingTargets.Item, item)] });
        var total = await SaveAsync(admin, Rule(day, Percent(1000, 5)) with
        {
            AppliesOn = PricingScopes.Order,
            SlabOn = PricingScopes.Amount,
            Targets = [new(PricingTargets.Customer, customer)],
        });

        var result = await ApplyAsync(admin, day, customer, new PricingLine(item, 25, 100m));

        var line = Assert.Single(result.FreeLines);
        Assert.Equal((item, 2m, free.Id, 0), (line.ItemId, line.Quantity, line.RuleId, line.LineIndex));
        Assert.Equal((total.Id, 125m), (result.OrderRuleId, result.OrderDiscount));
        Assert.Equal((0m, 125m), (result.Lines[0].Discount, result.Lines[0].OrderDiscount));
    }

    [Fact]
    public async Task An_exclusive_rule_stops_the_others_and_an_ended_rule_is_not_used()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var day = Day();
        var item = await ItemAsync(factory.DhakaId, 1m);
        var customer = await CustomerAsync(factory.DhakaId);

        var only = await SaveAsync(admin, Rule(day, Percent(1, 10)) with
        {
            IsExclusive = true,
            Targets = [new(PricingTargets.Item, item)],
        });
        await SaveAsync(admin, Rule(day, Percent(1, 5)) with
        {
            AppliesOn = PricingScopes.Order,
            SlabOn = PricingScopes.Amount,
            Targets = [new(PricingTargets.Customer, customer)],
        });

        var result = await ApplyAsync(admin, day, customer, new PricingLine(item, 1, 100m));
        var later = await ApplyAsync(admin, day.AddDays(1), customer, new PricingLine(item, 1, 100m));
        var quotation = await ReadAsync<PricingResult>(await admin.PostAsJsonAsync(ApplyUrl,
            new PricingRequest(day, customer, null, [new(item, 1, 100m)], SalesMenu.SalesReturn)));

        Assert.Equal((10m, only.Id, 0m), (result.Lines[0].Discount, result.Lines[0].RuleId, result.OrderDiscount));
        Assert.Equal((0m, (int?)null, 0m), (later.Lines[0].Discount, later.Lines[0].RuleId, later.OrderDiscount));
        Assert.Null(quotation.Lines[0].RuleId);
    }

    [Fact]
    public async Task A_rule_used_by_an_order_keeps_its_slabs()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var item = await ItemAsync(factory.DhakaId, 1m);
        var customer = await CustomerAsync(factory.DhakaId);
        var request = Rule(Today, Percent(1, 10)) with { ValidTo = null, Targets = [new(PricingTargets.Customer, customer)] };
        var rule = await SaveAsync(admin, request);

        await ReadAsync<SalesOrderDetail>(await admin.PostAsJsonAsync(OrdersUrl,
            await OrderAsync(factory.DhakaId, OrderLine(item, 2, 100m) with { DiscountAmount = 20m, IsAmountWiseDiscount = true })
                with { CustomerId = customer }));
        var used = await admin.GetFromJsonAsync<PricingRuleDetail>($"{Url}/{rule.Id}");
        var changed = await admin.PutAsJsonAsync($"{Url}/{rule.Id}", request with { Slabs = [Percent(1, 15)] });
        var renamed = await ReadAsync<PricingRuleDetail>(await admin.PutAsJsonAsync($"{Url}/{rule.Id}", request with { Name = "Renamed" }));

        Assert.False(rule.IsUsed);
        Assert.True(used!.IsUsed);
        Assert.Equal(HttpStatusCode.BadRequest, changed.StatusCode);
        Assert.Contains("slabs", (await changed.Content.ReadFromJsonAsync<ValidationProblemDetails>())!.Errors.Keys);
        Assert.Equal(("Renamed", 10m), (renamed.Name, renamed.Slabs[0].Value));
    }
}
