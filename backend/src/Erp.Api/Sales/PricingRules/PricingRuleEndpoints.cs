using Erp.Core.Domain;
using Erp.Api.Documents;
using Erp.Api.PartnerManagement;
using Erp.Api.Pricing;
using Erp.Core.Authorization;
using Erp.Core.Domain.Sales;
using Erp.Core.Tenancy;
using Erp.Core.Validation;
using Erp.Infrastructure.Metadata;
using Erp.Infrastructure.Persistence;
using Erp.Metadata;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Erp.Api.Sales.PricingRules;

internal static class PricingRuleEndpoints
{
    private const string Feature = SalesMenu.PricingRule;
    private const string CodePrefix = "PR-";
    private const string DefaultPriority = "10";
    private const string UsedMessage =
        "Saved documents use this rule. Change only its name, end date or remarks, or make a new rule.";

    public static void Map(IEndpointRouteBuilder group)
    {
        var rules = group.MapGroup("/pricing-rules");

        rules.MapGet("", List)
            .WithName("ListPricingRules")
            .WithSummary("Discount and offer rules of the selected business unit with counts by status")
            .RequirePermission($"{Feature}.view");

        rules.MapGet("/{id:int}", Get)
            .WithName("GetPricingRule")
            .RequirePermission($"{Feature}.view")
            .ProducesProblem(StatusCodes.Status404NotFound);

        rules.MapPost("", Create)
            .WithName("CreatePricingRule")
            .WithSummary("A discount or offer for some customers and items; an empty number gets the next PR- number")
            .RequirePermission($"{Feature}.create")
            .Validate<SavePricingRuleRequest>();

        rules.MapPut("/{id:int}", Update)
            .WithName("UpdatePricingRule")
            .WithRecordVersion<PricingRule>()
            .WithSummary("Change a rule; a rule used by saved documents keeps its targets, slabs and settings")
            .RequirePermission($"{Feature}.edit")
            .Validate<SavePricingRuleRequest>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        rules.MapPost("/status", SetStatus)
            .WithName("SetPricingRulesStatus")
            .RequirePermission($"{Feature}.edit")
            .Validate<PartnerStatusRequest>();
    }

    private static async Task<PricingRuleList> List(
        string? search, string? status, string? appliesOn, string? sort, int? page, int? pageSize, ErpDbContext db,
        CancellationToken cancellationToken)
    {
        var rules = db.PricingRules.AsNoTracking();
        if (DocumentData.Trimmed(search) is { } term) rules = rules.Where(r => r.Code.Contains(term) || r.Name.Contains(term));
        if (DocumentData.Trimmed(appliesOn) is { } scope) rules = rules.Where(r => r.AppliesOn == scope);

        var (filtered, counts) = await PartnerData.ByStatusAsync(rules, status, cancellationToken);
        var total = await filtered.CountAsync(cancellationToken);
        var sorted = sort switch
        {
            "code" => filtered.OrderBy(r => r.Code),
            "-code" => filtered.OrderByDescending(r => r.Code),
            "name" => filtered.OrderBy(r => r.Name),
            "-name" => filtered.OrderByDescending(r => r.Name),
            "priority" => filtered.OrderBy(r => r.Priority).ThenBy(r => r.Id),
            "-priority" => filtered.OrderByDescending(r => r.Priority).ThenBy(r => r.Id),
            "validFrom" => filtered.OrderBy(r => r.ValidFrom).ThenBy(r => r.Id),
            _ => filtered.OrderByDescending(r => r.ValidFrom).ThenByDescending(r => r.Id),
        };

        var rows = await DocumentData.Page(sorted, page, pageSize)
            .Select(r => new PricingRuleRow(
                r.Id, r.Code, r.Name, r.ValidFrom, r.ValidTo, r.Priority, r.AppliesOn, r.IsExclusive, r.Slabs.Count, r.IsActive,
                r.CreatedAt, r.ModifiedAt))
            .ToListAsync(cancellationToken);
        return new PricingRuleList(rows, total, counts);
    }

    private static async Task<Results<Ok<PricingRuleDetail>, NotFound>> Get(int id, ErpDbContext db, CancellationToken cancellationToken) =>
        await LoadAsync(db, id, cancellationToken) is { } detail ? TypedResults.Ok(detail) : TypedResults.NotFound();

    private static Task<Results<Ok<PricingRuleDetail>, NotFound, ValidationProblem>> Create(
        SavePricingRuleRequest request, ICurrentContext current, ErpDbContext db, FeatureConfigService configs,
        CancellationToken cancellationToken)
    {
        var rule = new PricingRule
        {
            AccountId = current.AccountId!.Value,
            BusinessUnitId = current.BusinessUnitId!.Value,
            Code = "",
            Name = "",
            AppliesOn = PricingScopes.Line,
            SlabOn = PricingScopes.Quantity,
            CountedOn = PricingScopes.EachLine,
        };
        return SaveAsync(rule, request, current, db, configs, cancellationToken);
    }

