using Erp.Metadata;

namespace Erp.Api.Sales.PricingRules;

public sealed class PricingRuleManifest : IFeatureManifestProvider
{
    public const string AppliesOnList = "pricing-applies-on";
    public const string SlabOnList = "pricing-slab-on";
    public const string CountedOnList = "pricing-counted-on";

    public IEnumerable<FeatureManifest> GetManifests() =>
    [
        new(SalesMenu.PricingRule,
        [
            new("general", new("General", "সাধারণ"), 10),
            new("basic", new("Rule", "নিয়ম"), 10, "general"),
            new("offer", new("How the offer works", "অফার কীভাবে কাজ করে"), 20, "general"),
            new("documents", new("Documents", "ডকুমেন্ট"), 30, "general"),
            new("notes", new("Notes", "মন্তব্য"), 40, "general"),
        ],
        [
            new("code", FieldTypes.Text, new("Rule no.", "নিয়ম নম্বর"), "basic", 10)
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
                ListOrder = 50,
                Sort = true,
            },
            new("validTo", FieldTypes.Date, new("Valid to", "কার্যকর শেষ"), "basic", 40)
            {
                Help = new("Leave empty to keep it running.", "চালু রাখতে ফাঁকা রাখুন।"),
                ListOrder = 60,
            },
            new("priority", FieldTypes.Number, new("Priority", "অগ্রাধিকার"), "basic", 50)
            {
                Min = 0,
                Max = 999,
                Default = "10",
                Help = new("A lower number wins when two rules fit the same line.", "একই লাইনে দুটি নিয়ম মিললে কম নম্বরেরটি জেতে।"),
                ListOrder = 40,
                Sort = true,
            },
            new("isExclusive", FieldTypes.Boolean, new("Exclusive", "একক"), "basic", 60)
            {
                Help = new("When this rule is used, no other rule works on the document.", "এই নিয়ম লাগলে ডকুমেন্টে অন্য কোনো নিয়ম লাগবে না।"),
            },

            new("appliesOn", FieldTypes.Lookup, new("Applies on", "যেখানে লাগবে"), "offer", 10)
            {
                Locked = true,
                Lookup = AppliesOnList,
                ListOrder = 30,
                Filter = true,
            },
            new("slabOn", FieldTypes.Lookup, new("Slabs count", "স্ল্যাব যা গোনে"), "offer", 20)
            {
                Locked = true,
                Lookup = SlabOnList,
            },
            new("countedOn", FieldTypes.Lookup, new("Count", "গণনা"), "offer", 30)
            {
                Locked = true,
                Lookup = CountedOnList,
                Help = new("All matching lines together lets mixed items reach a slab.", "সব মিলে যাওয়া লাইন একসাথে গুনলে ভিন্ন আইটেম মিলিয়েও স্ল্যাবে পৌঁছানো যায়।"),
            },

            new("forQuotation", FieldTypes.Boolean, new("Sales quotation", "বিক্রয় কোটেশন"), "documents", 10) { Default = "true" },
            new("forOrder", FieldTypes.Boolean, new("Sales order", "বিক্রয় আদেশ"), "documents", 20) { Default = "true" },
            new("forDelivery", FieldTypes.Boolean, new("Direct delivery", "সরাসরি ডেলিভারি"), "documents", 30) { Default = "true" },

            new("remarks", FieldTypes.TextArea, new("Remarks", "মন্তব্য"), "notes", 10) { MaxLength = 1000 },
        ]),
    ];
}
