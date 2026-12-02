using Erp.Api.Documents;
using Erp.Api.PartnerManagement;
using Erp.Metadata;

namespace Erp.Api.Sales.PriceLists;

public sealed class PriceListManifest : IFeatureManifestProvider
{
    public IEnumerable<FeatureManifest> GetManifests() =>
    [
        new(SalesMenu.PriceList,
        [
            new("general", new("General", "সাধারণ"), 10),
            new("basic", new("Price list", "মূল্য তালিকা"), 10, "general"),
            new("target", new("Price for", "কার জন্য দাম"), 20, "general"),
            new("notes", new("Notes", "মন্তব্য"), 30, "general"),
            LineFields.Section(40),
        ],
        [
            new("code", FieldTypes.Text, new("List no.", "তালিকা নম্বর"), "basic", 10)
            {
                MaxLength = 50,
                Help = new("Leave empty to generate one.", "ফাঁকা রাখলে একটি নম্বর তৈরি হবে।"),
                Placeholder = new("Generated on save", "সংরক্ষণের সময় তৈরি হবে"),
                ListOrder = 10,
                Sort = true,
            },
            new("name", FieldTypes.Text, new("Name", "নাম"), "basic", 20)
            {
                Locked = true,
                MaxLength = 200,
                ColSpan = 2,
                ListOrder = 20,
                Sort = true,
            },
            new("validFrom", FieldTypes.Date, new("Valid from", "কার্যকর শুরু"), "basic", 30)
            {
                Locked = true,
                ListOrder = 60,
                Sort = true,
            },
            new("validTo", FieldTypes.Date, new("Valid to", "কার্যকর শেষ"), "basic", 40)
            {
                Help = new("Leave empty to keep it running.", "চালু রাখতে ফাঁকা রাখুন।"),
                ListOrder = 70,
            },

            new("customerId", FieldTypes.Lookup, new("Customer", "গ্রাহক"), "target", 10)
            {
                Lookup = SalesLookups.Customer,
                ColSpan = 2,
                Help = new("Fill only one of customer, customer group or price type.", "গ্রাহক, গ্রাহক গ্রুপ বা মূল্যের ধরনের যেকোনো একটি দিন।"),
                ListOrder = 30,
                Filter = true,
            },
            new("customerGroupId", FieldTypes.Lookup, new("Customer group", "গ্রাহক গ্রুপ"), "target", 20)
            {
                Lookup = PartnerLookups.CustomerGroup,
                ListOrder = 40,
                Filter = true,
            },
            new("priceTypeId", FieldTypes.Lookup, new("Price type", "মূল্যের ধরন"), "target", 30)
            {
                Lookup = PartnerLookups.PriceType,
                ListOrder = 50,
                Filter = true,
            },

            new("remarks", FieldTypes.TextArea, new("Remarks", "মন্তব্য"), "notes", 10) { MaxLength = 1000 },

            .. LineFields.ItemAndQuantity(new("From quantity", "সর্বনিম্ন পরিমাণ")),
            new("price", FieldTypes.Money, new("Price", "দাম"), LineSection.Key, 40) { Min = 0, ListOrder = 30 },
        ]),
    ];
}
