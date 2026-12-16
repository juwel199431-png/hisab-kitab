import {
  AppData,
  BankAccount,
  Category,
  DpsInsuranceAccount,
  LoanRecord,
  KuwaitPersonalLoan,
  KuwaitReceivableBorrower,
  KuwaitReceivableTransaction,
  KuwaitPayableLender,
  KuwaitPayableTransaction,
  OfficeCashEntry,
  BdReceivableBorrower,
  BdReceivableTransaction,
  AmanatParty,
  AmanatTransaction,
} from '../types/finance';

export const DEFAULT_BANKS: BankAccount[] = [
  {
    id: 'bank-1',
    name: 'মার্কেন্টাইল ব্যাংক লিঃ (Mercantile Bank Ltd)',
    accountNumber: '',
    branch: 'লোকাল শাখা',
    openingBalance: 2924.44,
    currency: 'BDT',
    color: 'emerald',
  },
  {
    id: 'bank-2',
    name: 'ডাচ্-বাংলা ব্যাংক (Dutch-Bangla Bank)',
    accountNumber: '',
    branch: 'লোকাল শাখা',
    openingBalance: 6000,
    currency: 'BDT',
    color: 'blue',
  },
  {
    id: 'bank-3',
    name: 'পূবালী ব্যাংক (Pubali Bank)',
    accountNumber: '',
    branch: 'লোকাল শাখা',
    openingBalance: 0,
    currency: 'BDT',
    color: 'amber',
  },
];

export const DEFAULT_SAVINGS_ACCOUNTS: DpsInsuranceAccount[] = [
  {
    id: 'dps-1',
    type: 'dps',
    name: '৫ বছর মেয়াদী ডিপিএস (DPS-1)',
    institution: 'মার্কেন্টাইল ব্যাংক লিঃ',
    accountNumber: 'DPS-6551',
    openingBalance: 5000,
    monthlyAmount: 5000,
    currency: 'BDT',
    totalInstallments: 60,
    maturityDate: '2027-12-31',
    notes: 'প্রতি মাসের ৫ তারিখের মধ্যে জমা দেওয়া হয়',
  },
  {
    id: 'dps-2',
    type: 'dps',
    name: '৫ বছর মেয়াদী ডিপিএস (DPS-2)',
    institution: 'মার্কেন্টাইল ব্যাংক লিঃ',
    accountNumber: 'DPS-5991',
    openingBalance: 10000,
    monthlyAmount: 5000,
    currency: 'BDT',
    totalInstallments: 60,
    maturityDate: '2031-12-31',
    notes: 'ভবিষ্যতের জন্য দীর্ঘমেয়াদী সঞ্চয়',
  },
  {
    id: 'ins-1',
    type: 'insurance',
    name: 'মেটলাইফ জীবন বীমা (MetLife Insurance)',
    institution: 'MetLife Bangladesh',
    accountNumber: 'POL-****3622',
    openingBalance: 20978,
    monthlyAmount: 10489,
    currency: 'BDT',
    totalInstallments: 144,
    maturityDate: '2038-06-06',
    notes: 'পারিবারিক সুরক্ষা এবং সঞ্চয় স্কিম',
  },
];

export const DEFAULT_LOANS: LoanRecord[] = [
  {
    id: 'loan-1',
    name: 'ব্যক্তিগত লোন (Personal Loan)',
    lender: 'ব্র্যাক ব্যাংক লিমিটেড',
    totalAmount: 200000,
    installmentAmount: 8500,
    paidAmount: 68000,
    currency: 'BDT',
    startDate: '2024-01-10',
    note: 'মাসিক কিস্তি ব্যাংক ৩ থেকে অটো-ডেবিট',
  },
];

export const DEFAULT_KUWAIT_LOANS: KuwaitPersonalLoan[] = [];

export const DEFAULT_KUWAIT_RECEIVABLE_BORROWERS: KuwaitReceivableBorrower[] = [];
export const DEFAULT_KUWAIT_RECEIVABLE_TRANSACTIONS: KuwaitReceivableTransaction[] = [];

export const DEFAULT_KUWAIT_PAYABLE_LENDERS: KuwaitPayableLender[] = [];
export const DEFAULT_KUWAIT_PAYABLE_TRANSACTIONS: KuwaitPayableTransaction[] = [];
export const DEFAULT_OFFICE_CASH_ENTRIES: OfficeCashEntry[] = [];
export const DEFAULT_BD_RECEIVABLE_BORROWERS: BdReceivableBorrower[] = [];
export const DEFAULT_BD_RECEIVABLE_TRANSACTIONS: BdReceivableTransaction[] = [];
export const DEFAULT_AMANAT_PARTIES: AmanatParty[] = [];
export const DEFAULT_AMANAT_TRANSACTIONS: AmanatTransaction[] = [];

