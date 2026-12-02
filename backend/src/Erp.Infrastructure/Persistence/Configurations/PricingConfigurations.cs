using Erp.Core.Domain.Metadata;
using Erp.Core.Domain.Partners;
using Erp.Core.Domain.Sales;
using Erp.Core.Domain.Tenancy;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Erp.Infrastructure.Persistence.Configurations;

internal sealed class PriceListConfiguration : IEntityTypeConfiguration<PriceList>
{
    public void Configure(EntityTypeBuilder<PriceList> builder)
    {
        builder.MapRecord("PriceList", "PriceListID");
        builder.Property(x => x.BusinessUnitId).HasColumnName("BusinessUnitID");
        builder.Property(x => x.Code).HasColumnName("PriceListCode").HasMaxLength(50);
        builder.Property(x => x.Name).HasColumnName("PriceListName").HasMaxLength(200);
        builder.Property(x => x.CustomerId).HasColumnName("CustomerID");
        builder.Property(x => x.CustomerGroupId).HasColumnName("CustomerGroupID");
        builder.Property(x => x.PriceTypeId).HasColumnName("PriceTypeID");
        builder.Property(x => x.Remarks).HasMaxLength(1000);

        builder.HasIndex(x => new { x.BusinessUnitId, x.Code }).IsUnique();
        builder.HasIndex(x => new { x.BusinessUnitId, x.IsActive, x.ValidFrom });

        builder.HasOne<BusinessUnit>().WithMany().HasForeignKey(x => x.BusinessUnitId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<Customer>().WithMany().HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.NoAction);
        builder.HasOne<LookupValue>().WithMany().HasForeignKey(x => x.CustomerGroupId).OnDelete(DeleteBehavior.NoAction);
        builder.HasOne<LookupValue>().WithMany().HasForeignKey(x => x.PriceTypeId).OnDelete(DeleteBehavior.NoAction);
        builder.HasMany(x => x.Lines).WithOne().HasForeignKey(x => x.PriceListId).OnDelete(DeleteBehavior.Cascade);

        builder.ColumnOrder(
        [
            nameof(PriceList.Id), nameof(PriceList.Code), nameof(PriceList.Name), nameof(PriceList.CustomerId),
            nameof(PriceList.CustomerGroupId), nameof(PriceList.PriceTypeId), nameof(PriceList.ValidFrom), nameof(PriceList.ValidTo),
            nameof(PriceList.Remarks), nameof(PriceList.AccountId), nameof(PriceList.BusinessUnitId),
            .. MasterRecordMapping.AuditColumns,
            nameof(PriceList.CustomData),
        ]);
    }
}

internal sealed class PriceListLineConfiguration : IEntityTypeConfiguration<PriceListLine>
{
    public void Configure(EntityTypeBuilder<PriceListLine> builder)
    {
        builder.ToTable("PriceListLine");
        builder.Property(x => x.Id).HasColumnName("PriceListLineID").UseIdentityColumn();
        builder.Property(x => x.PriceListId).HasColumnName("PriceListID");
        builder.Property(x => x.ItemId).HasColumnName("ItemID");
        builder.Property(x => x.UomId).HasColumnName("UomID");
        builder.Property(x => x.FromQuantity).HasPrecision(18, 4);
        builder.Property(x => x.Price).HasPrecision(18, 4);

        builder.HasIndex(x => new { x.PriceListId, x.ItemId, x.UomId, x.FromQuantity }).IsUnique();
        builder.HasOne(x => x.Item).WithMany().HasForeignKey(x => x.ItemId).OnDelete(DeleteBehavior.NoAction);
        builder.HasOne(x => x.Uom).WithMany().HasForeignKey(x => x.UomId).OnDelete(DeleteBehavior.NoAction);
    }
}

internal sealed class PricingAdjustmentConfiguration : IEntityTypeConfiguration<PricingAdjustment>
{
    public void Configure(EntityTypeBuilder<PricingAdjustment> builder)
    {
        builder.ToTable("PricingAdjustment");
        builder.Property(x => x.Id).HasColumnName("PricingAdjustmentID").UseIdentityColumn();
        builder.Property(x => x.AccountId).HasColumnName("AccountID");
        builder.Property(x => x.BusinessUnitId).HasColumnName("BusinessUnitID");
        builder.Property(x => x.Feature).HasMaxLength(150);
        builder.Property(x => x.DocumentId).HasColumnName("DocumentID");
        builder.Property(x => x.SourceKind).HasMaxLength(50);
        builder.Property(x => x.SourceId).HasColumnName("SourceID");
        builder.Property(x => x.SourceLineId).HasColumnName("SourceLineID");
        builder.Property(x => x.Amount).HasPrecision(18, 4);

        builder.HasIndex(x => new { x.BusinessUnitId, x.Feature, x.DocumentId });
        builder.HasIndex(x => new { x.SourceKind, x.SourceId });
        builder.HasOne<BusinessUnit>().WithMany().HasForeignKey(x => x.BusinessUnitId).OnDelete(DeleteBehavior.Restrict);
    }
}
