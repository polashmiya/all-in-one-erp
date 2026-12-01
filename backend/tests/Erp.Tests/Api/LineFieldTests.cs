using System.Net;
using System.Net.Http.Json;
using Erp.Api.Inventory;
using Erp.Api.Panel.Configuration;
using Erp.Api.Procurement;
using Erp.Api.Procurement.PurchaseOrders;
using Erp.Api.Sales;
using Erp.Api.Sales.SalesOrders;
using Erp.Infrastructure.Persistence;
using Erp.Metadata;
using Erp.Tests.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using static Erp.Tests.Api.ProcurementTestData;
using static Erp.Tests.Api.SalesTestData;

namespace Erp.Tests.Api;

[Collection(ApiCollection.Name)]
public sealed class LineFieldTests(ApiFactory factory)
{
    private static readonly string ConfigUrl = $"/api/erp/features/{SalesMenu.SalesOrder}/config";

    private async Task<string> PanelPathAsync()
    {
        await using var db = ApiFactory.CreateDbContext();
        var accountId = await db.BusinessUnits.AcrossTenants().Where(b => b.Id == factory.DhakaId).Select(b => b.AccountId).SingleAsync();
        return $"/api/panel/accounts/{accountId}/configuration/{SalesMenu.SalesOrder}";
    }

    private async Task<HttpClient> PanelClientAsync()
    {
        var login = await factory.PanelLoginAsync(factory.Seed.PanelAdmin.Email, factory.Seed.PanelAdmin.Password);
        return factory.CreateClient(login.AccessToken);
    }