export const DEFAULT_CATEGORIES: Category[] = [
  // Bangladesh Bank Income Categories
  { id: 'cat-inc-1', nameBn: 'কুয়েত রেমিট্যান্স', nameEn: 'Kuwait Remittance', type: 'income', section: 'bd-bank', icon: 'send' },
  { id: 'cat-inc-2', nameBn: 'মাসিক বেতন', nameEn: 'Monthly Salary', type: 'income', section: 'bd-bank', icon: 'briefcase' },
  { id: 'cat-inc-3', nameBn: 'ব্যবসা ও কমিশন', nameEn: 'Business & Commission', type: 'income', section: 'bd-bank', icon: 'trending-up' },
  { id: 'cat-inc-4', nameBn: 'অন্যান্য উৎস থেকে আয়', nameEn: 'Other Income', type: 'income', section: 'bd-bank', icon: 'plus-circle' },
  { id: 'cat-inc-5', nameBn: 'ব্যাংক প্রফিট / লভ্যাংশ', nameEn: 'Bank Profit / Interest', type: 'income', section: 'bd-bank', icon: 'percent' },

  // Bangladesh Bank Expense Categories
  { id: 'cat-exp-1', nameBn: 'পরিবার খরচ (সংসার)', nameEn: 'Family Expenses', type: 'expense', section: 'bd-bank', icon: 'home' },
  { id: 'cat-exp-2', nameBn: 'বাড়ি ভাড়া / মেরামত', nameEn: 'House Rent / Maintenance', type: 'expense', section: 'bd-bank', icon: 'tool' },
  { id: 'cat-exp-3', nameBn: 'চিকিৎসা ও ওষুধ', nameEn: 'Medical & Healthcare', type: 'expense', section: 'bd-bank', icon: 'activity' },
  { id: 'cat-exp-4', nameBn: 'ছেলে-মেয়ের লেখাপড়া', nameEn: 'Children Education', type: 'expense', section: 'bd-bank', icon: 'book' },
  { id: 'cat-exp-5', nameBn: 'লোন কিস্তি পরিশোধ', nameEn: 'Loan Installment', type: 'expense', section: 'bd-bank', icon: 'credit-card' },
  { id: 'cat-exp-6', nameBn: 'ডিপিএস কিস্তি জমা', nameEn: 'Bank DPS Deposit', type: 'expense', section: 'bd-bank', icon: 'piggy-bank' },
  { id: 'cat-exp-7', nameBn: 'ইন্সুরেন্স প্রিমিয়াম জমা', nameEn: 'Insurance Premium', type: 'expense', section: 'bd-bank', icon: 'shield-check' },
  { id: 'cat-exp-8', nameBn: 'জমি / সম্পদ ক্রয়', nameEn: 'Land / Asset Purchase', type: 'expense', section: 'bd-bank', icon: 'map' },
  { id: 'cat-exp-9', nameBn: 'যাতায়াত ও ভ্রমণ', nameEn: 'Travel & Transport', type: 'expense', section: 'bd-bank', icon: 'navigation' },
  { id: 'cat-exp-10', nameBn: 'দান-খয়রাত ও যাকাত', nameEn: 'Charity & Zakat', type: 'expense', section: 'bd-bank', icon: 'heart' },
  { id: 'cat-exp-11', nameBn: 'জরুরি বিবিধ খরচ', nameEn: 'Miscellaneous Emergency', type: 'expense', section: 'bd-bank', icon: 'alert-circle' },

  // Kuwait Personal Daily Expense Categories (Only Expense as requested!)
  { id: 'cat-kwt-1', nameBn: 'খাবার ও রেস্তোরাঁ', nameEn: 'Food & Meals', type: 'expense', section: 'kuwait-personal', icon: 'utensils' },
  { id: 'cat-kwt-2', nameBn: 'মুদি বাজার ও শাকসবজি', nameEn: 'Groceries & Market', type: 'expense', section: 'kuwait-personal', icon: 'shopping-cart' },
  { id: 'cat-kwt-3', nameBn: 'মোবাইল রিচার্জ ও ইন্টারনেট', nameEn: 'Mobile & Internet', type: 'expense', section: 'kuwait-personal', icon: 'wifi' },
  { id: 'cat-kwt-4', nameBn: 'যাতায়াত (ট্যাক্সি/বাস)', nameEn: 'Transportation / Bus / Taxi', type: 'expense', section: 'kuwait-personal', icon: 'truck' },
  { id: 'cat-kwt-5', nameBn: 'চা, কফি ও নাশতা', nameEn: 'Tea & Snacks', type: 'expense', section: 'kuwait-personal', icon: 'coffee' },
  { id: 'cat-kwt-6', nameBn: 'রুম ভাড়া ও বিদ্যুৎ/গ্যাস', nameEn: 'Room Rent & Utility', type: 'expense', section: 'kuwait-personal', icon: 'key' },
  { id: 'cat-kwt-7', nameBn: 'কাপড় চোপড় ও লন্ড্রি', nameEn: 'Clothes & Laundry', type: 'expense', section: 'kuwait-personal', icon: 'tag' },
  { id: 'cat-kwt-8', nameBn: 'ব্যক্তিগত প্রয়োজনীয় দ্রব্যাদি', nameEn: 'Personal Hygiene / Toiletries', type: 'expense', section: 'kuwait-personal', icon: 'user' },
  { id: 'cat-kwt-9', nameBn: 'অন্যান্য দৈনন্দিন খরচ', nameEn: 'Other Personal Expense', type: 'expense', section: 'kuwait-personal', icon: 'more-horizontal' },

  // Boss Salary Daily Expense Categories
  { id: 'cat-boss-1', nameBn: 'কোম্পানি সাইট মালামাল ক্রয়', nameEn: 'Site Materials / Hardware', type: 'expense', section: 'boss-salary', icon: 'package' },
  { id: 'cat-boss-2', nameBn: 'কর্মীদের দুপুরের খাবার / পানি', nameEn: 'Staff Lunch & Water', type: 'expense', section: 'boss-salary', icon: 'coffee' },
  { id: 'cat-boss-3', nameBn: 'অফিস যাতায়াত / পেট্রোল / ডেলিভারি', nameEn: 'Transport / Fuel / Delivery', type: 'expense', section: 'boss-salary', icon: 'truck' },
  { id: 'cat-boss-4', nameBn: 'সরকারি ফি / স্ট্যাম্প / ডকুমেন্ট', nameEn: 'Govt Fees / Stamps / Paperwork', type: 'expense', section: 'boss-salary', icon: 'file-text' },
  { id: 'cat-boss-5', nameBn: 'জরুরি মেরামত ও রক্ষণাবেক্ষণ', nameEn: 'Maintenance & Repairs', type: 'expense', section: 'boss-salary', icon: 'wrench' },
  { id: 'cat-boss-6', nameBn: 'ইউটিলিটি ও বিল পরিশোধ', nameEn: 'Utility & Bills Payment', type: 'expense', section: 'boss-salary', icon: 'zap' },
  { id: 'cat-boss-7', nameBn: 'বসের ব্যক্তিগত নির্দেশিত খরচ', nameEn: 'Boss Directed Special Expense', type: 'expense', section: 'boss-salary', icon: 'check-square' },
  { id: 'cat-boss-8', nameBn: 'অন্যান্য দাপ্তরিক খরচ', nameEn: 'Other Office Expenses', type: 'expense', section: 'boss-salary', icon: 'paperclip' },
];

