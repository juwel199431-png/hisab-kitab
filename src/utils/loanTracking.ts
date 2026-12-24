export interface LoanOriginInput {
  id: string;
  groupKey: string;
  date: string;
  createdAt: string;
  amount: number;
}

export interface LoanRepaymentInput {
  id: string;
  groupKey: string;
  date: string;
  createdAt: string;
  amount: number;
  linkedLoanId?: string;
}

export interface ComputedLoanItem<TOrigin, TRepayment> {
  origin: TOrigin;
  given: number;
  returned: number;
  remaining: number;
  status: 'unpaid' | 'partial' | 'paid' | 'overpaid';
  repayments: Array<{
    item: TRepayment;
    appliedAmount: number;
    isLinked: boolean;
  }>;
}

const EPS = 0.0005;

function compareAsc(
  a: { date: string; createdAt: string; id: string },
  b: { date: string; createdAt: string; id: string }
): number {
  const dateCmp = (a.date || '').localeCompare(b.date || '');
  if (dateCmp !== 0) return dateCmp;
  const createdCmp = (a.createdAt || '').localeCompare(b.createdAt || '');
  if (createdCmp !== 0) return createdCmp;
  return a.id.localeCompare(b.id);
}

/**
 * Matches repayments against individual loan origin transactions.
 * 1) Explicitly linked repayments (linkedLoanId === origin.id) apply directly to that loan.
 * 2) Legacy unlinked repayments apply FIFO (oldest unpaid loan first) within the same groupKey
 *    so balances recorded before per-loan tracking stay 100% accurate.
 */
export function computeIndividualLoans<
  TOrigin extends LoanOriginInput,
  TRepayment extends LoanRepaymentInput
>(
  origins: TOrigin[],
  repayments: TRepayment[]
): {
  loans: ComputedLoanItem<TOrigin, TRepayment>[];
  unmatchedRepayments: TRepayment[];
} {
  const sortedOrigins = [...origins].sort(compareAsc);
  const sortedRepayments = [...repayments].sort(compareAsc);

  const byId = new Map<string, ComputedLoanItem<TOrigin, TRepayment>>();
  const byGroup = new Map<string, ComputedLoanItem<TOrigin, TRepayment>[]>();

  for (const origin of sortedOrigins) {
    const given = Number(origin.amount || 0);
    const entry: ComputedLoanItem<TOrigin, TRepayment> = {
      origin,
      given,
      returned: 0,
      remaining: given,
      status: given > EPS ? 'unpaid' : 'paid',
      repayments: [],
    };
    byId.set(origin.id, entry);
    const list = byGroup.get(origin.groupKey) || [];
    list.push(entry);
    byGroup.set(origin.groupKey, list);
  }

  const legacyRepayments: TRepayment[] = [];

  // Pass 1: Explicitly linked repayments
  for (const rep of sortedRepayments) {
    if (rep.linkedLoanId && byId.has(rep.linkedLoanId)) {
      const target = byId.get(rep.linkedLoanId)!;
      const amt = Number(rep.amount || 0);
      target.returned += amt;
      target.remaining = target.given - target.returned;
      target.repayments.push({ item: rep, appliedAmount: amt, isLinked: true });
    } else {
      legacyRepayments.push(rep);
    }
  }

  const unmatchedRepayments: TRepayment[] = [];

  // Pass 2: Legacy unlinked repayments (FIFO within same groupKey)
  for (const rep of legacyRepayments) {
    const groupLoans = byGroup.get(rep.groupKey);
    if (!groupLoans || groupLoans.length === 0) {
      unmatchedRepayments.push(rep);
      continue;
    }

    let left = Number(rep.amount || 0);
    for (const loan of groupLoans) {
      if (left <= EPS) break;
      const due = loan.given - loan.returned;
      if (due <= EPS) continue;
      const applyAmt = Math.min(due, left);
      loan.returned += applyAmt;
      loan.remaining = loan.given - loan.returned;
      loan.repayments.push({ item: rep, appliedAmount: applyAmt, isLinked: false });
      left -= applyAmt;
    }

    // Any remaining over-repayment attaches to the latest loan in the group
    if (left > EPS) {
      const lastLoan = groupLoans[groupLoans.length - 1];
      lastLoan.returned += left;
      lastLoan.remaining = lastLoan.given - lastLoan.returned;
      lastLoan.repayments.push({ item: rep, appliedAmount: left, isLinked: false });
    }
  }

  const loans = Array.from(byId.values()).map((entry) => {
    const rem = Math.abs(entry.remaining) < EPS ? 0 : entry.remaining;
    let status: ComputedLoanItem<TOrigin, TRepayment>['status'];
    if (rem < -EPS) {
      status = 'overpaid';
    } else if (rem <= EPS) {
      status = 'paid';
    } else if (entry.returned > EPS) {
      status = 'partial';
    } else {
      status = 'unpaid';
    }
    return {
      ...entry,
      remaining: rem,
      status,
    };
  });

  // Sort: unpaid/partial first, then newest date first
  loans.sort((a, b) => {
    const aDue = a.remaining > EPS ? 1 : 0;
    const bDue = b.remaining > EPS ? 1 : 0;
    if (aDue !== bDue) return bDue - aDue;
    return -compareAsc(a.origin, b.origin);
  });

  return { loans, unmatchedRepayments };
}

export function shortLoanLabel(
  name: string,
  note?: string,
  fallbackBn = 'সাধারণ লোন',
  fallbackEn = 'General Loan',
  lang: 'bn' | 'en' = 'bn'
): string {
  const cleanNote = (note || '').trim();
  const reason = cleanNote || (lang === 'bn' ? fallbackBn : fallbackEn);
  return `${name} — ${reason}`;
}