    private static async Task<IEnumerable<string>> ErrorKeysAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<ValidationProblemDetails>())!.Errors.Keys;
    }

    [Fact]
    public async Task Line_fields_come_in_their_own_section_and_never_in_the_list()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);

        var config = (await admin.GetFromJsonAsync<FeatureConfig>(ConfigUrl))!;
        var sections = config.Tabs.SelectMany(t => t.Sections).ToList();
        var lines = Assert.Single(sections, s => s.Lines);

        Assert.Equal(LineSection.Key, lines.Key);
        Assert.Contains(lines.Fields, f => f.Key == "fobRate");
        Assert.DoesNotContain(sections.Where(s => !s.Lines).SelectMany(s => s.Fields), f => f.Key == "quantity");
        Assert.Equal(["itemId", "quantity", "price", "discount", "vatPercentage"], config.LineColumns);
        Assert.DoesNotContain(config.Columns, c => c.Key == "itemId");
    }

    [Fact]
    public async Task The_panel_settings_of_a_line_field_apply_to_every_line()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var item = await ItemAsync(factory.DhakaId, 1m);
        await using var cleanup = await FieldSettingsScope.ApplyAsync(
            factory.DhakaId,
            SalesMenu.SalesOrder,
            ("shelfLife", s => s.IsRequired = true),
            ("warrantyInMonth", s => s.IsVisible = false),
            ("sdPercentage", s => { s.InList = true; s.ListOrder = 5; }),
            ("price", s => s.InList = false));
        var line = OrderLine(item, 2, 100m) with { WarrantyInMonth = 12 };

        var config = (await admin.GetFromJsonAsync<FeatureConfig>(ConfigUrl))!;
        var missing = await ErrorKeysAsync(await admin.PostAsJsonAsync(OrdersUrl, await OrderAsync(factory.DhakaId, line, line)));
        var saved = await ReadAsync<SalesOrderDetail>(await admin.PostAsJsonAsync(
            OrdersUrl, await OrderAsync(factory.DhakaId, line with { ShelfLife = "6 months" })));

        Assert.Equal(["sdPercentage", "itemId", "quantity", "discount", "vatPercentage"], config.LineColumns);
        Assert.DoesNotContain(config.Tabs.SelectMany(t => t.Sections).SelectMany(s => s.Fields), f => f.Key == "warrantyInMonth");
        Assert.Contains("lines[0].shelfLife", missing);
        Assert.Contains("lines[1].shelfLife", missing);
        Assert.Equal(("6 months", 0), (saved.Lines[0].ShelfLife, saved.Lines[0].WarrantyInMonth));
    }

    [Theory]
    [InlineData(ProcurementMenu.PurchaseRequisition, new[] { "itemId", "quantity", "rate", "lineRemarks" })]
    [InlineData(ProcurementMenu.PurchaseOrder, new[] { "itemId", "quantity", "price", "discount", "vatPercentage", "specification" })]
    [InlineData(ProcurementMenu.PurchaseReceive, new[] { "itemId", "quantity", "price", "discount", "vatPercentage", "batch" })]
    [InlineData(ProcurementMenu.PurchaseReturn, new[] { "itemId", "quantity", "price", "discount", "vatPercentage", "batch" })]
    [InlineData(InventoryMenu.StockAdjustment, new[] { "itemId", "quantity", "rate", "lineRemarks" })]
    [InlineData(InventoryMenu.StockTransfer, new[] { "itemId", "quantity", "lineRemarks" })]
    public async Task Procurement_and_stock_screens_have_their_line_fields(string feature, string[] columns)
    {
        var login = await factory.ErpAdminLoginAsync();
        var admin = factory.CreateClient(login.AccessToken, factory.DhakaId);

        var config = (await admin.GetFromJsonAsync<FeatureConfig>($"/api/erp/features/{feature}/config"))!;

        var lines = Assert.Single(config.Tabs.SelectMany(t => t.Sections), s => s.Lines);
        Assert.Equal(columns, lines.Fields.Select(f => f.Key));
        Assert.Equal(columns, config.LineColumns);
    }

    [Fact]
    public async Task A_purchase_order_line_follows_its_field_settings()
    {
        var login = await factory.ErpAdminLoginAsync();
        var admin = factory.CreateClient(login.AccessToken, factory.DhakaId);
        var item = await ItemAsync(factory.DhakaId, 100m);
        await using var cleanup = await FieldSettingsScope.ApplyAsync(
            factory.DhakaId,
            ProcurementMenu.PurchaseOrder,
            ("specification", s => s.IsRequired = true),
            ("price", s => s.IsVisible = false));
        var line = PurchaseOrderTests.Line(item, 2) with { Price = 50m };

        var missing = await ErrorKeysAsync(await admin.PostAsJsonAsync(
            ProcurementOrdersUrl, await PurchaseOrderTests.OrderAsync(factory.DhakaId) with { Lines = [line] }));
        var saved = await ReadAsync<PurchaseOrderDetail>(await admin.PostAsJsonAsync(
            ProcurementOrdersUrl,
            await PurchaseOrderTests.OrderAsync(factory.DhakaId) with { Lines = [line with { Specification = "Grade A" }] }));

        Assert.Contains("lines[0].specification", missing);
        Assert.Equal((200m, "Grade A"), (saved.Lines[0].TotalAmount, saved.Lines[0].Specification));
    }

    [Fact]
    public async Task Line_fields_stay_in_the_lines_and_custom_fields_stay_out()
    {
        var client = await PanelClientAsync();
        var path = await PanelPathAsync();

        var moveOut = await client.PutAsJsonAsync($"{path}/fields/shelfLife", new FieldSettingValues { SectionKey = "basic" });
        var moveIn = await client.PutAsJsonAsync($"{path}/fields/dueLimit", new FieldSettingValues { SectionKey = LineSection.Key });
        var custom = await client.PostAsJsonAsync($"{path}/fields", new CreateCustomFieldRequest("Batch note", null, FieldTypes.Text, LineSection.Key, null));
        var editor = (await client.GetFromJsonAsync<FeatureConfigEditor>(path))!;
        var layout = new LayoutRequest(
            editor.Sections.GroupBy(s => s.TabKey).Select(tab => new LayoutTab(tab.Key, tab.Select(s => new LayoutSection(
                s.Key,
                editor.Fields.Where(f => (f.Override?.SectionKey ?? f.Base.SectionKey) == s.Key).Select(f => f.Key)
                    .Concat(s.Key == "basic" ? ["quantity"] : [])
                    .Where(f => s.Key == "basic" || f != "quantity")
                    .ToList())).ToList())).ToList());
        var arranged = await client.PutAsJsonAsync($"{path}/layout", layout);

        Assert.Equal(["sectionKey"], await ErrorKeysAsync(moveOut));
        Assert.Equal(["sectionKey"], await ErrorKeysAsync(moveIn));
        Assert.Equal(["sectionKey"], await ErrorKeysAsync(custom));
        Assert.Equal(["tabs"], await ErrorKeysAsync(arranged));
        Assert.True(editor.Fields.Single(f => f.Key == "shelfLife").CanList);
    }
}
