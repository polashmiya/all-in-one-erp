using Erp.Api.Sales;
using Erp.Core.Domain.Sales;
using Erp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Erp.Api.Pricing;

public static class PricingSources
{
    public const string Item = "item";
    public const string PriceList = "price-list";
    public const string Rule = "rule";
}

public static class PricingRewards
{
    public const string Percent = "percent";
    public const string Amount = "amount";
    public const string PerUnit = "unit";
    public const string FixedRate = "rate";
    public const string FreeItem = "free";

    public static readonly IReadOnlyList<string> All = [Percent, Amount, PerUnit, FixedRate, FreeItem];

    public static readonly IReadOnlyList<string> OnTotal = [Percent, Amount];
}

public static class PricingScopes
{
    public const string Line = "line";
    public const string Order = "order";
    public const string Quantity = "quantity";
    public const string Amount = "amount";
    public const string EachLine = "line";
    public const string AllLines = "all";

    public static readonly IReadOnlyList<string> AppliesOn = [Line, Order];
    public static readonly IReadOnlyList<string> SlabOn = [Quantity, Amount];
    public static readonly IReadOnlyList<string> CountedOn = [EachLine, AllLines];
}

public sealed record PricingLine(int ItemId, decimal Quantity, decimal? Price = null);

public sealed record PricingRequest(
    DateOnly Date,
    int? CustomerId,
    int? PriceTypeId,
    IReadOnlyList<PricingLine> Lines,
    string? Feature = null,
    int? PaymentTypeId = null);

public sealed record PricedLine(
    int ItemId,
    decimal Price,
    string Source,
    int? PriceListId,
    string? PriceListName,
    int? PriceListLineId,
    decimal Discount,
    decimal OrderDiscount,
    int? RuleId,
    string? RuleName);

public sealed record FreeLine(
    int LineIndex, int ItemId, string ItemCode, string ItemName, string UomName, decimal Quantity, int RuleId, string RuleName);

public sealed record PricingResult(
    IReadOnlyList<PricedLine> Lines, IReadOnlyList<FreeLine> FreeLines, int? OrderRuleId, string? OrderRuleName, decimal OrderDiscount);

public sealed record DocumentLineFacts(int Sequence, int ItemId, decimal Quantity, decimal Price, decimal Discount, bool IsOffer);

public static class PricingEngine
{
    private sealed record ItemFacts(
        int UomId, decimal Price, string Code, string Name, string UomName, Dictionary<string, int?> Facts);

    private sealed record Reward(PricingRule Rule, PricingRuleSlab Slab, decimal Discount, decimal FreeQuantity, int ItemRank, int CustomerRank);

