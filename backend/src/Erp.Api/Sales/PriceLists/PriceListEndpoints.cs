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

namespace Erp.Api.Sales.PriceLists;

internal static class PriceListEndpoints
{
    private const string Feature = SalesMenu.PriceList;
    private const string CodePrefix = "PL-";
    private const string UsedMessage =
        "This price list is used by saved documents. Change only its name, end date or remarks, or make a new list.";

    public static void Map(IEndpointRouteBuilder group)
    {
        var lists = group.MapGroup("/price-lists");

        lists.MapGet("", List)
            .WithName("ListPriceLists")
            .WithSummary("Sales price lists of the selected business unit with counts by status")
            .RequirePermission($"{Feature}.view");

        lists.MapGet("/{id:int}", Get)
            .WithName("GetPriceList")
            .RequirePermission($"{Feature}.view")
            .ProducesProblem(StatusCodes.Status404NotFound);

        lists.MapPost("", Create)
            .WithName("CreatePriceList")
            .WithSummary("Prices for one customer, customer group or price type; an empty number gets the next PL- number")
            .RequirePermission($"{Feature}.create")
            .Validate<SavePriceListRequest>();

        lists.MapPut("/{id:int}", Update)
            .WithName("UpdatePriceList")
            .WithRecordVersion<PriceList>()
            .WithSummary("Change a price list; a list used by saved documents keeps its target, start date and prices")
            .RequirePermission($"{Feature}.edit")
            .Validate<SavePriceListRequest>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        lists.MapPost("/status", SetStatus)
            .WithName("SetPriceListsStatus")
            .WithSummary("Turn price lists on or off; a list turned on must not overlap another active list")
            .RequirePermission($"{Feature}.edit")
            .Validate<PartnerStatusRequest>();
    }

    private static async Task<PriceListList> List(
        string? search,
        string? status,
        int? customerId,
        int? customerGroupId,
        int? priceTypeId,
        string? sort,
        int? page,
        int? pageSize,
        ErpDbContext db,
        CancellationToken cancellationToken)
    {
        var lists = db.PriceLists.AsNoTracking();
        if (DocumentData.Trimmed(search) is { } term)
        {
            lists = lists.Where(p => p.Code.Contains(term) || p.Name.Contains(term) ||
                p.Lines.Any(l => l.Item!.Name.Contains(term) || l.Item.Code.Contains(term)));
        }

        if (customerId is not null) lists = lists.Where(p => p.CustomerId == customerId);
        if (customerGroupId is not null) lists = lists.Where(p => p.CustomerGroupId == customerGroupId);
        if (priceTypeId is not null) lists = lists.Where(p => p.PriceTypeId == priceTypeId);

        var (filtered, counts) = await PartnerData.ByStatusAsync(lists, status, cancellationToken);
        var total = await filtered.CountAsync(cancellationToken);
        var sorted = sort switch
        {
            "code" => filtered.OrderBy(p => p.Code),
            "-code" => filtered.OrderByDescending(p => p.Code),
            "name" => filtered.OrderBy(p => p.Name),
            "-name" => filtered.OrderByDescending(p => p.Name),
            "validFrom" => filtered.OrderBy(p => p.ValidFrom).ThenBy(p => p.Id),
            _ => filtered.OrderByDescending(p => p.ValidFrom).ThenByDescending(p => p.Id),
        };

        var rows = await DocumentData.Page(sorted, page, pageSize)
            .Select(p => new PriceListRow(
                p.Id,
                p.Code,
                p.Name,
                p.CustomerId,
                db.Customers.Where(c => c.Id == p.CustomerId).Select(c => c.Name).FirstOrDefault(),
                p.CustomerGroupId,
                db.LookupValues.Where(v => v.Id == p.CustomerGroupId).Select(v => v.NameEn).FirstOrDefault(),
                p.PriceTypeId,
                db.LookupValues.Where(v => v.Id == p.PriceTypeId).Select(v => v.NameEn).FirstOrDefault(),
                p.ValidFrom,
                p.ValidTo,
                p.Lines.Count,
                p.IsActive,
                p.CreatedAt,
                p.ModifiedAt))
            .ToListAsync(cancellationToken);

        return new PriceListList(rows, total, counts);
    }

    private static async Task<Results<Ok<PriceListDetail>, NotFound>> Get(int id, ErpDbContext db, CancellationToken cancellationToken) =>
        await LoadAsync(db, id, cancellationToken) is { } detail ? TypedResults.Ok(detail) : TypedResults.NotFound();

