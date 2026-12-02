using Erp.Api.Accounting;
using Erp.Api.Approvals;
using Erp.Api.Auth;
using Erp.Api.Drafts;
using Erp.Api.Endpoints;
using Erp.Api.Hosting;
using Erp.Api.Inventory;
using Erp.Api.Metadata;
using Erp.Api.Navigation;
using Erp.Api.Panel.Accounts;
using Erp.Api.Panel.Approvals;
using Erp.Api.Locations;
using Erp.Api.Lookups;
using Erp.Api.Panel.Configuration;
using Erp.Api.Panel.ErpUsers;
using Erp.Api.PartnerManagement;
using Erp.Api.Procurement;
using Erp.Api.Sales;
using Erp.Api.TableSettings;
using Erp.Api.UserManagement;
using Erp.Api.Panel.Lookups;
using Erp.Api.Panel.Navigation;
using Erp.Core.Modules;
using Erp.Core.Tenancy;
using Erp.Infrastructure;
using Erp.Infrastructure.Persistence.Seeding;
using Erp.Api.Audit;
using Erp.Api.Documents;
using Erp.Api.Dashboard;
using Erp.Modules.Inventory;
using Scalar.AspNetCore;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSerilog((services, logger) => logger
    .ReadFrom.Configuration(builder.Configuration)
    .ReadFrom.Services(services)
    .Enrich.FromLogContext());

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ConflictExceptionHandler>();
builder.Services.AddErpOpenApi();
builder.Services.AddFrontendCors(builder.Configuration);
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<HttpCurrentContext>();
builder.Services.AddScoped<ICurrentContext>(provider => provider.GetRequiredService<HttpCurrentContext>());
builder.Services.AddErpAuthentication(builder.Configuration);
builder.Services.AddRequestValidation();
builder.Services.AddLoginRateLimiting(builder.Configuration);
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddInventoryModule();
builder.Services.AddUserManagementModule();
builder.Services.AddPartnerManagementModule();
builder.Services.AddSalesModule();
builder.Services.AddProcurementModule();
builder.Services.AddStockModule();
builder.Services.AddAccountingModule();
builder.Services.AddApprovalModule();
builder.Services.AddDashboardModule();
builder.Services.AddRecordAuditModule();
builder.Services.AddDocumentLinkModule();
builder.Services.AddDraftsModule(builder.Configuration);
builder.Services.AddTableSettingsModule();
builder.Services.AddScoped<AccountSetupService>();
builder.Services.AddScoped<AccountFeatureService>();
builder.Services.AddScoped<FeatureConfigurationService>();

var app = builder.Build();

await app.Services.InitializeDatabaseAsync();
await app.Services.PostEarlierPurchasesAsync();

app.UseSerilogRequestLogging();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors(CorsSetup.PolicyName);
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapOpenApi();
app.MapScalarApiReference("/docs", options => options
    .WithTitle("myErp API")
    .WithDefaultHttpClient(ScalarTarget.JavaScript, ScalarClient.Fetch));

app.MapHealthEndpoints();
app.MapSystemEndpoints();

var panel = app.MapPanelApi();
panel.MapPanelAuthEndpoints();
panel.MapPanelNavigationEndpoints();
panel.MapAccountEndpoints();
panel.MapAccountEditEndpoints();
panel.MapPanelErpMenuEndpoints();
panel.MapFeatureConfigurationEndpoints();
panel.MapLookupListEndpoints();
panel.MapConfigurationHistoryEndpoints();
panel.MapPanelErpUserEndpoints();
panel.MapUnitFeatureEndpoints();
panel.MapApprovalLevelEndpoints();
foreach (var endpoints in app.Services.GetServices<IPanelEndpoints>()) endpoints.Map(panel);

var erp = app.MapErpApi();
erp.MapErpAuthEndpoints();
erp.MapErpNavigationEndpoints();
erp.MapFeatureConfigEndpoints();
erp.MapLookupEndpoints();
erp.MapLocationEndpoints();
foreach (var endpoints in app.Services.GetServices<IErpEndpoints>()) endpoints.Map(erp);

app.Run();

/// <summary>Exposed for WebApplicationFactory in integration tests.</summary>
public partial class Program;