export const INITIAL_APP_DATA: AppData = {
  version: 1,
  lastUpdated: new Date().toISOString(),
  banks: DEFAULT_BANKS,
  savingsAccounts: DEFAULT_SAVINGS_ACCOUNTS,
  loans: DEFAULT_LOANS,
  kuwaitLoans: DEFAULT_KUWAIT_LOANS,
  kuwaitReceivableBorrowers: DEFAULT_KUWAIT_RECEIVABLE_BORROWERS,
  kuwaitReceivableTransactions: DEFAULT_KUWAIT_RECEIVABLE_TRANSACTIONS,
  kuwaitPayableLenders: DEFAULT_KUWAIT_PAYABLE_LENDERS,
  kuwaitPayableTransactions: DEFAULT_KUWAIT_PAYABLE_TRANSACTIONS,
  officeCashEntries: DEFAULT_OFFICE_CASH_ENTRIES,
  bdReceivableBorrowers: DEFAULT_BD_RECEIVABLE_BORROWERS,
  bdReceivableTransactions: DEFAULT_BD_RECEIVABLE_TRANSACTIONS,
  amanatParties: DEFAULT_AMANAT_PARTIES,
  amanatTransactions: DEFAULT_AMANAT_TRANSACTIONS,
  categories: DEFAULT_CATEGORIES,
  bossDeposits: [],
  transactions: [
    // Kuwait Personal Daily Expenses (Only Expenses)
    {
      id: 'tx-kwt-1',
      section: 'kuwait-personal',
      type: 'expense',
      date: '2026-10-25',
      amount: 4.500,
      currency: 'KWD',
      categoryId: 'cat-kwt-2',
      categoryNameBn: 'মুদি বাজার ও শাকসবজি',
      categoryNameEn: 'Groceries & Market',
      note: 'চাল, তেল ও কাঁচা বাজার',
      createdAt: '2026-10-25T18:00:00Z',
    },
    {
      id: 'tx-kwt-2',
      section: 'kuwait-personal',
      type: 'expense',
      date: '2026-10-26',
      amount: 1.250,
      currency: 'KWD',
      categoryId: 'cat-kwt-1',
      categoryNameBn: 'খাবার ও রেস্তোরাঁ',
      categoryNameEn: 'Food & Meals',
      note: 'দুপুরের খাবার বিরিয়ানি',
      createdAt: '2026-10-26T13:30:00Z',
    },
    {
      id: 'tx-kwt-3',
      section: 'kuwait-personal',
      type: 'expense',
      date: '2026-10-27',
      amount: 5.000,
      currency: 'KWD',
      categoryId: 'cat-kwt-3',
      categoryNameBn: 'মোবাইল রিচার্জ ও ইন্টারনেট',
      categoryNameEn: 'Mobile & Internet',
      note: 'Zain মাসিক ইন্টারনেট প্যাকেজ রিচার্জ',
      createdAt: '2026-10-27T16:15:00Z',
    },
    {
      id: 'tx-kwt-4',
      section: 'kuwait-personal',
      type: 'expense',
      date: '2026-10-28',
      amount: 2.000,
      currency: 'KWD',
      categoryId: 'cat-kwt-4',
      categoryNameBn: 'যাতায়াত (ট্যাক্সি/বাস)',
      categoryNameEn: 'Transportation / Bus / Taxi',
      note: 'কাজে যাতায়াত ট্যাক্সি ভাড়া',
      createdAt: '2026-10-28T08:45:00Z',
    },
    {
      id: 'tx-kwt-5',
      section: 'kuwait-personal',
      type: 'expense',
      date: '2026-10-29',
      amount: 0.600,
      currency: 'KWD',
      categoryId: 'cat-kwt-5',
      categoryNameBn: 'চা, কফি ও নাশতা',
      categoryNameEn: 'Tea & Snacks',
      note: 'চা ও সমুসা নাশতা',
      createdAt: '2026-10-29T19:00:00Z',
    },

    // Emdad Bhai Daily Expenses (KWD - Expenses Only, with Paid/Unpaid)
    {
      id: 'tx-emdad-1',
      section: 'emdad-expense',
      type: 'expense',
      date: '2026-10-22',
      amount: 4.500,
      currency: 'KWD',
      note: 'ইমদাদ ভাই এর রুমের গ্রোসারি বাজার',
      paymentStatus: 'paid',
      createdAt: '2026-10-22T12:00:00Z',
    },
    {
      id: 'tx-emdad-2',
      section: 'emdad-expense',
      type: 'expense',
      date: '2026-10-27',
      amount: 8.250,
      currency: 'KWD',
      note: 'ইমদাদ ভাই এর জন্য ঔষধ ও ফার্মেসি বিল',
      paymentStatus: 'unpaid',
      createdAt: '2026-10-27T15:30:00Z',
    },
    {
      id: 'tx-emdad-3',
      section: 'emdad-expense',
      type: 'expense',
      date: '2026-10-29',
      amount: 3.000,
      currency: 'KWD',
      note: 'কাজের সাইটে যাতায়াত ট্যাক্সি ভাড়া ও নাশতা',
      paymentStatus: 'unpaid',
      createdAt: '2026-10-29T18:00:00Z',
    },

    // Kuwait Extra Income (KWD - Income Only)
    {
      id: 'tx-extra-1',
      section: 'kuwait-extra-income',
      type: 'income',
      date: '2026-10-18',
      amount: 35.000,
      currency: 'KWD',
      note: 'শুক্রবার ওভারটাইম ও ব্যক্তিগত সার্ভিস কাজ',
      createdAt: '2026-10-18T20:00:00Z',
    },
    {
      id: 'tx-extra-2',
      section: 'kuwait-extra-income',
      type: 'income',
      date: '2026-10-25',
      amount: 20.000,
      currency: 'KWD',
      note: 'বিশেষ টেকনিক্যাল মেরামত কাজের পারিশ্রমিক',
      createdAt: '2026-10-25T19:30:00Z',
    },
  ],
};