    private static Task<Results<Ok<PriceListDetail>, NotFound, ValidationProblem>> Create(
        SavePriceListRequest request, ICurrentContext current, ErpDbContext db, FeatureConfigService configs,
        CancellationToken cancellationToken)
    {
        var list = new PriceList
        {
            AccountId = current.AccountId!.Value,
            BusinessUnitId = current.BusinessUnitId!.Value,
            Code = "",
            Name = "",
        };
        return SaveAsync(list, request, current, db, configs, cancellationToken);
    }

    private static async Task<Results<Ok<PriceListDetail>, NotFound, ValidationProblem>> Update(
        int id, SavePriceListRequest request, ICurrentContext current, ErpDbContext db, FeatureConfigService configs,
        CancellationToken cancellationToken)
    {
        var list = await db.PriceLists.Include(p => p.Lines).SingleOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (list is null) return TypedResults.NotFound();
        return await SaveAsync(list, request, current, db, configs, cancellationToken);
    }

    private static async Task<Results<NoContent, ValidationProblem>> SetStatus(
        PartnerStatusRequest request, ErpDbContext db, CancellationToken cancellationToken)
    {
        var lists = await db.PriceLists.Where(p => request.Ids.Contains(p.Id)).ToListAsync(cancellationToken);
        var errors = new Dictionary<string, string[]>();
        if (lists.Count != request.Ids.Distinct().Count()) errors["ids"] = ["Every record must be in the selected unit."];
        if (request.IsActive)
        {
            foreach (var list in lists.Where(p => !p.IsActive))
            {
                if (await OverlapsAsync(db, list.Id, list.CustomerId, list.CustomerGroupId, list.PriceTypeId,
                    list.ValidFrom, list.ValidTo, cancellationToken))
                {
                    errors["ids"] = [$"{list.Code} overlaps another active price list for the same customer, group or price type."];
                }
            }
        }

        if (errors.Count > 0) return TypedResults.ValidationProblem(errors);
        foreach (var list in lists) list.IsActive = request.IsActive;
        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<PriceListDetail>, NotFound, ValidationProblem>> SaveAsync(
        PriceList list, SavePriceListRequest sent, ICurrentContext current, ErpDbContext db, FeatureConfigService configs,
        CancellationToken cancellationToken)
    {
        var existing = list.Id > 0 ? ToRequest(list) : null;
        var (request, errors) = await configs.ApplyRulesAsync(
            current.AccountId!.Value, current.BusinessUnitId!.Value, Feature, sent, existing, cancellationToken);

        var code = await DocumentData.CodeAsync(db.PriceLists, list, request.Code, errors, cancellationToken);
        if (request.CustomerId is { } customerId && customerId != existing?.CustomerId &&
            !await db.Customers.AnyAsync(c => c.Id == customerId && c.IsActive, cancellationToken))
        {
            errors["customerId"] = ["Choose an active customer of this business unit."];
        }

        await PartnerData.CheckLookupsAsync(db,
        [
            ("customerGroupId", request.CustomerGroupId, existing?.CustomerGroupId, PartnerLookups.CustomerGroup),
            ("priceTypeId", request.PriceTypeId, existing?.PriceTypeId, PartnerLookups.PriceType),
        ], errors, cancellationToken);
        var items = await DocumentData.CheckItemsAsync(
            db, [.. request.Lines.Select(l => l.ItemId).Distinct()], list.Lines.Select(l => l.ItemId), errors, cancellationToken);
        if (request.Lines.GroupBy(l => (l.ItemId, l.Quantity)).Any(g => g.Count() > 1))
        {
            errors["lines"] = ["An item can have each from quantity only once."];
        }

        if (list.IsActive && await OverlapsAsync(db, list.Id, request.CustomerId, request.CustomerGroupId, request.PriceTypeId,
            request.ValidFrom, request.ValidTo, cancellationToken))
        {
            errors["validFrom"] = ["Another active price list for the same customer, group or price type covers these dates."];
        }

        if (existing is not null && Fixed(existing) != Fixed(request) &&
            await PricingEngine.IsUsedAsync(db, PricingSources.PriceList, list.Id, cancellationToken))
        {
            errors["lines"] = [UsedMessage];
        }

        if (errors.Count > 0) return TypedResults.ValidationProblem(errors);

        var lines = request.Lines.Select((line, index) => new PriceListLine
        {
            Sequence = index + 1,
            ItemId = line.ItemId,
            UomId = items[line.ItemId].UomId,
            FromQuantity = line.Quantity,
            Price = line.Price,
        }).ToList();

        list.Lines.Clear();
        list.Lines.AddRange(lines);
        if (list.Id == 0) db.PriceLists.Add(list);
        list.Code = code ?? await DocumentData.NextCodeAsync(db.PriceLists, CodePrefix, cancellationToken);
        list.Name = request.Name.Trim();
        list.CustomerId = request.CustomerId;
        list.CustomerGroupId = request.CustomerGroupId;
        list.PriceTypeId = request.PriceTypeId;
        list.ValidFrom = request.ValidFrom;
        list.ValidTo = request.ValidTo;
        list.Remarks = DocumentData.Trimmed(request.Remarks);
        list.CustomData = CustomFieldData.ToJson(request.CustomData);

        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok((await LoadAsync(db, list.Id, cancellationToken))!);
    }

    private static string Fixed(SavePriceListRequest r) =>
        $"{r.CustomerId}|{r.CustomerGroupId}|{r.PriceTypeId}|{r.ValidFrom}|" +
        string.Join(";", r.Lines.Select(l => $"{l.ItemId}:{l.Quantity:0.####}:{l.Price:0.####}"));

    private static Task<bool> OverlapsAsync(
        ErpDbContext db, int id, int? customerId, int? groupId, int? priceTypeId, DateOnly from, DateOnly? to,
        CancellationToken cancellationToken) =>
        db.PriceLists.AnyAsync(p => p.Id != id && p.IsActive &&
            p.CustomerId == customerId && p.CustomerGroupId == groupId && p.PriceTypeId == priceTypeId &&
            (to == null || p.ValidFrom <= to) && (p.ValidTo == null || p.ValidTo >= from), cancellationToken);

    private static SavePriceListRequest ToRequest(PriceList p) => new()
    {
        Code = p.Code,
        Name = p.Name,
        CustomerId = p.CustomerId,
        CustomerGroupId = p.CustomerGroupId,
        PriceTypeId = p.PriceTypeId,
        ValidFrom = p.ValidFrom,
        ValidTo = p.ValidTo,
        Remarks = p.Remarks,
        Lines = [.. p.Lines.OrderBy(l => l.Sequence).Select(l => new SavePriceListLine
        {
            ItemId = l.ItemId,
            Quantity = l.FromQuantity,
            Price = l.Price,
        })],
        CustomData = CustomFieldData.Parse(p.CustomData),
    };

    private static async Task<PriceListDetail?> LoadAsync(ErpDbContext db, int id, CancellationToken cancellationToken)
    {
        var p = await db.PriceLists.AsNoTracking()
            .Include(x => x.Lines).ThenInclude(l => l.Item)
            .Include(x => x.Lines).ThenInclude(l => l.Uom)
            .SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (p is null) return null;

        var names = await PartnerData.LookupNamesAsync(db, [p.CustomerGroupId, p.PriceTypeId], cancellationToken);
        string? Name(int? key) => key is { } value ? names.GetValueOrDefault(value) : null;

        return new PriceListDetail
        {
            Id = p.Id,
            Code = p.Code,
            Name = p.Name,
            CustomerId = p.CustomerId,
            CustomerName = await db.Customers.Where(c => c.Id == p.CustomerId).Select(c => c.Name).FirstOrDefaultAsync(cancellationToken),
            CustomerGroupId = p.CustomerGroupId,
            CustomerGroupName = Name(p.CustomerGroupId),
            PriceTypeId = p.PriceTypeId,
            PriceTypeName = Name(p.PriceTypeId),
            ValidFrom = p.ValidFrom,
            ValidTo = p.ValidTo,
            Remarks = p.Remarks,
            IsActive = p.IsActive,
            IsUsed = await PricingEngine.IsUsedAsync(db, PricingSources.PriceList, p.Id, cancellationToken),
            Lines = [.. p.Lines.OrderBy(l => l.Sequence).Select(l => new PriceListLineDetail(
                l.Id, l.ItemId, l.Item!.Code, l.Item.Name, l.UomId, l.Uom!.Name, l.FromQuantity, l.Price))],
            CustomData = CustomFieldData.Parse(p.CustomData),
            CreatedAt = p.CreatedAt,
            ModifiedAt = p.ModifiedAt,
        };
    }
}
