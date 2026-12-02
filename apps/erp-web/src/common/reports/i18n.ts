import type { AppResources } from '@erp/ui';

export const reportResources: AppResources = {
  en: {
    'report.period': 'Period',
    'report.print': 'Print',
    'report.printPeriod': 'Period: {{range}}',
    'report.printedBy': 'Printed by {{name}} on {{at}}',
    'report.printRows_one': '{{count}} row',
    'report.printRows_other': '{{count}} rows',
    'report.emptyTitle': 'Nothing to show',
    'report.emptyText': 'No approved record matches these filters.',
  },
  bn: {
    'report.period': 'সময়কাল',
    'report.print': 'প্রিন্ট',
    'report.printPeriod': 'সময়কাল: {{range}}',
    'report.printedBy': '{{name}} প্রিন্ট করেছেন, {{at}}',
    'report.printRows_one': '{{count}}টি সারি',
    'report.printRows_other': '{{count}}টি সারি',
    'report.emptyTitle': 'দেখানোর মতো কিছু নেই',
    'report.emptyText': 'এই ফিল্টারে কোনো অনুমোদিত রেকর্ড নেই।',
  },
};
