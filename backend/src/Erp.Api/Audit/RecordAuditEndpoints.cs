using Erp.Api.Accounting;
using Erp.Api.Inventory;
using Erp.Api.PartnerManagement;
using Erp.Api.Procurement;
using Erp.Api.Sales;
using Erp.Api.UserManagement;
using Erp.Core.Authorization;
using Erp.Core.Domain;
using Erp.Core.Domain.Accounting;
using Erp.Core.Domain.Inventory;
using Erp.Core.Domain.Partners;
using Erp.Core.Domain.Procurement;
using Erp.Core.Domain.Sales;
using Erp.Core.Modules;
using Erp.Infrastructure.Persistence;
using Erp.Modules.Inventory;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Erp.Api.Audit;

public sealed record RecordAudit(DateTime? CreatedAt, string? CreatedBy, DateTime? ModifiedAt, string? ModifiedBy);

public static class RecordAuditModule
{
    public static IServiceCollection AddRecordAuditModule(this IServiceCollection services) =>
        services.AddSingleton<IErpEndpoints, RecordAuditEndpoints>();
}

internal sealed class RecordAuditEndpoints : IErpEndpoints
{
    public void Map(IEndpointRouteBuilder erp)
    {
        erp.MapGet("/record-audit", Audit)
            .WithName("GetRecordAudit")
            .WithTags("Audit")
            .WithSummary("Who created and who last changed a record, for anyone who can view it");
    }

    private static IQueryable<MasterRecord>? Records(ErpDbContext db, string feature) => feature switch
    {
        SalesMenu.SalesQuotation => db.Set<SalesQuotation>(),
        SalesMenu.SalesOrder => db.Set<SalesOrder>(),
        SalesMenu.SalesDelivery => db.Set<SalesDelivery>(),
        SalesMenu.SalesReturn => db.Set<SalesReturn>(),
        SalesMenu.SalesCollection => db.Set<SalesCollection>(),
        SalesMenu.PriceList => db.Set<PriceList>(),
        SalesMenu.PricingRule => db.Set<PricingRule>(),
        ProcurementMenu.PurchaseRequisition => db.Set<PurchaseRequisition>(),
        ProcurementMenu.PurchaseOrder => db.Set<PurchaseOrder>(),
        ProcurementMenu.PurchaseReceive => db.Set<PurchaseReceive>(),
        ProcurementMenu.PurchaseReturn => db.Set<PurchaseReturn>(),
        ProcurementMenu.PurchasePayment => db.Set<PurchasePayment>(),
        InventoryMenu.StockAdjustment => db.Set<StockAdjustment>(),
        InventoryMenu.StockTransfer => db.Set<StockTransfer>(),
        AccountingMenu.Journal => db.Set<Journal>(),
        AccountingMenu.TaxDeposit => db.Set<TaxDeposit>(),
        AccountingMenu.BankAccounts => db.Set<BankAccount>(),
        PartnerManagementMenu.Customer => db.Set<Customer>(),
        PartnerManagementMenu.Supplier => db.Set<Supplier>(),
        UserManagementMenu.Employee => db.Set<Core.Domain.Identity.Employee>(),
        ItemManagementMenu.ItemProfile => db.Set<Item>(),
        _ => null,
    };

    private static async Task<Results<Ok<RecordAudit>, NotFound, ProblemHttpResult>> Audit(
        string feature, int id, IPermissionService permissions, ErpDbContext db, CancellationToken ct)
    {
        if (Records(db, feature) is not { } records) return TypedResults.NotFound();
        var granted = await permissions.GetCurrentAsync(ct);
        if (!granted.Has($"{feature}.{FeatureActions.View}"))
        {
            return TypedResults.Problem(title: "Permission denied", statusCode: StatusCodes.Status403Forbidden);
        }

        var audit = await records.AsNoTracking()
            .Where(r => r.Id == id)
            .Select(r => new RecordAudit(
                r.CreatedAt,
                db.ErpUsers.Where(u => u.Id == r.CreatedById).Select(u => u.FullName).FirstOrDefault(),
                r.ModifiedAt,
                db.ErpUsers.Where(u => u.Id == r.ModifiedById).Select(u => u.FullName).FirstOrDefault()))
            .SingleOrDefaultAsync(ct);
        return audit is null ? TypedResults.NotFound() : TypedResults.Ok(audit);
    }
}
