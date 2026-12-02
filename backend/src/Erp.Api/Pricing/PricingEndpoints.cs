using Erp.Api.Documents;
using Erp.Api.Sales;
using Erp.Core.Authorization;
using Erp.Core.Modules;
using Erp.Core.Validation;
using Erp.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Erp.Api.Pricing;

public sealed class PricingEndpoints : IErpEndpoints
{
    private const int OptionLimit = 20;

    public void Map(IEndpointRouteBuilder erp)
    {
        var pricing = erp.MapGroup("/pricing").WithTags("Pricing");

        pricing.MapPost("/apply", (PricingRequest request, ErpDbContext db, CancellationToken cancellationToken) =>
                PricingEngine.PriceAsync(db, request, cancellationToken))
            .WithName("ApplyPricing")
            .WithSummary("Price, rule discount and free items of each line, and the order discount, for the customer, document and date")
            .RequireAnyPermission(SalesModule.Editors)
            .Validate<PricingRequest>();

        pricing.MapGet("/target-kinds", () => PricingTargets.All)
            .WithName("GetPricingTargetKinds")
            .WithSummary("What a pricing rule can be limited to: customers, groups, items, categories and more")
            .RequirePermission($"{SalesMenu.PricingRule}.view");

        pricing.MapGet("/target-options", (string kind, string? search, ErpDbContext db, CancellationToken cancellationToken) =>
            {
                var options = PricingTargets.Options(db, kind).Where(o => o.IsActive);
                if (DocumentData.Trimmed(search) is { } term)
                    options = options.Where(o => o.Name.Contains(term) || (o.Code != null && o.Code.Contains(term)));
                return options.OrderBy(o => o.Name).Take(OptionLimit).ToListAsync(cancellationToken);
            })
            .WithName("GetPricingTargetOptions")
            .WithSummary("Up to 20 active values of one target kind matching the search")
            .RequirePermission($"{SalesMenu.PricingRule}.view");
    }
}

internal sealed class PricingRequestValidator : AbstractValidator<PricingRequest>
{
    public PricingRequestValidator()
    {
        RuleFor(x => x.Lines.Count).LessThanOrEqualTo(DocumentData.MaxLines).OverridePropertyName("lines");
        RuleForEach(x => x.Lines).ChildRules(line => line.RuleFor(l => l.Quantity).GreaterThanOrEqualTo(0));
    }
}
