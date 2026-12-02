using Erp.Core.Domain.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Erp.Infrastructure.Persistence.Configurations;

internal sealed class UserTableSettingConfiguration : IEntityTypeConfiguration<UserTableSetting>
{
    public void Configure(EntityTypeBuilder<UserTableSetting> builder)
    {
        builder.ToTable("UserTableSettings");
        builder.Property(s => s.TableKey).HasMaxLength(UserTableSetting.TableKeyMax);
        builder.Property(s => s.HiddenColumns).HasMaxLength(UserTableSetting.ValueMax);
        builder.Property(s => s.ColumnOrder).HasMaxLength(UserTableSetting.ValueMax);
        builder.Property(s => s.ColumnWidths).HasMaxLength(UserTableSetting.ValueMax);
        builder.Property(s => s.SavedViews).HasMaxLength(UserTableSetting.ValueMax);
        builder.HasIndex(s => new { s.AccountId, s.UserId, s.TableKey }).IsUnique();
    }
}