    private static async Task<Results<Ok<PricingRuleDetail>, NotFound, ValidationProblem>> Update(
        int id, SavePricingRuleRequest request, ICurrentContext current, ErpDbContext db, FeatureConfigService configs,
        CancellationToken cancellationToken)
    {
        var rule = await db.PricingRules.Include(r => r.Targets).Include(r => r.Slabs)
            .SingleOrDefaultAsync(r => r.Id == id, cancellationToken);
        if (rule is null) return TypedResults.NotFound();
        return await SaveAsync(rule, request, current, db, configs, cancellationToken);
    }

    private static async Task<Results<NoContent, ValidationProblem>> SetStatus(
        PartnerStatusRequest request, ErpDbContext db, CancellationToken cancellationToken) =>
        await PartnerData.SetStatusAsync(db.PricingRules, request, db, cancellationToken) is { } problem
            ? problem
            : TypedResults.NoContent();

    private static async Task<Results<Ok<PricingRuleDetail>, NotFound, ValidationProblem>> SaveAsync(
        PricingRule rule, SavePricingRuleRequest sent, ICurrentContext current, ErpDbContext db, FeatureConfigService configs,
        CancellationToken cancellationToken)
    {
        var existing = rule.Id > 0 ? ToRequest(rule) : null;
        var (request, errors) = await configs.ApplyRulesAsync(
            current.AccountId!.Value, current.BusinessUnitId!.Value, Feature, sent, existing, cancellationToken);

        var code = await DocumentData.CodeAsync(db.PricingRules, rule, request.Code, errors, cancellationToken);
        foreach (var kind in request.Targets.GroupBy(t => t.Kind))
        {
            var ids = kind.Select(t => t.ValueId).Distinct().ToList();
            var kept = existing?.Targets.Where(t => t.Kind == kind.Key).Select(t => t.ValueId).ToHashSet() ?? [];
            var found = await PricingTargets.Options(db, kind.Key)
                .Where(o => ids.Contains(o.Id) && (o.IsActive || kept.Contains(o.Id)))
                .CountAsync(cancellationToken);
            if (found != ids.Count) errors["targets"] = ["Choose active values for every target."];
        }

        var freeItems = request.Slabs.Where(s => s.FreeItemId is not null).Select(s => s.FreeItemId!.Value).Distinct().ToList();
        if (freeItems.Count > 0 && await db.Items.CountAsync(i => freeItems.Contains(i.Id) && i.IsActive, cancellationToken) != freeItems.Count)
        {
            errors["slabs"] = ["Choose active free items."];
        }

        if (existing is not null && Fixed(existing) != Fixed(request) &&
            await PricingEngine.IsUsedAsync(db, PricingSources.Rule, rule.Id, cancellationToken))
        {
            errors["slabs"] = [UsedMessage];
        }

        if (errors.Count > 0) return TypedResults.ValidationProblem(errors);

        rule.Targets.Clear();
        rule.Targets.AddRange(request.Targets.DistinctBy(t => (t.Kind, t.ValueId))
            .Select(t => new PricingRuleTarget { Kind = t.Kind, ValueId = t.ValueId }));
        rule.Slabs.Clear();
        rule.Slabs.AddRange(request.Slabs.OrderBy(s => s.FromValue).Select((s, index) => new PricingRuleSlab
        {
            Sequence = index + 1,
            FromValue = s.FromValue,
            Reward = s.Reward,
            Value = s.Reward == PricingRewards.FreeItem ? 0 : s.Value ?? 0,
            FreeItemId = s.Reward == PricingRewards.FreeItem ? s.FreeItemId : null,
            FreeQuantity = s.Reward == PricingRewards.FreeItem ? s.FreeQuantity ?? 0 : 0,
            ForEvery = s.Reward == PricingRewards.FreeItem && s.ForEvery,
        }));

        if (rule.Id == 0) db.PricingRules.Add(rule);
        rule.Code = code ?? await DocumentData.NextCodeAsync(db.PricingRules, CodePrefix, cancellationToken);
        rule.Name = request.Name.Trim();
        rule.ValidFrom = request.ValidFrom;
        rule.ValidTo = request.ValidTo;
        rule.Priority = request.Priority ?? int.Parse(DefaultPriority);
        rule.IsExclusive = request.IsExclusive;
        rule.AppliesOn = request.AppliesOn;
        rule.SlabOn = request.SlabOn;
        rule.CountedOn = request.CountedOn;
        rule.ForQuotation = request.ForQuotation;
        rule.ForOrder = request.ForOrder;
        rule.ForDelivery = request.ForDelivery;
        rule.Remarks = DocumentData.Trimmed(request.Remarks);
        rule.CustomData = CustomFieldData.ToJson(request.CustomData);

        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok((await LoadAsync(db, rule.Id, cancellationToken))!);
    }

