import { mergeResources, type AppResources } from '@erp/ui';
import { authResources } from '@/modules/auth/i18n';
import { dashboardResources } from '@/modules/dashboard/i18n';
import { masterDataResources } from '@/common/master-data';
import { itemCategoryResources } from '@/modules/system-setup/item-management/item-category/i18n';
import { itemDepartmentResources } from '@/modules/system-setup/item-management/item-department/i18n';
import { itemMinorCategoryResources } from '@/modules/system-setup/item-management/item-minor-category/i18n';
import { itemProfileResources } from '@/modules/system-setup/item-management/item-profile/i18n';
import { itemSubCategoryResources } from '@/modules/system-setup/item-management/item-sub-category/i18n';
import { uomResources } from '@/modules/system-setup/item-management/uom/i18n';
import { employeeResources } from '@/modules/system-setup/user-management/employee/i18n';
import { userRoleResources } from '@/modules/system-setup/user-management/user-role/i18n';
import { userResources } from '@/modules/system-setup/user-management/user/i18n';
import { partnerResources } from '@/modules/system-setup/partner-management/i18n';
import { customerProfileResources } from '@/modules/system-setup/partner-management/customer-profile/i18n';
import { supplierProfileResources } from '@/modules/system-setup/partner-management/supplier-profile/i18n';
import { approvalResources } from '@/common/approval/i18n';
import { myApprovalsResources } from '@/modules/approval/my-approvals/i18n';
import { documentResources } from '@/common/documents/i18n';
import { salesResources } from '@/modules/sales/i18n';
import { salesPrintResources } from '@/modules/sales/print/i18n';
import { salesReportsResources } from '@/modules/sales/reports/i18n';
import { salesCollectionResources } from '@/modules/sales/sales/sales-collection/i18n';
import { salesReturnResources } from '@/modules/sales/sales/sales-return/i18n';
import { salesDeliveryResources } from '@/modules/sales/sales/sales-delivery/i18n';
import { salesOrderResources } from '@/modules/sales/sales/sales-order/i18n';
import { salesQuotationResources } from '@/modules/sales/sales/sales-quotation/i18n';
import { priceListResources } from '@/modules/sales/setup/price-list/i18n';
import { pricingRuleResources } from '@/modules/sales/setup/pricing-rule/i18n';
import { purchaseRequisitionResources } from '@/modules/procurement/purchase/purchase-requisition/i18n';
import { purchaseOrderResources } from '@/modules/procurement/purchase/purchase-order/i18n';
import { purchaseReceiveResources } from '@/modules/procurement/purchase/purchase-receive/i18n';
import { purchasePaymentResources } from '@/modules/procurement/purchase/purchase-payment/i18n';
import { purchaseReportResources } from '@/modules/procurement/reports/purchase-report/i18n';
import { reportResources } from '@/common/reports/i18n';
import { stockAdjustmentResources } from '@/modules/inventory/stock/stock-adjustment/i18n';
import { stockTransferResources } from '@/modules/inventory/stock/stock-transfer/i18n';
import { stockBalanceResources } from '@/modules/inventory/reports/stock-balance/i18n';
import { stockLedgerResources } from '@/modules/inventory/reports/stock-ledger/i18n';
import { accountingResources } from '@/modules/accounting/i18n';
import { chartOfAccountsResources } from '@/modules/accounting/setup/chart-of-accounts/i18n';
import { postingAccountsResources } from '@/modules/accounting/setup/posting-accounts/i18n';
import { bankAccountsResources } from '@/modules/accounting/setup/bank-accounts/i18n';
import { periodClosingResources } from '@/modules/accounting/setup/period-closing/i18n';
import { taxDepositResources } from '@/modules/accounting/transactions/tax-deposit/i18n';
import { journalResources } from '@/modules/accounting/transactions/journal/i18n';
import { ledgerResources } from '@/modules/accounting/reports/account-ledger/i18n';
import { trialBalanceResources } from '@/modules/accounting/reports/trial-balance/i18n';
import { incomeStatementResources } from '@/modules/accounting/reports/income-statement/i18n';
import { balanceSheetResources } from '@/modules/accounting/reports/balance-sheet/i18n';
import { purchaseReturnResources } from '@/modules/procurement/purchase/purchase-return/i18n';

const commonErpResources: AppResources = {
  en: {
    'shell.productName': 'myErp · ERP',
    'shell.accountAdmin': 'Account admin',
    'shell.businessUnitCount_one': '{{count}} business unit',
    'shell.businessUnitCount_other': '{{count}} business units',
    'bu.switched': 'Switched to {{name}}',
    'placeholder.featureTitle': 'Configuration-driven screen',
    'placeholder.featureText':
      'This screen is rendered by the metadata engine from the configuration published for your business unit. It becomes available once the feature is built and enabled.',
    'placeholder.sectionTitle': 'Coming soon',
    'placeholder.sectionText':
      'This area is part of the roadmap and will be available in a later release.',
    'placeholder.featureKey': 'Feature key',
    'placeholder.status': 'Not configured',
  },
  bn: {
    'shell.productName': 'myErp · ERP',
    'shell.accountAdmin': 'অ্যাকাউন্ট অ্যাডমিন',
    'shell.businessUnitCount_one': '{{count}}টি বিজনেস ইউনিট',
    'shell.businessUnitCount_other': '{{count}}টি বিজনেস ইউনিট',
    'bu.switched': '{{name}}-এ পরিবর্তন করা হয়েছে',
    'placeholder.featureTitle': 'কনফিগারেশন-চালিত স্ক্রিন',
    'placeholder.featureText':
      'এই স্ক্রিনটি আপনার বিজনেস ইউনিটের প্রকাশিত কনফিগারেশন থেকে মেটাডেটা ইঞ্জিন দিয়ে তৈরি হয়। ফিচারটি তৈরি ও চালু হলে এটি ব্যবহার করা যাবে।',
    'placeholder.sectionTitle': 'শীঘ্রই আসছে',
    'placeholder.sectionText': 'এই অংশটি রোডম্যাপে আছে এবং পরবর্তী রিলিজে পাওয়া যাবে।',
    'placeholder.featureKey': 'ফিচার কী',
    'placeholder.status': 'কনফিগার করা হয়নি',
  },
};

export const erpResources = mergeResources(
  commonErpResources,
  authResources,
  dashboardResources,
  itemProfileResources,
  masterDataResources,
  itemDepartmentResources,
  itemCategoryResources,
  itemSubCategoryResources,
  itemMinorCategoryResources,
  uomResources,
  userResources,
  employeeResources,
  userRoleResources,
  partnerResources,
  customerProfileResources,
  supplierProfileResources,
  approvalResources,
  myApprovalsResources,
  documentResources,
  salesResources,
  salesPrintResources,
  salesQuotationResources,
  salesOrderResources,
  salesDeliveryResources,
  salesReturnResources,
  salesCollectionResources,
  salesReportsResources,
  priceListResources,
  pricingRuleResources,
  purchaseRequisitionResources,
  purchaseOrderResources,
  purchaseReceiveResources,
  purchaseReturnResources,
  purchasePaymentResources,
  purchaseReportResources,
  reportResources,
  stockAdjustmentResources,
  stockTransferResources,
  stockBalanceResources,
  stockLedgerResources,
  accountingResources,
  chartOfAccountsResources,
  postingAccountsResources,
  bankAccountsResources,
  periodClosingResources,
  taxDepositResources,
  journalResources,
  ledgerResources,
  trialBalanceResources,
  incomeStatementResources,
  balanceSheetResources,
);
