import type { AppResources } from '@erp/ui';

export const priceListResources: AppResources = {
  en: {
    'priceList.title': 'Price List',
    'priceList.subtitle':
      'Prices for a customer, a customer group or a price type in {{unit}}. The most specific list wins.',
    'priceList.new': 'New price list',
    'priceList.search': 'Search number, name, item…',
    'priceList.searchLabel': 'Search price lists',
    'priceList.emptyTitle': 'No price lists yet',
    'priceList.emptyText':
      'Give a customer, a customer group or a price type its own prices. Sales documents pick them up by themselves.',
    'priceList.exportFile': 'price-lists',
    'priceList.notFound': 'This price list does not exist.',
    'priceList.backToList': 'Back to price lists',
    'priceList.col.items': 'Items',
    'priceList.form.newTitle': 'New price list',
    'priceList.form.editTitle': 'Edit price list',
    'priceList.form.save': 'Save price list',
    'priceList.form.saved': 'Price list {{code}} saved',
    'priceList.lines.description':
      'Add an item once for each starting quantity: a bigger quantity can get a lower price.',
    'priceList.lines.fromQuantity': 'From quantity',
    'priceList.lines.price': 'Price',
    'priceList.used': 'In use',
    'priceList.usedHint':
      'Saved documents use this list, so its customer, start date and prices stay as they are. Make a new list to change them.',
    'priceList.meta.valid': 'From {{from}} to {{to}}',
    'priceList.meta.open': 'From {{from}}, no end date',
    'priceList.meta.for': 'For {{target}}',
  },
  bn: {
    'priceList.title': 'মূল্য তালিকা',
    'priceList.subtitle':
      '{{unit}}-এ কোনো গ্রাহক, গ্রাহক গ্রুপ বা মূল্যের ধরনের জন্য দাম। সবচেয়ে নির্দিষ্ট তালিকাটি কাজে লাগে।',
    'priceList.new': 'নতুন মূল্য তালিকা',
    'priceList.search': 'নম্বর, নাম, আইটেম খুঁজুন…',
    'priceList.searchLabel': 'মূল্য তালিকা খুঁজুন',
    'priceList.emptyTitle': 'এখনো কোনো মূল্য তালিকা নেই',
    'priceList.emptyText':
      'কোনো গ্রাহক, গ্রাহক গ্রুপ বা মূল্যের ধরনের জন্য আলাদা দাম ঠিক করুন। বিক্রয়ের ডকুমেন্টে দাম নিজে থেকেই বসবে।',
    'priceList.exportFile': 'price-lists',
    'priceList.notFound': 'এই মূল্য তালিকাটি নেই।',
    'priceList.backToList': 'মূল্য তালিকায় ফিরে যান',
    'priceList.col.items': 'আইটেম',
    'priceList.form.newTitle': 'নতুন মূল্য তালিকা',
    'priceList.form.editTitle': 'মূল্য তালিকা সম্পাদনা',
    'priceList.form.save': 'মূল্য তালিকা সংরক্ষণ',
    'priceList.form.saved': 'মূল্য তালিকা {{code}} সংরক্ষিত হয়েছে',
    'priceList.lines.description':
      'প্রতিটি শুরুর পরিমাণের জন্য আইটেমটি একবার যোগ করুন: বেশি পরিমাণে কম দাম দেওয়া যায়।',
    'priceList.lines.fromQuantity': 'সর্বনিম্ন পরিমাণ',
    'priceList.lines.price': 'দাম',
    'priceList.used': 'ব্যবহৃত',
    'priceList.usedHint':
      'সংরক্ষিত ডকুমেন্ট এই তালিকা ব্যবহার করছে, তাই এর গ্রাহক, শুরুর তারিখ ও দাম বদলানো যাবে না। বদলাতে নতুন তালিকা তৈরি করুন।',
    'priceList.meta.valid': '{{from}} থেকে {{to}} পর্যন্ত',
    'priceList.meta.open': '{{from}} থেকে, শেষ তারিখ নেই',
    'priceList.meta.for': '{{target}}-এর জন্য',
  },
};
