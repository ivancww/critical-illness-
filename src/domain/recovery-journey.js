export const concerns = ['每月收入中斷', '影響家人的生活質素', '多年累積的儲蓄被消耗', '未完全康復便需要復工'];
export const expectations = ['安心休養，不急於復工', '維持家人原有生活質素', '保留原有儲蓄及人生計劃', '自主安排康復及休養時間'];
export const outcomes = ['有足夠時間康復', '減輕家人的經濟負擔', '維持原有生活質素', '保留未來的人生計劃'];

export function toggleChoice(items, value) {
  return items.includes(value) ? items.filter(item => item !== value) : [...items, value];
}

// Keep all four outcomes visible and stable while bringing related choices forward.
export function prioritizedOutcomes(selectedConcerns = [], selectedExpectations = []) {
  const scores = [0, 0, 0, 0];
  for (const [index, weights] of [[0, [0, 1, 2]], [1, [1, 2]], [2, [3]], [3, [0]]]) {
    if (selectedConcerns.includes(concerns[index])) weights.forEach(i => scores[i]++);
  }
  for (const [index, weights] of [[0, [0]], [1, [1, 2]], [2, [3]], [3, [0]]]) {
    if (selectedExpectations.includes(expectations[index])) weights.forEach(i => scores[i]++);
  }
  return outcomes.map((label, index) => ({ label, index, score: scores[index] }))
    .sort((a, b) => b.score - a.score || a.index - b.index).map(item => item.label);
}

export function recoveryInputsComplete(confirmed = {}) {
  return ['income', 'expense', 'savings', 'protection'].every(key => confirmed[key] === true);
}
