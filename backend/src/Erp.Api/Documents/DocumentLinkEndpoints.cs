using Erp.Api.Approvals;
using Erp.Api.Procurement;
using Erp.Api.Sales;
using Erp.Core.Authorization;
using Erp.Core.Modules;
using Erp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Erp.Api.Documents;

public sealed record DocumentLink(
    string Feature, int Id, string Code, DateOnly Date, string? Party, decimal Amount, string Status, bool Current);

public static class DocumentLinkModule
{
    public static IServiceCollection AddDocumentLinkModule(this IServiceCollection services) =>
        services.AddSingleton<IErpEndpoints, DocumentLinkEndpoints>();
}

internal sealed class DocumentLinkEndpoints : IErpEndpoints
{
    private const int MaxDepth = 3;
    private const int MaxDocuments = 50;

    private static readonly HashSet<string> SharedDocuments = [SalesMenu.SalesCollection, ProcurementMenu.PurchasePayment];

    public void Map(IEndpointRouteBuilder erp)
    {
        erp.MapGet("/document-links", Links)
            .WithName("GetDocumentLinks")
            .WithTags("Documents")
            .WithSummary("The documents a sales or purchase document came from and the ones made from it");
    }

    private static async Task<List<(string Feature, int Id)>> NeighboursAsync(
        ErpDbContext db, string feature, int id, CancellationToken ct)
    {
        static (string, int) Of(string feature, int id) => (feature, id);
        switch (feature)
        {
            case SalesMenu.SalesQuotation:
                return [.. (await db.SalesOrders.Where(o => o.SalesQuotationId == id).Select(o => o.Id).ToListAsync(ct))
                    .Select(i => Of(SalesMenu.SalesOrder, i))];
            case SalesMenu.SalesOrder:
                var quotation = await db.SalesOrders.Where(o => o.Id == id).Select(o => o.SalesQuotationId).SingleOrDefaultAsync(ct);
                var deliveries = await db.SalesDeliveries.Where(d => d.OrderId == id).Select(d => d.Id).ToListAsync(ct);
                return [.. (quotation is { } q ? [Of(SalesMenu.SalesQuotation, q)] : Array.Empty<(string, int)>()),
                    .. deliveries.Select(i => Of(SalesMenu.SalesDelivery, i))];
            case SalesMenu.SalesDelivery:
                var order = await db.SalesDeliveries.Where(d => d.Id == id).Select(d => d.OrderId).SingleOrDefaultAsync(ct);
                var returns = await db.SalesReturns.Where(r => r.DeliveryId == id).Select(r => r.Id).ToListAsync(ct);
                var collections = await db.SalesCollections.Where(c => c.Lines.Any(l => l.DeliveryId == id)).Select(c => c.Id).ToListAsync(ct);
                return [.. (order is { } o ? [Of(SalesMenu.SalesOrder, o)] : Array.Empty<(string, int)>()),
                    .. returns.Select(i => Of(SalesMenu.SalesReturn, i)),
                    .. collections.Select(i => Of(SalesMenu.SalesCollection, i))];
            case SalesMenu.SalesReturn:
                var delivery = await db.SalesReturns.Where(r => r.Id == id).Select(r => r.DeliveryId).SingleOrDefaultAsync(ct);
                return delivery is { } d ? [Of(SalesMenu.SalesDelivery, d)] : [];
            case SalesMenu.SalesCollection:
                return [.. (await db.SalesCollections.Where(c => c.Id == id).SelectMany(c => c.Lines.Select(l => l.DeliveryId)).Distinct().ToListAsync(ct))
                    .Select(i => Of(SalesMenu.SalesDelivery, i))];
            case ProcurementMenu.PurchaseRequisition:
                return [.. (await db.PurchaseOrders.Where(o => o.RequisitionId == id).Select(o => o.Id).ToListAsync(ct))
                    .Select(i => Of(ProcurementMenu.PurchaseOrder, i))];
            case ProcurementMenu.PurchaseOrder:
                var requisition = await db.PurchaseOrders.Where(o => o.Id == id).Select(o => o.RequisitionId).SingleOrDefaultAsync(ct);
                var receives = await db.PurchaseReceives.Where(r => r.PurchaseOrderId == id).Select(r => r.Id).ToListAsync(ct);
                return [.. (requisition is { } r ? [Of(ProcurementMenu.PurchaseRequisition, r)] : Array.Empty<(string, int)>()),
                    .. receives.Select(i => Of(ProcurementMenu.PurchaseReceive, i))];
            case ProcurementMenu.PurchaseReceive:
                var purchaseOrder = await db.PurchaseReceives.Where(r => r.Id == id).Select(r => r.PurchaseOrderId).SingleOrDefaultAsync(ct);
                var purchaseReturns = await db.PurchaseReturns.Where(r => r.PurchaseReceiveId == id).Select(r => r.Id).ToListAsync(ct);
                var payments = await db.PurchasePayments.Where(p => p.Lines.Any(l => l.PurchaseReceiveId == id)).Select(p => p.Id).ToListAsync(ct);
                return [Of(ProcurementMenu.PurchaseOrder, purchaseOrder),
                    .. purchaseReturns.Select(i => Of(ProcurementMenu.PurchaseReturn, i)),
                    .. payments.Select(i => Of(ProcurementMenu.PurchasePayment, i))];
            case ProcurementMenu.PurchaseReturn:
                return [Of(ProcurementMenu.PurchaseReceive,
                    await db.PurchaseReturns.Where(r => r.Id == id).Select(r => r.PurchaseReceiveId).SingleOrDefaultAsync(ct))];
            case ProcurementMenu.PurchasePayment:
                return [.. (await db.PurchasePayments.Where(p => p.Id == id).SelectMany(p => p.Lines.Select(l => l.PurchaseReceiveId)).Distinct().ToListAsync(ct))
                    .Select(i => Of(ProcurementMenu.PurchaseReceive, i))];
            default:
                return [];
        }
    }

    private static async Task<List<DocumentLink>> Links(
        string feature,
        int id,
        IEnumerable<IApprovalSource> sources,
        IPermissionService permissions,
        ErpDbContext db,
        CancellationToken ct)
    {
        var found = new HashSet<(string Feature, int Id)> { (feature, id) };
        var frontier = new List<(string Feature, int Id)> { (feature, id) };
        for (var depth = 0; depth < MaxDepth && frontier.Count > 0 && found.Count < MaxDocuments; depth++)
        {
            var next = new List<(string, int)>();
            foreach (var (f, i) in frontier)
            {
                if (depth > 0 && SharedDocuments.Contains(f)) continue;
                foreach (var link in await NeighboursAsync(db, f, i, ct))
                {
                    if (found.Count < MaxDocuments && found.Add(link)) next.Add(link);
                }
            }

            frontier = next;
        }

        if (found.Count == 1) return [];
        var granted = await permissions.GetCurrentAsync(ct);
        var links = new List<DocumentLink>();
        foreach (var group in found.GroupBy(f => f.Feature))
        {
            var source = sources.FirstOrDefault(s => s.Feature == group.Key);
            if (source is null || !granted.Has($"{group.Key}.{FeatureActions.View}")) continue;
            var ids = group.Select(g => g.Id).ToList();
            links.AddRange((await source.Documents(db, null, ids).ToListAsync(ct)).Select(d => new DocumentLink(
                group.Key, d.Id, d.Code, d.Date, d.Party, d.Amount, ApprovalFlow.StatusKey(d.Status),
                group.Key == feature && d.Id == id)));
        }

        return [.. links.OrderBy(l => l.Date).ThenBy(l => l.Code)];
    }
}
