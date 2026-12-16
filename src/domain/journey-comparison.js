// Income is a proxy for expenses, never a forecast of continuing income.
export function journeyComparison({income, savings, protection, months}) {
  for (const value of [income,savings,protection]) if (!Number.isSafeInteger(value) || value < 0 || value > 1000000000000) throw new RangeError('Invalid amount');
  if (!Number.isInteger(months) || months < 1 || months > 1200) throw new RangeError('Invalid months');
  const required = income * months, conditionalTotal = savings + protection;
  return {required, conditionalTotal, gap:Math.max(0,required-conditionalTotal), savingsMonths:income ? savings/income : null, conditionalMonths:income ? conditionalTotal/income : null};
}
