using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Erp.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PriceList : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PriceList",
                columns: table => new
                {
                    PriceListID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PriceListCode = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    PriceListName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    CustomerID = table.Column<int>(type: "int", nullable: true),
                    CustomerGroupID = table.Column<int>(type: "int", nullable: true),
                    PriceTypeID = table.Column<int>(type: "int", nullable: true),
                    ValidFrom = table.Column<DateOnly>(type: "date", nullable: false),
                    ValidTo = table.Column<DateOnly>(type: "date", nullable: true),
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
                    table.PrimaryKey("PK_PriceList", x => x.PriceListID);
                    table.ForeignKey(
                        name: "FK_PriceList_Accounts_AccountID",
                        column: x => x.AccountID,
                        principalTable: "Accounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PriceList_BusinessUnits_BusinessUnitID",
                        column: x => x.BusinessUnitID,
                        principalTable: "BusinessUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PriceList_Customer_CustomerID",
                        column: x => x.CustomerID,
                        principalTable: "Customer",
                        principalColumn: "CustomerID");
                    table.ForeignKey(
                        name: "FK_PriceList_LookupValues_CustomerGroupID",
                        column: x => x.CustomerGroupID,
                        principalTable: "LookupValues",
                        principalColumn: "LookupValueID");
                    table.ForeignKey(
                        name: "FK_PriceList_LookupValues_PriceTypeID",
                        column: x => x.PriceTypeID,
                        principalTable: "LookupValues",
                        principalColumn: "LookupValueID");
                });

            migrationBuilder.CreateTable(
                name: "PricingAdjustment",
                columns: table => new
                {
                    PricingAdjustmentID = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    AccountID = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BusinessUnitID = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Feature = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    DocumentID = table.Column<int>(type: "int", nullable: false),
                    LineSequence = table.Column<int>(type: "int", nullable: true),
                    SourceKind = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    SourceID = table.Column<int>(type: "int", nullable: false),
                    SourceLineID = table.Column<int>(type: "int", nullable: true),
                    Amount = table.Column<decimal>(type: "decimal(18,4)", precision: 18, scale: 4, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PricingAdjustment", x => x.PricingAdjustmentID);
                    table.ForeignKey(
                        name: "FK_PricingAdjustment_BusinessUnits_BusinessUnitID",
                        column: x => x.BusinessUnitID,
                        principalTable: "BusinessUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PriceListLine",
                columns: table => new
                {
                    PriceListLineID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PriceListID = table.Column<int>(type: "int", nullable: false),
                    Sequence = table.Column<int>(type: "int", nullable: false),
                    ItemID = table.Column<int>(type: "int", nullable: false),
                    UomID = table.Column<int>(type: "int", nullable: false),
                    FromQuantity = table.Column<decimal>(type: "decimal(18,4)", precision: 18, scale: 4, nullable: false),
                    Price = table.Column<decimal>(type: "decimal(18,4)", precision: 18, scale: 4, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PriceListLine", x => x.PriceListLineID);
                    table.ForeignKey(
                        name: "FK_PriceListLine_Item_ItemID",
                        column: x => x.ItemID,
                        principalTable: "Item",
                        principalColumn: "ItemID");
                    table.ForeignKey(
                        name: "FK_PriceListLine_PriceList_PriceListID",
                        column: x => x.PriceListID,
                        principalTable: "PriceList",
                        principalColumn: "PriceListID",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_PriceListLine_UnitOfMeasure_UomID",
                        column: x => x.UomID,
                        principalTable: "UnitOfMeasure",
                        principalColumn: "UomID");
                });

            migrationBuilder.CreateIndex(
                name: "IX_PriceList_AccountID",
                table: "PriceList",
                column: "AccountID");

            migrationBuilder.CreateIndex(
                name: "IX_PriceList_BusinessUnitID_isActive_ValidFrom",
                table: "PriceList",
                columns: new[] { "BusinessUnitID", "isActive", "ValidFrom" });

            migrationBuilder.CreateIndex(
                name: "IX_PriceList_BusinessUnitID_PriceListCode",
                table: "PriceList",
                columns: new[] { "BusinessUnitID", "PriceListCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PriceList_CustomerGroupID",
                table: "PriceList",
                column: "CustomerGroupID");

            migrationBuilder.CreateIndex(
                name: "IX_PriceList_CustomerID",
                table: "PriceList",
                column: "CustomerID");

            migrationBuilder.CreateIndex(
                name: "IX_PriceList_PriceTypeID",
                table: "PriceList",
                column: "PriceTypeID");

            migrationBuilder.CreateIndex(
                name: "IX_PriceListLine_ItemID",
                table: "PriceListLine",
                column: "ItemID");

            migrationBuilder.CreateIndex(
                name: "IX_PriceListLine_PriceListID_ItemID_UomID_FromQuantity",
                table: "PriceListLine",
                columns: new[] { "PriceListID", "ItemID", "UomID", "FromQuantity" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PriceListLine_UomID",
                table: "PriceListLine",
                column: "UomID");

            migrationBuilder.CreateIndex(
                name: "IX_PricingAdjustment_BusinessUnitID_Feature_DocumentID",
                table: "PricingAdjustment",
                columns: new[] { "BusinessUnitID", "Feature", "DocumentID" });

            migrationBuilder.CreateIndex(
                name: "IX_PricingAdjustment_SourceKind_SourceID",
                table: "PricingAdjustment",
                columns: new[] { "SourceKind", "SourceID" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PriceListLine");

            migrationBuilder.DropTable(
                name: "PricingAdjustment");

            migrationBuilder.DropTable(
                name: "PriceList");
        }
    }
}
