using Erp.Core.Modules;
using Erp.Metadata;

namespace Erp.Api.Documents;

internal static class LineFields
{
    public static SectionDef Section(int order) => new(LineSection.Key, new("Items", "আইটেম"), order, "general", 4);

    public static IEnumerable<FieldDef> ItemAndQuantity(MenuText? quantityLabel = null) =>
    [
        new("itemId", FieldTypes.Number, new("Item", "আইটেম"), LineSection.Key, 10) { Locked = true, ColSpan = 2, ListOrder = 10 },
        new("quantity", FieldTypes.Decimal, quantityLabel ?? new("Quantity", "পরিমাণ"), LineSection.Key, 20) { Locked = true, Min = 0, ListOrder = 20 },
    ];

    public static IEnumerable<FieldDef> Priced() =>
    [
        new("price", FieldTypes.Money, new("Price", "দাম"), LineSection.Key, 40) { Min = 0, ListOrder = 30 },
        new("discount", FieldTypes.Money, new("Discount", "ছাড়"), LineSection.Key, 50) { Min = 0, ListOrder = 40 },
        new("vatPercentage", FieldTypes.Percent, new("VAT", "ভ্যাট"), LineSection.Key, 60) { Min = 0, Max = 100, ListOrder = 50 },
    ];

    public static FieldDef Rate(int order) =>
        new("rate", FieldTypes.Money, new("Rate", "দর"), LineSection.Key, order) { Min = 0, ListOrder = 30 };

    public static FieldDef Remarks(int order) =>
        new("lineRemarks", FieldTypes.Text, new("Remarks", "মন্তব্য"), LineSection.Key, order) { MaxLength = 300, ColSpan = 2, ListOrder = 90 };

    public static FieldDef Batch(int order) =>
        new("batch", FieldTypes.Text, new("Batch", "ব্যাচ"), LineSection.Key, order) { MaxLength = 100, ListOrder = 60 };
}
