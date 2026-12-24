export type AccountSection =
  | 'dashboard'
  | 'bd-bank'
  | 'kuwait-personal'
  | 'boss-salary'
  | 'emdad-expense'
  | 'office-cash'
  | 'kuwait-extra-income'
  | 'kuwait-amanat'
  | 'savings-portfolio'
  | 'reports';

export type TransactionType = 'income' | 'expense' | 'transfer';

export interface BankAccount {
  id: string;
  name: string;
  accountNumber: string;
  branch?: string;
  openingBalance: number;
  currency: 'BDT';
  color?: string;
}

export interface DpsInsuranceAccount {
  id: string;
  type: 'dps' | 'insurance';
  name: string;
  institution: string;
  accountNumber: string;
  openingBalance: number;
  monthlyAmount: number;
  currency: 'BDT';
  totalInstallments?: number;
  maturityDate?: string;
  notes?: string;
}

export interface Category {
  id: string;
  nameBn: string;
  nameEn: string;
  type: 'income' | 'expense';
  section: 'bd-bank' | 'kuwait-personal' | 'boss-salary' | 'all';
  icon?: string;
  isCustom?: boolean;
}

export interface Transaction {
  id: string;
  section: 'bd-bank' | 'kuwait-personal' | 'boss-salary' | 'emdad-expense' | 'kuwait-extra-income';
  type: TransactionType;
  date: string; // YYYY-MM-DD
  amount: number;
  currency: 'BDT' | 'KWD';
  categoryId?: string;
  categoryNameBn?: string;
  categoryNameEn?: string;
  bankId?: string; // which bank account in BD
  // For transfers
  fromBankId?: string;
  toBankId?: string;
  transferTargetType?: 'bank' | 'dps' | 'insurance' | 'loan';
  targetSavingsId?: string; // ID of DPS or Insurance
  targetLoanId?: string; // ID of BD Bank Loan
  // Additional info
  note?: string;
  voucherNo?: string; // for vouchers
  paymentMethod?: string;
  paymentStatus?: 'paid' | 'unpaid'; // For Emdad Bhai expense collection tracking
  // Shaker Bhai Salary fund loan tracking (optional, backwards-compatible)
  bossEntryKind?: 'expense' | 'loan_given' | 'loan_return';
  bossLoanSource?: 'cash' | 'bank_card';
  borrowerName?: string;
  relatedLoanId?: string;
  createdAt: string;
}

export interface BossSalaryDeposit {
  id: string;
  month: string; // YYYY-MM
  depositDate: string;
  amount: number;
  currency: 'KWD';
  note?: string;
  receiptNumber?: string;
  createdAt: string;
}

export interface LoanRecord {
  id: string;
  name: string;
  lender: string;
  totalAmount: number;
  installmentAmount: number;
  paidAmount: number;
  currency: 'BDT';
  startDate: string;
  note?: string;
}

// Personal Receivable Loan (কাওকে দিনার লোন দেওয়ার হিসাব)
export interface KuwaitPersonalLoan {
  id: string;
  borrowerName: string; // ধার নেওয়া ব্যক্তির নাম
  amount: number; // ঋণের পরিমাণ (দিনার / KWD)
  currency: 'KWD';
  date: string; // লোন দেওয়ার তারিখ (YYYY-MM-DD)
  dueDate?: string; // ফেরত দেওয়ার সম্ভাব্য তারিখ
  returnDate?: string; // ফেরত পাওয়ার প্রকৃত তারিখ
  status: 'unpaid' | 'paid'; // 'unpaid' (বাকি) | 'paid' (পরিশোধিত)
  note?: string; // বিবরণ ও নোট
  createdAt: string;
}

// Personal Receivable Loan - Borrower Account (যার কাছে আমি দিনার পাই)
export interface KuwaitReceivableBorrower {
  id: string;
  name: string; // ধার গ্রহীতার নাম
  phone?: string;
  dueDate?: string; // টাকা ফেরত দেওয়ার সম্ভাব্য তারিখ
  notes?: string;
  createdAt: string;
}

// Personal Receivable Loan - Transactions (ধার দেওয়া ও আংশিক/সম্পূর্ণ আদায় করার লেনদেন)
export interface KuwaitReceivableTransaction {
  id: string;
  borrowerId: string; // কোন গ্রহীতার অ্যাকাউন্ট
  borrowerName: string; // গ্রহীতার নাম
  type: 'lend' | 'collect'; // 'lend' (লোন প্রদান) | 'collect' (লোন আদায় / ফেরত পাওয়া - মাইনাস)
  amount: number; // দিনার পরিমাণ (KWD)
  currency: 'KWD';
  date: string; // YYYY-MM-DD
  voucherNo?: string;
  note?: string;
  parentLoanId?: string; // Links 'collect' entry to a specific 'lend' transaction
  createdAt: string;
}

// Personal Payable Loan - Lender Account (যার কাছ থেকে লোন নেওয়া হয়েছে)
export interface KuwaitPayableLender {
  id: string;
  name: string; // ঋণদাতার নাম (যেমন: রফিক ভাই, মামুন ভাই)
  phone?: string;
  dueDate?: string; // লোন পরিশোধের শেষ তারিখ
  notes?: string;
  createdAt: string;
}