    private static string Fixed(SavePricingRuleRequest r) =>
        $"{r.ValidFrom}|{r.Priority}|{r.IsExclusive}|{r.AppliesOn}|{r.SlabOn}|{r.CountedOn}|{r.ForQuotation}|{r.ForOrder}|{r.ForDelivery}|" +
        string.Join(";", r.Targets.OrderBy(t => t.Kind).ThenBy(t => t.ValueId).Select(t => $"{t.Kind}:{t.ValueId}")) + "|" +
        string.Join(";", r.Slabs.OrderBy(s => s.FromValue).Select(s =>
            $"{s.FromValue:0.####}:{s.Reward}:{s.Value ?? 0:0.####}:{s.FreeItemId}:{s.FreeQuantity ?? 0:0.####}:{s.ForEvery}"));

    private static SavePricingRuleRequest ToRequest(PricingRule r) => new()
    {
        Code = r.Code,
        Name = r.Name,
        ValidFrom = r.ValidFrom,
        ValidTo = r.ValidTo,
        Priority = r.Priority,
        IsExclusive = r.IsExclusive,
        AppliesOn = r.AppliesOn,
        SlabOn = r.SlabOn,
        CountedOn = r.CountedOn,
        ForQuotation = r.ForQuotation,
        ForOrder = r.ForOrder,
        ForDelivery = r.ForDelivery,
        Remarks = r.Remarks,
        Targets = [.. r.Targets.Select(t => new SavePricingRuleTarget(t.Kind, t.ValueId))],
        Slabs = [.. r.Slabs.OrderBy(s => s.Sequence).Select(s => new SavePricingRuleSlab
        {
            FromValue = s.FromValue,
            Reward = s.Reward,
            Value = s.Value,
            FreeItemId = s.FreeItemId,
            FreeQuantity = s.FreeQuantity,
            ForEvery = s.ForEvery,
        })],
        CustomData = CustomFieldData.Parse(r.CustomData),
    };

    private static async Task<PricingRuleDetail?> LoadAsync(ErpDbContext db, int id, CancellationToken cancellationToken)
    {
        var r = await db.PricingRules.AsNoTracking()
            .Include(x => x.Targets)
            .Include(x => x.Slabs).ThenInclude(s => s.FreeItem)
            .SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (r is null) return null;

        var targets = new List<PricingRuleTargetDetail>();
        foreach (var kind in r.Targets.GroupBy(t => t.Kind))
        {
            var ids = kind.Select(t => t.ValueId).ToList();
            var names = await PricingTargets.Options(db, kind.Key).Where(o => ids.Contains(o.Id))
                .ToDictionaryAsync(o => o.Id, o => o.Name, cancellationToken);
            targets.AddRange(kind.Select(t => new PricingRuleTargetDetail(t.Kind, t.ValueId, names.GetValueOrDefault(t.ValueId) ?? "")));
        }

        return new PricingRuleDetail
        {
            Id = r.Id,
            Code = r.Code,
            Name = r.Name,
            ValidFrom = r.ValidFrom,
            ValidTo = r.ValidTo,
            Priority = r.Priority,
            IsExclusive = r.IsExclusive,
            AppliesOn = r.AppliesOn,
            SlabOn = r.SlabOn,
            CountedOn = r.CountedOn,
            ForQuotation = r.ForQuotation,
            ForOrder = r.ForOrder,
            ForDelivery = r.ForDelivery,
            Remarks = r.Remarks,
            IsActive = r.IsActive,
            IsUsed = await PricingEngine.IsUsedAsync(db, PricingSources.Rule, r.Id, cancellationToken),
            Targets = targets,
            Slabs = [.. r.Slabs.OrderBy(s => s.Sequence).Select(s => new PricingRuleSlabDetail(
                s.Id, s.FromValue, s.Reward, s.Value, s.FreeItemId, s.FreeItem?.Code, s.FreeItem?.Name, s.FreeQuantity, s.ForEvery))],
            CustomData = CustomFieldData.Parse(r.CustomData),
            CreatedAt = r.CreatedAt,
            ModifiedAt = r.ModifiedAt,
        };
    }
}
