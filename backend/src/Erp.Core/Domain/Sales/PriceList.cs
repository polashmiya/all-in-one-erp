using Erp.Core.Domain.Approvals;
using Erp.Core.Domain.Inventory;

namespace Erp.Core.Domain.Sales;

public class PriceList : MasterRecord, IBusinessUnitOwned, ICodedRecord
{
    public Guid BusinessUnitId { get; set; }

    public required string Code { get; set; }

    public required string Name { get; set; }

    public int? CustomerId { get; set; }

    public int? CustomerGroupId { get; set; }

    public int? PriceTypeId { get; set; }

    public DateOnly ValidFrom { get; set; }

    public DateOnly? ValidTo { get; set; }

    public string? Remarks { get; set; }

    public string? CustomData { get; set; }

    public List<PriceListLine> Lines { get; } = [];
}

public class PriceListLine
{
    public int Id { get; set; }

    public int PriceListId { get; set; }

    public int Sequence { get; set; }

    public int ItemId { get; set; }

    public Item? Item { get; set; }

    public int UomId { get; set; }

    public UnitOfMeasure? Uom { get; set; }

    public decimal FromQuantity { get; set; }

    public decimal Price { get; set; }
}

public class PricingAdjustment : IBusinessUnitOwned
{
    public long Id { get; set; }

    public Guid AccountId { get; set; }

    public Guid BusinessUnitId { get; set; }

    public required string Feature { get; set; }

    public int DocumentId { get; set; }

    public int? LineSequence { get; set; }

    public required string SourceKind { get; set; }

    public int SourceId { get; set; }

    public int? SourceLineId { get; set; }

    public decimal Amount { get; set; }
}
