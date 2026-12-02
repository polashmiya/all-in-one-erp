using Erp.Core.Domain.Sales;
using Erp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Erp.Api.Pricing;

public static class PricingSources
{
    public const string Item = "item";
    public const string PriceList = "price-list";
}

public sealed record PricingLine(int ItemId, decimal Quantity);

public sealed record PricingRequest(DateOnly Date, int? CustomerId, int? PriceTypeId, IReadOnlyList<PricingLine> Lines);

public sealed record PricedLine(
    int ItemId, decimal Price, string Source, int? PriceListId, string? PriceListName, int? PriceListLineId);

public static class PricingEngine
{
    public static async Task<IReadOnlyList<PricedLine>> PriceAsync(
        ErpDbContext db, PricingRequest request, CancellationToken cancellationToken)
    {
        var customer = request.CustomerId is { } customerId
            ? await db.Customers.AsNoTracking().Where(c => c.Id == customerId)
                .Select(c => new { c.Id, c.GroupId, c.PriceTypeId }).FirstOrDefaultAsync(cancellationToken)
            : null;
        int? groupId = customer?.GroupId;
        var priceTypeId = request.PriceTypeId ?? customer?.PriceTypeId;
        int? ownerId = customer?.Id;
        var itemIds = request.Lines.Select(l => l.ItemId).Distinct().ToList();
        var date = request.Date;

        var items = await db.Items.AsNoTracking().Where(i => itemIds.Contains(i.Id))
            .ToDictionaryAsync(i => i.Id, i => (i.UomId, Price: i.SalesPrice ?? 0), cancellationToken);
        var lists = await db.PriceLists.AsNoTracking()
            .Where(p => p.IsActive && p.ValidFrom <= date && (p.ValidTo == null || p.ValidTo >= date) &&
                ((ownerId != null && p.CustomerId == ownerId) ||
                    (groupId != null && p.CustomerGroupId == groupId) ||
                    (priceTypeId != null && p.PriceTypeId == priceTypeId)))
            .Select(p => new
            {
                p.Id,
                p.Name,
                Rank = p.CustomerId != null ? 3 : p.CustomerGroupId != null ? 2 : 1,
                Lines = p.Lines.Where(l => itemIds.Contains(l.ItemId)).ToList(),
            })
            .ToListAsync(cancellationToken);
        var ranked = lists.OrderByDescending(p => p.Rank).ToList();

        return [.. request.Lines.Select(line =>
        {
            if (!items.TryGetValue(line.ItemId, out var item)) return new PricedLine(line.ItemId, 0, PricingSources.Item, null, null, null);
            foreach (var list in ranked)
            {
                var slab = list.Lines
                    .Where(l => l.ItemId == line.ItemId && l.UomId == item.UomId && l.FromQuantity <= line.Quantity)
                    .MaxBy(l => l.FromQuantity);
                if (slab is not null) return new PricedLine(line.ItemId, slab.Price, PricingSources.PriceList, list.Id, list.Name, slab.Id);
            }

            return new PricedLine(line.ItemId, item.Price, PricingSources.Item, null, null, null);
        })];
    }

    public static async Task RecordAsync(
        ErpDbContext db, string feature, int documentId, Guid accountId, Guid businessUnitId, PricingRequest request,
        IReadOnlyList<decimal?> prices, CancellationToken cancellationToken)
    {
        await db.PricingAdjustments.Where(a => a.Feature == feature && a.DocumentId == documentId).ExecuteDeleteAsync(cancellationToken);
        var priced = await PriceAsync(db, request, cancellationToken);
        for (var i = 0; i < priced.Count; i++)
        {
            if (priced[i].PriceListId is not { } listId || prices[i] != priced[i].Price) continue;
            db.PricingAdjustments.Add(new PricingAdjustment
            {
                AccountId = accountId,
                BusinessUnitId = businessUnitId,
                Feature = feature,
                DocumentId = documentId,
                LineSequence = i + 1,
                SourceKind = PricingSources.PriceList,
                SourceId = listId,
                SourceLineId = priced[i].PriceListLineId,
                Amount = priced[i].Price,
            });
        }
    }

    public static Task<bool> IsUsedAsync(ErpDbContext db, string sourceKind, int sourceId, CancellationToken cancellationToken) =>
        db.PricingAdjustments.AnyAsync(a => a.SourceKind == sourceKind && a.SourceId == sourceId, cancellationToken);
}
