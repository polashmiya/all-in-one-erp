using Erp.Api.Documents;
using Erp.Api.Sales;
using Erp.Core.Authorization;
using Erp.Core.Modules;
using Erp.Core.Validation;
using Erp.Infrastructure.Persistence;
using FluentValidation;

namespace Erp.Api.Pricing;

public sealed class PricingEndpoints : IErpEndpoints
{
    public void Map(IEndpointRouteBuilder erp)
    {
        erp.MapPost("/pricing/apply", (PricingRequest request, ErpDbContext db, CancellationToken cancellationToken) =>
                PricingEngine.PriceAsync(db, request, cancellationToken))
            .WithName("ApplyPricing")
            .WithTags("Pricing")
            .WithSummary("The price of each line for the customer, price type and date: customer list, group list, price type list, else the item's sales price")
            .RequireAnyPermission(SalesModule.Editors)
            .Validate<PricingRequest>();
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
