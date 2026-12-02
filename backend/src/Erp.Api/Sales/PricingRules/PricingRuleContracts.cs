using System.Text.Json;
using Erp.Api.PartnerManagement;
using Erp.Api.Pricing;
using FluentValidation;

namespace Erp.Api.Sales.PricingRules;

public sealed record PricingRuleRow(
    int Id,
    string Code,
    string Name,
    DateOnly ValidFrom,
    DateOnly? ValidTo,
    int Priority,
    string AppliesOn,
    bool IsExclusive,
    int SlabCount,
    bool IsActive,
    DateTime? CreatedAt,
    DateTime? ModifiedAt);

public sealed record PricingRuleList(IReadOnlyList<PricingRuleRow> Items, int Total, PartnerCounts Counts);

public sealed record SavePricingRuleTarget(string Kind, int ValueId);

public sealed record SavePricingRuleSlab
{
    public required decimal FromValue { get; init; }
    public required string Reward { get; init; }
    public required decimal? Value { get; init; }
    public required int? FreeItemId { get; init; }
    public required decimal? FreeQuantity { get; init; }
    public required bool ForEvery { get; init; }
}

public sealed record SavePricingRuleRequest
{
    public required string? Code { get; init; }
    public required string Name { get; init; }
    public required DateOnly ValidFrom { get; init; }
    public required DateOnly? ValidTo { get; init; }
    public required int? Priority { get; init; }
    public required bool IsExclusive { get; init; }
    public required string AppliesOn { get; init; }
    public required string SlabOn { get; init; }
    public required string CountedOn { get; init; }
    public required bool ForQuotation { get; init; }
    public required bool ForOrder { get; init; }
    public required bool ForDelivery { get; init; }
    public required string? Remarks { get; init; }
    public required IReadOnlyList<SavePricingRuleTarget> Targets { get; init; }
    public required IReadOnlyList<SavePricingRuleSlab> Slabs { get; init; }
    public Dictionary<string, JsonElement>? CustomData { get; init; }
}

public sealed record PricingRuleTargetDetail(string Kind, int ValueId, string Name);

public sealed record PricingRuleSlabDetail(
    int Id, decimal FromValue, string Reward, decimal Value, int? FreeItemId, string? FreeItemCode, string? FreeItemName,
    decimal FreeQuantity, bool ForEvery);

public sealed record PricingRuleDetail
{
    public required int Id { get; init; }
    public required string Code { get; init; }
    public required string Name { get; init; }
    public required DateOnly ValidFrom { get; init; }
    public required DateOnly? ValidTo { get; init; }
    public required int Priority { get; init; }
    public required bool IsExclusive { get; init; }
    public required string AppliesOn { get; init; }
    public required string SlabOn { get; init; }
    public required string CountedOn { get; init; }
    public required bool ForQuotation { get; init; }
    public required bool ForOrder { get; init; }
    public required bool ForDelivery { get; init; }
    public required string? Remarks { get; init; }
    public required bool IsActive { get; init; }
    public required bool IsUsed { get; init; }
    public required IReadOnlyList<PricingRuleTargetDetail> Targets { get; init; }
    public required IReadOnlyList<PricingRuleSlabDetail> Slabs { get; init; }
    public required Dictionary<string, JsonElement>? CustomData { get; init; }
    public required DateTime? CreatedAt { get; init; }
    public required DateTime? ModifiedAt { get; init; }
}

internal sealed class SavePricingRuleRequestValidator : AbstractValidator<SavePricingRuleRequest>
{
    public const int MaxSlabs = 20;
    public const int MaxTargets = 500;

    public SavePricingRuleRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Code).MaximumLength(50);
        RuleFor(x => x.Remarks).MaximumLength(1000);
        RuleFor(x => x.Priority).InclusiveBetween(0, 999).When(x => x.Priority is not null);
        RuleFor(x => x.ValidTo).GreaterThanOrEqualTo(x => x.ValidFrom).When(x => x.ValidTo is not null)
            .WithMessage("The end date cannot be before the start date.");
        RuleFor(x => x.AppliesOn).Must(PricingScopes.AppliesOn.Contains).WithMessage("Choose where the rule applies.");
        RuleFor(x => x.SlabOn).Must(PricingScopes.SlabOn.Contains).WithMessage("Choose what the slabs count.");
        RuleFor(x => x.CountedOn).Must(PricingScopes.CountedOn.Contains).WithMessage("Choose how lines are counted.");
        RuleFor(x => x.ForQuotation).Must((r, _) => r.ForQuotation || r.ForOrder || r.ForDelivery)
            .WithMessage("Choose at least one document.");
        RuleFor(x => x.Targets.Count).LessThanOrEqualTo(MaxTargets).OverridePropertyName("targets");
        RuleForEach(x => x.Targets).Must(t => PricingTargets.Find(t.Kind) is not null).OverridePropertyName("targets")
            .WithMessage("Choose a known target.");
        RuleFor(x => x.Slabs).NotEmpty().WithMessage("Add at least one slab.");
        RuleFor(x => x.Slabs.Count).LessThanOrEqualTo(MaxSlabs).OverridePropertyName("slabs");
        RuleFor(x => x.Slabs).Must(s => s.Select(x => x.FromValue).Distinct().Count() == s.Count)
            .WithMessage("Each slab needs its own starting value.");
        RuleForEach(x => x.Slabs).ChildRules(slab =>
        {
            slab.RuleFor(s => s.FromValue).GreaterThanOrEqualTo(0);
            slab.RuleFor(s => s.Reward).Must(PricingRewards.All.Contains).WithMessage("Choose a reward.");
            slab.RuleFor(s => s.Value).NotNull().GreaterThanOrEqualTo(0).When(s => s.Reward != PricingRewards.FreeItem);
            slab.RuleFor(s => s.Value).LessThanOrEqualTo(100).When(s => s.Reward == PricingRewards.Percent);
            slab.RuleFor(s => s.FreeQuantity).NotNull().GreaterThan(0).When(s => s.Reward == PricingRewards.FreeItem);
        });
        RuleFor(x => x.Slabs).Must(s => s.All(x => PricingRewards.OnTotal.Contains(x.Reward)))
            .When(x => x.AppliesOn == PricingScopes.Order)
            .WithMessage("A rule on the order total gives a percent or an amount.");
    }
}
