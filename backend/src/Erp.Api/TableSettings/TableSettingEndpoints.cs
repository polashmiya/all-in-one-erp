using System.Text.Json;
using Erp.Core.Domain.Identity;
using Erp.Core.Modules;
using Erp.Core.Tenancy;
using Erp.Infrastructure.Persistence;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Erp.Api.TableSettings;

public sealed record SavedTableView(string Name, string Query);

public sealed record TableSettingRow(
    string TableKey,
    List<string> HiddenColumns,
    List<string> ColumnOrder,
    Dictionary<string, int> ColumnWidths,
    List<SavedTableView> SavedViews);

public sealed record SaveTableSettingRequest(
    string TableKey,
    List<string> HiddenColumns,
    List<string> ColumnOrder,
    Dictionary<string, int> ColumnWidths,
    List<SavedTableView>? SavedViews = null);

public static class TableSettingsModule
{
    public static IServiceCollection AddTableSettingsModule(this IServiceCollection services) =>
        services.AddSingleton<IErpEndpoints, TableSettingEndpoints>();
}

internal sealed class TableSettingEndpoints : IErpEndpoints
{
    public const int WidthMin = 40;
    public const int WidthMax = 2000;

    public void Map(IEndpointRouteBuilder erp)
    {
        var settings = erp.MapGroup("/table-settings").WithTags("TableSettings");

        settings.MapGet("", List)
            .WithName("ListTableSettings")
            .WithSummary("The caller's saved column settings of every table");

        settings.MapPut("", Save)
            .WithName("SaveTableSetting")
            .WithSummary("Saves the caller's hidden columns, column order, widths and saved views of one table");

        settings.MapDelete("", Reset)
            .WithName("ResetTableSetting")
            .WithSummary("Removes the caller's settings of one table so its defaults apply again");
    }

    private static async Task<Ok<List<TableSettingRow>>> List(ICurrentContext current, ErpDbContext db, CancellationToken ct)
    {
        var rows = await Mine(db, current).AsNoTracking().ToListAsync(ct);
        return TypedResults.Ok(rows.Select(ToRow).ToList());
    }

    private static async Task<Results<Ok<TableSettingRow>, ValidationProblem, ProblemHttpResult>> Save(
        SaveTableSettingRequest request, ICurrentContext current, ErpDbContext db, CancellationToken ct)
    {
        if (current.BusinessUnitId is not { } unitId)
            return TypedResults.Problem(title: "Choose a business unit", statusCode: StatusCodes.Status400BadRequest);

        var hidden = JsonSerializer.Serialize(request.HiddenColumns.Distinct());
        var order = JsonSerializer.Serialize(request.ColumnOrder.Distinct());
        var widths = JsonSerializer.Serialize(request.ColumnWidths);
        var savedViews = request.SavedViews ?? [];
        var views = JsonSerializer.Serialize(savedViews);

        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(request.TableKey) || request.TableKey.Length > UserTableSetting.TableKeyMax)
            errors["tableKey"] = ["Choose a table."];
        if (hidden.Length > UserTableSetting.ValueMax) errors["hiddenColumns"] = ["Too many columns."];
        if (order.Length > UserTableSetting.ValueMax) errors["columnOrder"] = ["Too many columns."];
        if (widths.Length > UserTableSetting.ValueMax) errors["columnWidths"] = ["Too many columns."];
        else if (request.ColumnWidths.Values.Any(w => w is < WidthMin or > WidthMax))
            errors["columnWidths"] = [$"A column is {WidthMin} to {WidthMax} pixels wide."];
        if (views.Length > UserTableSetting.ValueMax || savedViews.Count > UserTableSetting.ViewsMax)
            errors["savedViews"] = [$"Keep up to {UserTableSetting.ViewsMax} saved views."];
        else if (savedViews.Any(v => string.IsNullOrWhiteSpace(v.Name) || v.Name.Length > UserTableSetting.ViewNameMax))
            errors["savedViews"] = [$"A view name is 1 to {UserTableSetting.ViewNameMax} characters."];
        if (errors.Count > 0) return TypedResults.ValidationProblem(errors);

        var setting = await Mine(db, current).SingleOrDefaultAsync(s => s.TableKey == request.TableKey, ct);
        if (setting is null)
        {
            setting = new UserTableSetting
            {
                AccountId = current.AccountId!.Value,
                UserId = current.UserId!.Value,
                TableKey = request.TableKey,
            };
            db.UserTableSettings.Add(setting);
        }

        setting.BusinessUnitId = unitId;
        setting.HiddenColumns = hidden;
        setting.ColumnOrder = order;
        setting.ColumnWidths = widths;
        setting.SavedViews = views;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToRow(setting));
    }

    private static async Task<NoContent> Reset(string tableKey, ICurrentContext current, ErpDbContext db, CancellationToken ct)
    {
        await Mine(db, current).Where(s => s.TableKey == tableKey).ExecuteDeleteAsync(ct);
        return TypedResults.NoContent();
    }

    private static IQueryable<UserTableSetting> Mine(ErpDbContext db, ICurrentContext current) =>
        db.UserTableSettings.Where(s => s.UserId == current.UserId);

    private static TableSettingRow ToRow(UserTableSetting s) => new(
        s.TableKey,
        Parse<List<string>>(s.HiddenColumns) ?? [],
        Parse<List<string>>(s.ColumnOrder) ?? [],
        Parse<Dictionary<string, int>>(s.ColumnWidths) ?? [],
        Parse<List<SavedTableView>>(s.SavedViews) ?? []);

    private static T? Parse<T>(string? json) => string.IsNullOrEmpty(json) ? default : JsonSerializer.Deserialize<T>(json);
}