// Personal Payable Loan - Transactions (ধার নেওয়া ও পরিশোধ করার লেনদেন)
export interface KuwaitPayableTransaction {
  id: string;
  lenderId: string; // কোন ঋণদাতার অ্যাকাউন্ট
  lenderName: string; // ঋণদাতার নাম
  type: 'borrow' | 'repay'; // 'borrow' (লোন গ্রহণ) | 'repay' (লোন পরিশোধ / মাইনাস)
  amount: number; // দিনার পরিমাণ (KWD)
  currency: 'KWD';
  date: string; // YYYY-MM-DD
  voucherNo?: string;
  note?: string;
  parentLoanId?: string; // Links 'repay' entry to a specific 'borrow' transaction
  createdAt: string;
}

export interface OfficeCashLineItem {
  id: string;
  label: string; // কার বাবদ / কোন খাত
  amount: number;
  note?: string;
}

export interface OfficeCashEntry {
  id: string;
  type: 'opening' | 'cash_in' | 'expense'; // 'opening' = প্রারম্ভিক জের | 'cash_in' = অ্যাকাউন্টস থেকে ক্যাশ গ্রহণ (+) | 'expense' = ক্যাশ থেকে খরচ (-)
  date: string; // YYYY-MM-DD
  amount: number;
  currency: 'KWD';
  voucherNo?: string;
  partyOrPurpose?: string; // কার বাবদ / প্রধান শিরোনাম
  items?: OfficeCashLineItem[]; // কাগজের স্লিপের মতো কার বাবদ কত টাকা বিভাজন
  note?: string;
  createdAt: string;
}

// BD Bank Receivable Loan - Borrower Account (বাংলাদেশের ব্যাংক থেকে যাকে টাকা লোন দেওয়া হয়েছে)
export interface BdReceivableBorrower {
  id: string;
  name: string;
  phone?: string;
  dueDate?: string;
  notes?: string;
  createdAt: string;
}

// BD Bank Receivable Loan - Transactions (ব্যাংক থেকে লোন প্রদান '-' ও ব্যাংকে ফেরত '+' লেনদেন)
export interface BdReceivableTransaction {
  id: string;
  borrowerId: string;
  borrowerName: string;
  bankId: string; // 'lend' হলে এই ব্যাংক থেকে বিয়োগ (-), 'collect' হলে এই ব্যাংকে যোগ (+)
  type: 'lend' | 'collect';
  amount: number;
  currency: 'BDT';
  date: string; // YYYY-MM-DD
  voucherNo?: string;
  note?: string;
  parentLoanId?: string; // Links 'collect' entry to a specific 'lend' transaction
  createdAt: string;
}

// Kuwait Amanat / Held Deposit Fund - Party Account (যিনি আমার কাছে দিনার জমা রেখেছেন)
export interface AmanatParty {
  id: string;
  name: string;
  phone?: string;
  notes?: string;
  createdAt: string;
}

export type AmanatTransactionType = 'deposit' | 'expense' | 'collection' | 'settlement';

// Kuwait Amanat / Held Deposit Fund - Transactions
// 'deposit' (+) = টাকা জমা গ্রহণ | 'expense' (-) = জমা টাকা থেকে খরচ
// 'collection' (+) = খরচ কালেকশন করে তহবিল বরাবর করা | 'settlement' (-) = বাকি টাকা উক্ত ব্যক্তিকে বুঝিয়ে দেওয়া
export interface AmanatTransaction {
  id: string;
  partyId: string;
  partyName: string;
  type: AmanatTransactionType;
  amount: number;
  currency: 'KWD';
  date: string; // YYYY-MM-DD
  voucherNo?: string;
  note?: string;
  isCollected?: boolean; // For 'expense' entries: marks whether this expense was later collected/replenished
  linkedExpenseIds?: string[]; // For 'collection' entries: references expense IDs covered by this collection
  createdAt: string;
}

export interface AppData {
  version: number;
  lastUpdated: string;
  kwdRate?: number;
  banks: BankAccount[];
  savingsAccounts: DpsInsuranceAccount[];
  loans: LoanRecord[];
  bdReceivableBorrowers?: BdReceivableBorrower[];
  bdReceivableTransactions?: BdReceivableTransaction[];
  kuwaitLoans?: KuwaitPersonalLoan[]; // Legacy Personal Receivable Loans
  kuwaitReceivableBorrowers?: KuwaitReceivableBorrower[]; // Personal Receivable Borrowers (ব্যক্তিগত পাওনা অ্যাকাউন্ট)
  kuwaitReceivableTransactions?: KuwaitReceivableTransaction[]; // Personal Receivable Transactions (ধার দেওয়া ও আদায়)
  kuwaitPayableLenders?: KuwaitPayableLender[]; // Personal Payable Lenders (ব্যক্তিগত দেনা অ্যাকাউন্ট)
  kuwaitPayableTransactions?: KuwaitPayableTransaction[]; // Personal Payable Transactions (ধার নেওয়া ও পরিশোধ)
  officeCashEntries?: OfficeCashEntry[]; // Office / Accounts Daily Cash Handover & Expense Ledger (KWD)
  amanatParties?: AmanatParty[]; // Kuwait Client Amanat / Held Deposit Fund Parties (KWD)
  amanatTransactions?: AmanatTransaction[]; // Kuwait Client Amanat Deposits, Expenses, Collections & Settlements (KWD)
  categories: Category[];
  transactions: Transaction[];
  bossDeposits: BossSalaryDeposit[];
}

export interface SmartAlert {
  id: string;
  type: 'receivable_loan' | 'bd_receivable_loan' | 'payable_loan' | 'savings_installment' | 'emdad_unpaid';
  titleBn: string;
  titleEn: string;
  descriptionBn: string;
  descriptionEn: string;
  amount: number;
  currency: 'BDT' | 'KWD';
  targetDate?: string;
  isOverdue: boolean;
  actionSection: AccountSection;
}


