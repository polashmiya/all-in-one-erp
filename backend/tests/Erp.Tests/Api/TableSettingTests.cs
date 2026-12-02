using System.Net;
using System.Net.Http.Json;
using Erp.Api.TableSettings;
using Erp.Tests.Infrastructure;

namespace Erp.Tests.Api;

[Collection(ApiCollection.Name)]
public sealed class TableSettingTests(ApiFactory factory)
{
    private const string Settings = "/api/erp/table-settings";

    [Fact]
    public async Task A_user_saves_updates_and_resets_the_columns_of_a_table()
    {
        var admin = await AdminAsync();
        var key = $"/table/{Guid.NewGuid():N}";

        await admin.PutAsJsonAsync(Settings, new SaveTableSettingRequest(key, ["code"], ["name", "code"], new() { ["name"] = 240 }));
        var saved = await admin.PutAsJsonAsync(Settings, new SaveTableSettingRequest(key, ["status"], ["code", "name"], new() { ["code"] = 120 }));
        var listed = await admin.GetFromJsonAsync<List<TableSettingRow>>(Settings);

        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        var row = Assert.Single(listed!, r => r.TableKey == key);
        Assert.Equal(["status"], row.HiddenColumns);
        Assert.Equal(["code", "name"], row.ColumnOrder);
        Assert.Equal(new Dictionary<string, int> { ["code"] = 120 }, row.ColumnWidths);

        var reset = await admin.DeleteAsync($"{Settings}?tableKey={Uri.EscapeDataString(key)}");
        var afterReset = await admin.GetFromJsonAsync<List<TableSettingRow>>(Settings);

        Assert.Equal(HttpStatusCode.NoContent, reset.StatusCode);
        Assert.DoesNotContain(afterReset!, r => r.TableKey == key);
    }

    [Fact]
    public async Task Settings_belong_to_one_user_and_follow_them_across_units()
    {
        var key = $"/table/{Guid.NewGuid():N}";
        var login = await factory.ErpAdminLoginAsync();
        await factory.CreateClient(login.AccessToken, factory.DhakaId)
            .PutAsJsonAsync(Settings, new SaveTableSettingRequest(key, ["code"], [], []));

        var inChattogram = await factory.CreateClient(login.AccessToken, factory.ChattogramId)
            .GetFromJsonAsync<List<TableSettingRow>>(Settings);
        var viewer = factory.CreateClient((await factory.ErpLoginAsync(ApiFactory.ViewerEmail, ApiFactory.TestPassword)).AccessToken, factory.DhakaId);
        var forViewer = await viewer.GetFromJsonAsync<List<TableSettingRow>>(Settings);

        Assert.Contains(inChattogram!, r => r.TableKey == key);
        Assert.DoesNotContain(forViewer!, r => r.TableKey == key);
    }

    [Fact]
    public async Task Saved_views_are_kept_with_the_columns_and_checked()
    {
        var admin = await AdminAsync();
        var key = $"/table/{Guid.NewGuid():N}";
        List<SavedTableView> views = [new("Dhaka customers", "?districtId=1"), new("Inactive", "?view=inactive")];

        await admin.PutAsJsonAsync(Settings, new SaveTableSettingRequest(key, [], [], [], views));
        var row = Assert.Single((await admin.GetFromJsonAsync<List<TableSettingRow>>(Settings))!, r => r.TableKey == key);
        var blank = await admin.PutAsJsonAsync(Settings, new SaveTableSettingRequest(key, [], [], [], [new(" ", "?x=1")]));

        Assert.Equal(views, row.SavedViews);
        Assert.Equal(HttpStatusCode.BadRequest, blank.StatusCode);
    }

    [Fact]
    public async Task A_width_out_of_range_is_rejected()
    {
        var admin = await AdminAsync();

        var response = await admin.PutAsJsonAsync(Settings, new SaveTableSettingRequest("/table/x", [], [], new() { ["name"] = 5 }));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    private async Task<HttpClient> AdminAsync()
    {
        var login = await factory.ErpAdminLoginAsync();
        return factory.CreateClient(login.AccessToken, factory.DhakaId);
    }
}
