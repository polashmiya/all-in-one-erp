using System.Text.Json;
using Erp.Api.Documents;
using Erp.Api.PartnerManagement;
using FluentValidation;

namespace Erp.Api.Sales.PriceLists;

public sealed record PriceListRow(
    int Id,
    string Code,
    string Name,
    int? CustomerId,
    string? CustomerName,
    int? CustomerGroupId,
    string? CustomerGroupName,
    int? PriceTypeId,
    string? PriceTypeName,
    DateOnly ValidFrom,
    DateOnly? ValidTo,
    int ItemCount,
    bool IsActive,
    DateTime? CreatedAt,
    DateTime? ModifiedAt);

public sealed record PriceListList(IReadOnlyList<PriceListRow> Items, int Total, PartnerCounts Counts);

public sealed record SavePriceListLine
{
    public required int ItemId { get; init; }
    public required decimal Quantity { get; init; }
    public required decimal Price { get; init; }
}

public sealed record SavePriceListRequest
{
    public required string? Code { get; init; }
    public required string Name { get; init; }
    public required int? CustomerId { get; init; }
    public required int? CustomerGroupId { get; init; }
    public required int? PriceTypeId { get; init; }
    public required DateOnly ValidFrom { get; init; }
    public required DateOnly? ValidTo { get; init; }
    public required string? Remarks { get; init; }
    public required IReadOnlyList<SavePriceListLine> Lines { get; init; }
    public Dictionary<string, JsonElement>? CustomData { get; init; }
}

public sealed record PriceListLineDetail(
    int Id, int ItemId, string ItemCode, string ItemName, int UomId, string UomName, decimal Quantity, decimal Price);

public sealed record PriceListDetail
{
    public required int Id { get; init; }
    public required string Code { get; init; }
    public required string Name { get; init; }
    public required int? CustomerId { get; init; }
    public required string? CustomerName { get; init; }
    public required int? CustomerGroupId { get; init; }
    public required string? CustomerGroupName { get; init; }
    public required int? PriceTypeId { get; init; }
    public required string? PriceTypeName { get; init; }
    public required DateOnly ValidFrom { get; init; }
    public required DateOnly? ValidTo { get; init; }
    public required string? Remarks { get; init; }
    public required bool IsActive { get; init; }
    public required bool IsUsed { get; init; }
    public required IReadOnlyList<PriceListLineDetail> Lines { get; init; }
    public required Dictionary<string, JsonElement>? CustomData { get; init; }
    public required DateTime? CreatedAt { get; init; }
    public required DateTime? ModifiedAt { get; init; }
}

internal sealed class SavePriceListRequestValidator : AbstractValidator<SavePriceListRequest>
{
    public SavePriceListRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Code).MaximumLength(50);
        RuleFor(x => x.Remarks).MaximumLength(1000);
        RuleFor(x => x.ValidTo).GreaterThanOrEqualTo(x => x.ValidFrom).When(x => x.ValidTo is not null)
            .WithMessage("The end date cannot be before the start date.");
        RuleFor(x => x.CustomerId)
            .Must((request, _) => Targets(request) == 1)
            .WithMessage("Fill only one of customer, customer group or price type.");
        RuleFor(x => x.Lines).NotEmpty().WithMessage("Add at least one item.");
        RuleFor(x => x.Lines.Count).LessThanOrEqualTo(DocumentData.MaxLines).OverridePropertyName("lines");
        RuleForEach(x => x.Lines).ChildRules(line =>
        {
            line.RuleFor(l => l.ItemId).GreaterThan(0);
            line.RuleFor(l => l.Quantity).GreaterThan(0);
            line.RuleFor(l => l.Price).GreaterThanOrEqualTo(0);
        });
    }

    private static int Targets(SavePriceListRequest r) =>
        (r.CustomerId is null ? 0 : 1) + (r.CustomerGroupId is null ? 0 : 1) + (r.PriceTypeId is null ? 0 : 1);
}