    public static async Task<PricingResult> PriceAsync(ErpDbContext db, PricingRequest request, CancellationToken cancellationToken)
    {
        var customer = request.CustomerId is { } customerId
            ? await db.Customers.AsNoTracking().Where(c => c.Id == customerId)
                .Select(c => new { c.Id, c.GroupId, c.PriceTypeId, c.TerritoryId }).FirstOrDefaultAsync(cancellationToken)
            : null;
        var priceTypeId = request.PriceTypeId ?? customer?.PriceTypeId;
        var itemIds = request.Lines.Select(l => l.ItemId).Distinct().ToList();

        var items = await db.Items.AsNoTracking().Where(i => itemIds.Contains(i.Id))
            .Select(i => new
            {
                i.Id, i.UomId, i.SalesPrice, i.Code, i.Name, UomName = i.Uom!.Name,
                i.MinorCategoryId, i.SubCategoryId, i.CategoryId, i.DepartmentId, i.SupplierId,
            })
            .ToDictionaryAsync(i => i.Id, i => new ItemFacts(i.UomId, i.SalesPrice ?? 0, i.Code, i.Name, i.UomName, new()
            {
                [PricingTargets.Item] = i.Id,
                [PricingTargets.MinorCategory] = i.MinorCategoryId,
                [PricingTargets.SubCategory] = i.SubCategoryId,
                [PricingTargets.Category] = i.CategoryId,
                [PricingTargets.Department] = i.DepartmentId,
                [PricingTargets.Supplier] = i.SupplierId,
            }), cancellationToken);

        var listed = await ListPricesAsync(db, request, customer?.Id, customer?.GroupId, priceTypeId, itemIds, items, cancellationToken);
        var prices = request.Lines.Select((l, i) => l.Price ?? listed[i].Price).ToList();
        var amounts = request.Lines.Select((l, i) => SalesPricing.Round(l.Quantity * prices[i])).ToList();

        var customerFacts = new Dictionary<string, int?>
        {
            [PricingTargets.Customer] = customer?.Id,
            [PricingTargets.CustomerGroup] = customer?.GroupId,
            [PricingTargets.PriceType] = priceTypeId,
            [PricingTargets.Territory] = customer?.TerritoryId,
            [PricingTargets.PaymentType] = request.PaymentTypeId,
        };
        var rules = (await RulesAsync(db, request.Feature, request.Date, cancellationToken))
            .Where(r => Matches(r, PricingSides.Customer, customerFacts) && Matches(r, PricingSides.Document, customerFacts))
            .ToList();
        bool ItemMatches(PricingRule rule, int index) =>
            items.TryGetValue(request.Lines[index].ItemId, out var item) && Matches(rule, PricingSides.Item, item.Facts);

        var lineRewards = new Reward?[request.Lines.Count];
        foreach (var rule in rules.Where(r => r.AppliesOn == PricingScopes.Line))
        {
            var matching = Enumerable.Range(0, request.Lines.Count).Where(i => ItemMatches(rule, i)).ToList();
            foreach (var index in matching)
            {
                var counted = rule.CountedOn == PricingScopes.AllLines ? matching : [index];
                var reward = LineReward(rule, index, counted, request.Lines, prices, amounts);
                if (reward is not null && Better(reward, lineRewards[index])) lineRewards[index] = reward;
            }
        }

        var exclusive = lineRewards.OfType<Reward>().Where(r => r.Rule.IsExclusive)
            .OrderBy(r => r.Rule.Priority).ThenBy(r => r.Rule.Id).FirstOrDefault()?.Rule;
        if (exclusive is not null)
        {
            for (var i = 0; i < lineRewards.Length; i++)
                if (lineRewards[i]?.Rule.Id != exclusive.Id) lineRewards[i] = null;
        }

        var lineDiscounts = lineRewards.Select(r => r?.Discount ?? 0).ToList();
        var order = exclusive is null ? OrderReward(rules, request.Lines, amounts, lineDiscounts, ItemMatches) : null;
        if (order?.Reward.Rule.IsExclusive == true)
        {
            Array.Clear(lineRewards);
            lineDiscounts = [.. lineDiscounts.Select(_ => 0m)];
            order = OrderReward([order.Reward.Rule], request.Lines, amounts, lineDiscounts, ItemMatches);
        }

        var shares = new decimal[request.Lines.Count];
        if (order is not null)
        {
            var weights = order.Matching.Select(i => amounts[i] - lineDiscounts[i]).ToList();
            var split = SalesPricing.Shares(order.Reward.Discount, weights);
            for (var n = 0; n < order.Matching.Count; n++) shares[order.Matching[n]] = split[n];
        }

        var lines = request.Lines.Select((line, i) =>
        {
            var rule = lineRewards[i]?.Rule ?? (shares[i] > 0 ? order!.Reward.Rule : null);
            return listed[i] with
            {
                Price = prices[i],
                Discount = lineDiscounts[i],
                OrderDiscount = shares[i],
                RuleId = rule?.Id,
                RuleName = rule?.Name,
            };
        }).ToList();

        var free = lineRewards
            .Select((reward, index) => (reward, index))
            .Where(x => x.reward is { FreeQuantity: > 0 })
            .GroupBy(x => (x.reward!.Rule.Id, x.reward.Rule.CountedOn == PricingScopes.AllLines ? -1 : x.index))
            .Select(g => g.First())
            .Select(x =>
            {
                var itemId = x.reward!.Slab.FreeItemId ?? request.Lines[x.index].ItemId;
                var item = x.reward.Slab.FreeItem;
                var facts = items.GetValueOrDefault(itemId);
                return new FreeLine(
                    x.index, itemId, item?.Code ?? facts?.Code ?? "", item?.Name ?? facts?.Name ?? "",
                    item?.Uom?.Name ?? facts?.UomName ?? "", x.reward.FreeQuantity, x.reward.Rule.Id, x.reward.Rule.Name);
            })
            .ToList();

        return new PricingResult(lines, free, order?.Reward.Rule.Id, order?.Reward.Rule.Name, order?.Reward.Discount ?? 0);
    }

