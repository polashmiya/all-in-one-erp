using System.Net;
using System.Net.Http.Json;
using Erp.Api.Audit;
using Erp.Api.Documents;
using Erp.Api.Endpoints;
using Erp.Api.Sales.SalesDeliveries;
using Erp.Api.Sales.SalesOrders;
using Erp.Tests.Infrastructure;
using static Erp.Tests.Api.ProcurementTestData;
using static Erp.Tests.Api.SalesTestData;

namespace Erp.Tests.Api;

[Collection(ApiCollection.Name)]
public sealed class RecordAuditAndLinkTests(ApiFactory factory)
{
    [Fact]
    public async Task An_order_shows_who_made_and_changed_it_and_its_deliveries()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var item = await StockedItemAsync(factory, admin, 5, 10m);
        var created = await ReadAsync<SalesOrderDetail>(
            await admin.PostAsJsonAsync(OrdersUrl, await OrderAsync(factory.DhakaId, OrderLine(item, 2, 100m))));
        var order = await ApproveAsync<SalesOrderDetail>(admin, OrdersUrl, created.Id);
        var delivery = await ReadAsync<SalesDeliveryDetail>(
            await admin.PostAsJsonAsync(DeliveriesUrl, await DeliveryOfAsync(factory.DhakaId, order, 1)));

        var audit = await admin.GetFromJsonAsync<RecordAudit>($"/api/erp/record-audit?feature=sales.sales-order&id={order.Id}");
        var links = await admin.GetFromJsonAsync<List<DocumentLink>>($"/api/erp/document-links?feature=sales.sales-delivery&id={delivery.Id}");
        var fromOrder = await admin.GetFromJsonAsync<List<DocumentLink>>($"/api/erp/document-links?feature=sales.sales-order&id={order.Id}");
        var unknown = await admin.GetAsync($"/api/erp/record-audit?feature=nothing&id={order.Id}");

        Assert.NotNull(audit!.CreatedBy);
        Assert.NotNull(audit.ModifiedAt);
        Assert.Equal(audit.CreatedBy, audit.ModifiedBy);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Contains(links!, l => l is { Feature: "sales.sales-order", Current: false } && l.Id == order.Id);
        Assert.Contains(links!, l => l is { Feature: "sales.sales-delivery", Current: true } && l.Id == delivery.Id);
        Assert.Contains(fromOrder!, l => l is { Feature: "sales.sales-delivery", Current: false } && l.Id == delivery.Id);
    }

    [Fact]
    public async Task A_collection_of_two_orders_does_not_link_the_other_order()
    {
        var admin = await SalesAdminAsync(factory, factory.DhakaId);
        var item = await StockedItemAsync(factory, admin, 5, 10m);
        var first = await ApprovedOrderAsync(admin, await OrderAsync(factory.DhakaId, OrderLine(item, 1, 100m)));
        var second = await ApprovedOrderAsync(admin,
            await OrderAsync(factory.DhakaId, OrderLine(item, 1, 100m)) with { CustomerId = first.CustomerId });
        var firstDelivery = await DeliveredAsync(admin, await DeliveryOfAsync(factory.DhakaId, first, 1));
        var secondDelivery = await DeliveredAsync(admin, await DeliveryOfAsync(factory.DhakaId, second, 1));
        await admin.PostAsJsonAsync(CollectionsUrl, Collection(first.CustomerId,
            Bill(firstDelivery.Id, firstDelivery.PendingAmount), Bill(secondDelivery.Id, secondDelivery.PendingAmount)));

        var links = await admin.GetFromJsonAsync<List<DocumentLink>>($"/api/erp/document-links?feature=sales.sales-order&id={first.Id}");

        Assert.Contains(links!, l => l.Feature == "sales.sales-collection");
        Assert.Contains(links!, l => l.Feature == "sales.sales-delivery" && l.Id == firstDelivery.Id);
        Assert.DoesNotContain(links!, l => l.Feature == "sales.sales-delivery" && l.Id == secondDelivery.Id);
    }

    private static async Task<SalesOrderDetail> ApprovedOrderAsync(HttpClient admin, SaveSalesOrderRequest request)
    {
        var order = await ReadAsync<SalesOrderDetail>(await admin.PostAsJsonAsync(OrdersUrl, request));
        return await ApproveAsync<SalesOrderDetail>(admin, OrdersUrl, order.Id);
    }

    [Fact]
    public async Task A_browser_error_is_accepted_without_a_sign_in()
    {
        var response = await factory.CreateClient().PostAsJsonAsync("/api/client-errors",
            new ClientErrorReport("erp", "Boom", "at x", "/sales", "1.0.0"));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }
}
