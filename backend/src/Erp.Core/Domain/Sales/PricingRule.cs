using Erp.Core.Domain.Approvals;
using Erp.Core.Domain.Inventory;

namespace Erp.Core.Domain.Sales;

public class PricingRule : MasterRecord, IBusinessUnitOwned, ICodedRecord
{
    public Guid BusinessUnitId { get; set; }

    public required string Code { get; set; }

    public required string Name { get; set; }

    public DateOnly ValidFrom { get; set; }

    public DateOnly? ValidTo { get; set; }

    public int Priority { get; set; }

    public bool IsExclusive { get; set; }

    public required string AppliesOn { get; set; }

    public required string SlabOn { get; set; }

    public required string CountedOn { get; set; }

    public bool ForQuotation { get; set; }

    public bool ForOrder { get; set; }

    public bool ForDelivery { get; set; }

    public string? Remarks { get; set; }

    public string? CustomData { get; set; }

    public List<PricingRuleTarget> Targets { get; } = [];

    public List<PricingRuleSlab> Slabs { get; } = [];
}

public class PricingRuleTarget
{
    public int Id { get; set; }

    public int PricingRuleId { get; set; }

    public required string Kind { get; set; }

    public int ValueId { get; set; }
}

public class PricingRuleSlab
{
    public int Id { get; set; }

    public int PricingRuleId { get; set; }

    public int Sequence { get; set; }

    public decimal FromValue { get; set; }

    public required string Reward { get; set; }

    public decimal Value { get; set; }

    public int? FreeItemId { get; set; }

    public Item? FreeItem { get; set; }

    public decimal FreeQuantity { get; set; }

    public bool ForEvery { get; set; }
}
