// A planning illustration, separate from the existing product and claim engines.
// A policy benefit is conditional on a successful claim and is never cash on hand.
function amount(value, name) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(number) || number < 0) {
    throw new RangeError(`${name} must be a non-negative finite amount`);
  }
  return number;
}

export function calculateRecoverySupport({ monthlyExpenses, monthlyIncome, availableSavings, existingProtection, recoveryYears }) {
  const expenses = amount(monthlyExpenses, 'monthlyExpenses');
  const income = amount(monthlyIncome, 'monthlyIncome');
  const savings = amount(availableSavings, 'availableSavings');
  const protection = amount(existingProtection, 'existingProtection');
  const years = Number(recoveryYears);
  if (![1, 2, 3, 5].includes(years)) throw new RangeError('recoveryYears must be 1, 2, 3 or 5');
  const monthlyShortfall = Math.max(0, expenses - income);
  const targetMonths = years * 12;
  const targetShortfall = monthlyShortfall * targetMonths;
  // null means no monthly shortfall, rather than a prediction of unlimited recovery.
  const duration = funds => monthlyShortfall === 0 ? null : funds / monthlyShortfall;
  return {
    monthlyExpenses: expenses, monthlyIncome: income, availableSavings: savings,
    existingProtection: protection, targetMonths, monthlyShortfall, targetShortfall,
    savingsMonths: duration(savings),
    conditionalExistingMonths: duration(savings + protection),
    additionalProtection: Math.max(0, targetShortfall - savings - protection)
  };
}

export function conditionalDurationAfterProtection(result, additionalPayout) {
  const additional = amount(additionalPayout, 'additionalPayout');
  return result.monthlyShortfall === 0 ? null
    : (result.availableSavings + result.existingProtection + additional) / result.monthlyShortfall;
}