    public static async Task RecordAsync(
        ErpDbContext db, string feature, int documentId, Guid accountId, Guid businessUnitId, DateOnly date, int customerId,
        int? priceTypeId, int? paymentTypeId, IReadOnlyList<DocumentLineFacts> lines, CancellationToken cancellationToken)
    {
        await db.PricingAdjustments.Where(a => a.Feature == feature && a.DocumentId == documentId).ExecuteDeleteAsync(cancellationToken);
        var paid = lines.Where(l => !l.IsOffer).ToList();
        var request = new PricingRequest(
            date, customerId, priceTypeId, [.. paid.Select(l => new PricingLine(l.ItemId, l.Quantity, l.Price))], feature, paymentTypeId);
        var listed = (await PriceAsync(db, request with
        {
            Lines = [.. paid.Select(l => new PricingLine(l.ItemId, l.Quantity))],
            Feature = null,
        }, cancellationToken)).Lines;
        var result = await PriceAsync(db, request, cancellationToken);

        void Add(int sequence, string kind, int sourceId, int? sourceLineId, decimal amount) =>
            db.PricingAdjustments.Add(new PricingAdjustment
            {
                AccountId = accountId,
                BusinessUnitId = businessUnitId,
                Feature = feature,
                DocumentId = documentId,
                LineSequence = sequence,
                SourceKind = kind,
                SourceId = sourceId,
                SourceLineId = sourceLineId,
                Amount = amount,
            });

        for (var i = 0; i < paid.Count; i++)
        {
            var priced = result.Lines[i];
            if (listed[i].PriceListId is { } listId && paid[i].Price == listed[i].Price)
                Add(paid[i].Sequence, PricingSources.PriceList, listId, listed[i].PriceListLineId, listed[i].Price);
            var discount = priced.Discount + priced.OrderDiscount;
            if (priced.RuleId is { } ruleId && discount > 0 && Math.Abs(paid[i].Discount - discount) < 0.01m)
                Add(paid[i].Sequence, PricingSources.Rule, ruleId, null, discount);
        }

        var offers = lines.Where(l => l.IsOffer).ToList();
        foreach (var free in result.FreeLines)
        {
            if (offers.FirstOrDefault(o => o.ItemId == free.ItemId && o.Quantity == free.Quantity) is { } offer)
            {
                offers.Remove(offer);
                Add(offer.Sequence, PricingSources.Rule, free.RuleId, null, 0);
            }
        }
    }

    public static Task<bool> IsUsedAsync(ErpDbContext db, string sourceKind, int sourceId, CancellationToken cancellationToken) =>
        db.PricingAdjustments.AnyAsync(a => a.SourceKind == sourceKind && a.SourceId == sourceId, cancellationToken);

