using Erp.Api.PartnerManagement;
using Erp.Api.Procurement;
using Erp.Core.Modules;
using Erp.Infrastructure.Persistence;

namespace Erp.Api.Pricing;

public static class PricingSides
{
    public const string Customer = "customer";
    public const string Item = "item";
    public const string Document = "document";
}

public sealed record TargetKind(string Key, MenuText Label, string Side, int Rank);

public sealed record TargetOption
{
    public required int Id { get; init; }
    public required string? Code { get; init; }
    public required string Name { get; init; }
    public required bool IsActive { get; init; }
}

public static class PricingTargets
{
    public const string Customer = "customer";
    public const string CustomerGroup = "customer-group";
    public const string PriceType = "price-type";
    public const string Territory = "territory";
    public const string PaymentType = "payment-type";
    public const string Item = "item";
    public const string MinorCategory = "minor-category";
    public const string SubCategory = "sub-category";
    public const string Category = "category";
    public const string Department = "department";
    public const string Supplier = "supplier";

    public static readonly IReadOnlyList<TargetKind> All =
    [
        new(Customer, new("Customers", "গ্রাহক"), PricingSides.Customer, 3),
        new(CustomerGroup, new("Customer groups", "গ্রাহক গ্রুপ"), PricingSides.Customer, 2),
        new(PriceType, new("Price types", "মূল্যের ধরন"), PricingSides.Customer, 2),
        new(Territory, new("Territories", "এলাকা"), PricingSides.Customer, 2),
        new(PaymentType, new("Payment types", "পরিশোধের ধরন"), PricingSides.Document, 0),
        new(Item, new("Items", "আইটেম"), PricingSides.Item, 5),
        new(MinorCategory, new("Minor categories", "মাইনর ক্যাটাগরি"), PricingSides.Item, 4),
        new(SubCategory, new("Sub categories", "সাব ক্যাটাগরি"), PricingSides.Item, 3),
        new(Category, new("Categories", "ক্যাটাগরি"), PricingSides.Item, 2),
        new(Department, new("Departments", "বিভাগ"), PricingSides.Item, 1),
        new(Supplier, new("Suppliers", "সরবরাহকারী"), PricingSides.Item, 1),
    ];

    public static TargetKind? Find(string key) => All.FirstOrDefault(k => k.Key == key);

    public static IQueryable<TargetOption> Options(ErpDbContext db, string kind) => kind switch
    {
        Customer => db.Customers.Select(c => new TargetOption { Id = c.Id, Code = c.Code, Name = c.Name, IsActive = c.IsActive }),
        CustomerGroup => Lookup(db, PartnerLookups.CustomerGroup),
        PriceType => Lookup(db, PartnerLookups.PriceType),
        Territory => Lookup(db, PartnerLookups.Territory),
        PaymentType => Lookup(db, ProcurementLookups.PaymentType),
        Item => db.Items.Select(i => new TargetOption { Id = i.Id, Code = i.Code, Name = i.Name, IsActive = i.IsActive }),
        MinorCategory => db.ItemMinorCategories.Select(m => new TargetOption { Id = m.Id, Code = null, Name = m.Name, IsActive = m.IsActive }),
        SubCategory => db.ItemSubCategories.Select(s => new TargetOption { Id = s.Id, Code = null, Name = s.Name, IsActive = s.IsActive }),
        Category => db.ItemCategories.Select(c => new TargetOption { Id = c.Id, Code = c.Code, Name = c.Name, IsActive = c.IsActive }),
        Department => db.ItemDepartments.Select(d => new TargetOption { Id = d.Id, Code = d.Code, Name = d.Name, IsActive = d.IsActive }),
        Supplier => db.Suppliers.Select(s => new TargetOption { Id = s.Id, Code = s.Code, Name = s.Name, IsActive = s.IsActive }),
        _ => Enumerable.Empty<TargetOption>().AsQueryable(),
    };

    private static IQueryable<TargetOption> Lookup(ErpDbContext db, string type) =>
        db.LookupValues.Where(v => v.LookupType!.Key == type).Select(v => new TargetOption { Id = v.Id, Code = v.Code, Name = v.NameEn, IsActive = v.IsActive });
}
