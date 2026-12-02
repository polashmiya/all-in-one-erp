namespace Erp.Core.Domain.Identity;

public class UserTableSetting : BaseEntity, IAccountOwned
{
    public const int TableKeyMax = 150;
    public const int ValueMax = 4000;

    public const int ViewsMax = 20;

    public const int ViewNameMax = 50;

    public Guid AccountId { get; set; }

    public Guid BusinessUnitId { get; set; }

    public Guid UserId { get; set; }

    public required string TableKey { get; set; }

    public string? HiddenColumns { get; set; }

    public string? ColumnOrder { get; set; }

    public string? ColumnWidths { get; set; }

    public string? SavedViews { get; set; }
}