    private static async Task<List<PricedLine>> ListPricesAsync(
        ErpDbContext db, PricingRequest request, int? ownerId, int? groupId, int? priceTypeId, List<int> itemIds,
        Dictionary<int, ItemFacts> items, CancellationToken cancellationToken)
    {
        var date = request.Date;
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
            var empty = new PricedLine(line.ItemId, 0, PricingSources.Item, null, null, null, 0, 0, null, null);
            if (!items.TryGetValue(line.ItemId, out var item)) return empty;
            foreach (var list in ranked)
            {
                var slab = list.Lines
                    .Where(l => l.ItemId == line.ItemId && l.UomId == item.UomId && l.FromQuantity <= line.Quantity)
                    .MaxBy(l => l.FromQuantity);
                if (slab is not null)
                    return empty with { Price = slab.Price, Source = PricingSources.PriceList, PriceListId = list.Id, PriceListName = list.Name, PriceListLineId = slab.Id };
            }

            return empty with { Price = item.Price };
        })];
    }

    private static Task<List<PricingRule>> RulesAsync(
        ErpDbContext db, string? feature, DateOnly date, CancellationToken cancellationToken)
    {
        var rules = db.PricingRules.AsNoTracking()
            .Include(r => r.Targets)
            .Include(r => r.Slabs).ThenInclude(s => s.FreeItem).ThenInclude(i => i!.Uom)
            .Where(r => r.IsActive && r.ValidFrom <= date && (r.ValidTo == null || r.ValidTo >= date));
        rules = feature switch
        {
            SalesMenu.SalesQuotation => rules.Where(r => r.ForQuotation),
            SalesMenu.SalesOrder => rules.Where(r => r.ForOrder),
            SalesMenu.SalesDelivery => rules.Where(r => r.ForDelivery),
            _ => rules.Where(_ => false),
        };
        return rules.ToListAsync(cancellationToken);
    }

    private static bool Matches(PricingRule rule, string side, Dictionary<string, int?> facts) =>
        rule.Targets
            .Where(t => PricingTargets.Find(t.Kind)?.Side == side)
            .GroupBy(t => t.Kind)
            .All(kind => facts.GetValueOrDefault(kind.Key) is { } fact && kind.Any(t => t.ValueId == fact));

    private static int Rank(PricingRule rule, string side) =>
        rule.Targets.Select(t => PricingTargets.Find(t.Kind)).Where(k => k?.Side == side).Select(k => k!.Rank).DefaultIfEmpty(0).Max();

    private static PricingRuleSlab? Slab(PricingRule rule, decimal measure) =>
        rule.Slabs.Where(s => s.FromValue <= measure).MaxBy(s => s.FromValue);

    private static Reward? LineReward(
        PricingRule rule, int index, IReadOnlyList<int> counted, IReadOnlyList<PricingLine> lines, IReadOnlyList<decimal> prices,
        IReadOnlyList<decimal> amounts)
    {
        var measure = rule.SlabOn == PricingScopes.Amount ? counted.Sum(i => amounts[i]) : counted.Sum(i => lines[i].Quantity);
        if (Slab(rule, measure) is not { } slab) return null;

        var quantity = lines[index].Quantity;
        var amount = amounts[index];
        var discount = slab.Reward switch
        {
            PricingRewards.Percent => SalesPricing.Round(amount * slab.Value / 100),
            PricingRewards.Amount => counted.Count > 1
                ? SalesPricing.Shares(slab.Value, [.. counted.Select(i => amounts[i])])[counted.ToList().IndexOf(index)]
                : slab.Value,
            PricingRewards.PerUnit => SalesPricing.Round(slab.Value * quantity),
            PricingRewards.FixedRate => SalesPricing.Round(Math.Max(0, prices[index] - slab.Value) * quantity),
            _ => 0,
        };
        var free = slab.Reward != PricingRewards.FreeItem ? 0
            : slab.ForEvery && slab.FromValue > 0 ? Math.Floor(measure / slab.FromValue) * slab.FreeQuantity
            : slab.FreeQuantity;

        return new Reward(rule, slab, Math.Min(discount, amount), free, Rank(rule, PricingSides.Item), Rank(rule, PricingSides.Customer));
    }

    private static bool Better(Reward candidate, Reward? current) =>
        current is null || Order(candidate).CompareTo(Order(current)) < 0;

    private static (int, int, int, decimal, int) Order(Reward r) =>
        (r.Rule.Priority, -r.ItemRank, -r.CustomerRank, -r.Discount, r.Rule.Id);

    private sealed record OrderResult(Reward Reward, List<int> Matching);

    private static OrderResult? OrderReward(
        IEnumerable<PricingRule> rules, IReadOnlyList<PricingLine> lines, IReadOnlyList<decimal> amounts,
        IReadOnlyList<decimal> lineDiscounts, Func<PricingRule, int, bool> itemMatches)
    {
        OrderResult? best = null;
        foreach (var rule in rules.Where(r => r.AppliesOn == PricingScopes.Order))
        {
            var matching = Enumerable.Range(0, lines.Count).Where(i => itemMatches(rule, i)).ToList();
            var total = matching.Sum(i => amounts[i] - lineDiscounts[i]);
            var measure = rule.SlabOn == PricingScopes.Amount ? total : matching.Sum(i => lines[i].Quantity);
            if (matching.Count == 0 || Slab(rule, measure) is not { } slab) continue;

            var discount = slab.Reward switch
            {
                PricingRewards.Percent => SalesPricing.Round(total * slab.Value / 100),
                PricingRewards.Amount => slab.Value,
                _ => 0,
            };
            var reward = new Reward(rule, slab, Math.Min(discount, total), 0, Rank(rule, PricingSides.Item), Rank(rule, PricingSides.Customer));
            if (Better(reward, best?.Reward)) best = new OrderResult(reward, matching);
        }

        return best;
    }
}
