using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Erp.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PricingRule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PricingRule",
                columns: table => new
                {
                    PricingRuleID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PricingRuleCode = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    PricingRuleName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    ValidFrom = table.Column<DateOnly>(type: "date", nullable: false),
                    ValidTo = table.Column<DateOnly>(type: "date", nullable: true),
                    Priority = table.Column<int>(type: "int", nullable: false),
                    IsExclusive = table.Column<bool>(type: "bit", nullable: false),
                    AppliesOn = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    SlabOn = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    CountedOn = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    ForQuotation = table.Column<bool>(type: "bit", nullable: false),
                    ForOrder = table.Column<bool>(type: "bit", nullable: false),
                    ForDelivery = table.Column<bool>(type: "bit", nullable: false),
                    Remarks = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    AccountID = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BusinessUnitID = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    isActive = table.Column<bool>(type: "bit", nullable: false),
                    TransactionDate = table.Column<DateTime>(type: "datetime", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime", nullable: true),
                    CreatedByID = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ModifiedByID = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ModifiedAt = table.Column<DateTime>(type: "datetime", nullable: true),
                    CustomData = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PricingRule", x => x.PricingRuleID);
                    table.ForeignKey(
                        name: "FK_PricingRule_Accounts_AccountID",
                        column: x => x.AccountID,
                        principalTable: "Accounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PricingRule_BusinessUnits_BusinessUnitID",
                        column: x => x.BusinessUnitID,
                        principalTable: "BusinessUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PricingRuleSlab",
                columns: table => new
                {
                    PricingRuleSlabID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PricingRuleID = table.Column<int>(type: "int", nullable: false),
                    Sequence = table.Column<int>(type: "int", nullable: false),
                    FromValue = table.Column<decimal>(type: "decimal(18,4)", precision: 18, scale: 4, nullable: false),
                    Reward = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Value = table.Column<decimal>(type: "decimal(18,4)", precision: 18, scale: 4, nullable: false),
                    FreeItemID = table.Column<int>(type: "int", nullable: true),
                    FreeQuantity = table.Column<decimal>(type: "decimal(18,4)", precision: 18, scale: 4, nullable: false),
                    ForEvery = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PricingRuleSlab", x => x.PricingRuleSlabID);
                    table.ForeignKey(
                        name: "FK_PricingRuleSlab_Item_FreeItemID",
                        column: x => x.FreeItemID,
                        principalTable: "Item",
                        principalColumn: "ItemID");
                    table.ForeignKey(
                        name: "FK_PricingRuleSlab_PricingRule_PricingRuleID",
                        column: x => x.PricingRuleID,
                        principalTable: "PricingRule",
                        principalColumn: "PricingRuleID",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PricingRuleTarget",
                columns: table => new
                {
                    PricingRuleTargetID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PricingRuleID = table.Column<int>(type: "int", nullable: false),
                    Kind = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ValueID = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PricingRuleTarget", x => x.PricingRuleTargetID);
                    table.ForeignKey(
                        name: "FK_PricingRuleTarget_PricingRule_PricingRuleID",
                        column: x => x.PricingRuleID,
                        principalTable: "PricingRule",
                        principalColumn: "PricingRuleID",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PricingRule_AccountID",
                table: "PricingRule",
                column: "AccountID");

            migrationBuilder.CreateIndex(
                name: "IX_PricingRule_BusinessUnitID_isActive_ValidFrom",
                table: "PricingRule",
                columns: new[] { "BusinessUnitID", "isActive", "ValidFrom" });

            migrationBuilder.CreateIndex(
                name: "IX_PricingRule_BusinessUnitID_PricingRuleCode",
                table: "PricingRule",
                columns: new[] { "BusinessUnitID", "PricingRuleCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PricingRuleSlab_FreeItemID",
                table: "PricingRuleSlab",
                column: "FreeItemID");

            migrationBuilder.CreateIndex(
                name: "IX_PricingRuleSlab_PricingRuleID",
                table: "PricingRuleSlab",
                column: "PricingRuleID");

            migrationBuilder.CreateIndex(
                name: "IX_PricingRuleTarget_PricingRuleID_Kind_ValueID",
                table: "PricingRuleTarget",
                columns: new[] { "PricingRuleID", "Kind", "ValueID" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PricingRuleSlab");

            migrationBuilder.DropTable(
                name: "PricingRuleTarget");

            migrationBuilder.DropTable(
                name: "PricingRule");
        }
    }
}
