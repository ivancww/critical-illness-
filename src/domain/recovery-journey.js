export const concerns = ['每月收入中斷', '影響家人的生活質素', '多年累積的儲蓄被消耗', '未完全康復便需要復工'];
export const expectations = ['安心休養，不急於復工', '維持家人原有生活質素', '保留原有儲蓄及人生計劃', '自主安排康復及休養時間'];
export const outcomes = ['有足夠時間康復', '減輕家人的經濟負擔', '維持原有生活質素', '保留未來的人生計劃'];

export function toggleChoice(items, value) {
  return items.includes(value) ? items.filter(item => item !== value) : [...items, value];
}

// Keep all four outcomes visible and stable while bringing related choices forward.
export function prioritizedOutcomes(selectedConcerns = [], selectedExpectations = [], order = [0,1,2,3]) {
  const scores = [0, 0, 0, 0];
  for (const [index, weights] of [[0, [0, 1, 2]], [1, [1, 2]], [2, [3]], [3, [0]]]) {
    if (selectedConcerns.includes(concerns[index])) weights.forEach(i => scores[i]++);
  }
  for (const [index, weights] of [[0, [0]], [1, [1, 2]], [2, [3]], [3, [0]]]) {
    if (selectedExpectations.includes(expectations[index])) weights.forEach(i => scores[i]++);
  }
  return outcomes.map((label, index) => ({ label, index, score: scores[index] }))
    .sort((a, b) => b.score - a.score || order.indexOf(a.index) - order.indexOf(b.index)).map(item => item.label);
}

export function recoveryInputsComplete(confirmed = {}) {
  return ['income', 'expense', 'savings', 'protection'].every(key => confirmed[key] === true);
}

// Official page titles use existing Product_Content records; missing or disabled
// records fall back independently so legacy/offline caches remain usable.
export const recoveryPageTitles = [
  '假如需要停低工作休養，你最擔心甚麼？',
  '如果需要休養，你希望自己可以怎樣生活？',
  '現有安排，能否支持你安心休養？',
  '現有安排，可以支持你幾耐？',
  '如果可以建立一份保障，對你的生活有甚麼幫助？'
];
export function resolveRecoveryPageTitles(records = []) {
  return recoveryPageTitles.map((fallback, index) => {
    const id = `CI_JOURNEY_P0${index + 1}_TITLE`;
    const row = records.find(item => item && item.content_id === id);
    const disabled = row && (row.enabled === false || String(row.enabled).toLowerCase() === 'false' || String(row.enabled) === '0');
    return !disabled && typeof row?.title === 'string' && row.title.trim() ? row.title.trim() : fallback;
  });
}

export function recoveryConfiguredText(records, id, fallback) {
  const row = Array.isArray(records) ? records.find(item => item?.content_id === id) : null;
  const disabled = row && (row.enabled === false || String(row.enabled).toLowerCase() === 'false' || String(row.enabled) === '0');
  return !disabled && typeof row?.title === 'string' && row.title.trim() ? row.title.trim() : fallback;
}

function configuredRow(records, id) {
  const row = Array.isArray(records) ? records.find(item => item?.content_id === id) : null;
  return row && row.enabled !== false && String(row.enabled).toLowerCase() !== 'false' && String(row.enabled) !== '0' ? row : null;
}
export function recoveryCardOrder(records, page) {
  return [0,1,2,3].map(index => {
    const row = configuredRow(records, `CI_JOURNEY_${page}_CARD${index + 1}`);
    const value = Number(row?.sort_order);
    return { index, order: row && Number.isFinite(value) && value > 0 ? value : index + 1 };
  }).sort((a,b) => a.order - b.order || a.index - b.index).map(x => x.index);
}
export function recoverySpriteIndex(records, page, index) {
  const row = configuredRow(records, `CI_JOURNEY_${page}_CARD${index + 1}`);
  const match = /^sprite:(\d{1,2})$/.exec(String(row?.resource_ref || ''));
  const fallback = ({P01:0,P02:4,P05:8}[page] || 0) + index;
  const sprite = match && Number(match[1]) <= 11 ? Number(match[1]) : fallback;
  // Preserve existing Sheet IDs while matching the new photographs to their titles.
  return page === 'P02' ? (({4:4, 5:6, 6:7, 7:5})[sprite] ?? sprite) : sprite;
}
export function recoveryPageOrder(records) {
  const defaultOrder = [0,1,2,3,4];
  const values = defaultOrder.map(i => {
    const row = configuredRow(records, `CI_JOURNEY_P0${i+1}_TITLE`);
    const order = Number(row?.sort_order);
    return { index:i, order:row && Number.isFinite(order) && order > 0 ? order : i+1 };
  }).sort((a,b) => a.order-b.order || a.index-b.index).map(x => x.index);
  // Financial questions precede their calculations, and outcomes follow them.
  return values.indexOf(0) < values.indexOf(2) && values.indexOf(1) < values.indexOf(2) && values.indexOf(2) < values.indexOf(3) && values.indexOf(3) < values.indexOf(4) ? values : defaultOrder;
}
export function recoveryExitRoute(records) {
  const row = configuredRow(records, 'CI_JOURNEY_P05_TITLE');
  const allowed = new Set(['#/flow', '#/plans', '#/comparison', '#/claims', '#/premiums', '#/presentation', '#/poster']);
  const route = typeof row?.short_text === 'string' ? row.short_text.trim() : '';
  return allowed.has(route) ? route : '#/flow';
}

// Current journey uses fixed bundled photographs, never a Sheet resource link.
export function journeyCardId(page, index) { return `CI_JOURNEY_V2_${page}_CARD${index+1}`; }
export function journeyCardText(records, page, index, fallback) {
  const oldPage = page === 'P06' ? 'P05' : page;
  return recoveryConfiguredText(records, journeyCardId(page,index), recoveryConfiguredText(records, `CI_JOURNEY_${oldPage}_CARD${index+1}`, fallback));
}
export function journeyCardOrder(records, page) {
  const oldPage = page === 'P06' ? 'P05' : page;
  return [0,1,2,3].map(index => {
    const row = configuredRow(records, journeyCardId(page,index)) || configuredRow(records, `CI_JOURNEY_${oldPage}_CARD${index+1}`);
    const order = Number(row?.sort_order);
    return {index, order: Number.isFinite(order) && order > 0 ? order : index+1};
  }).sort((a,b)=>a.order-b.order || a.index-b.index).map(item=>item.index);
}
export function journeyPhotoIndex(page,index) {
  return ({P01:[0,1,2,3],P02:[4,6,7,5],P06:[8,9,10,11]}[page] || [0,1,2,3])[index];
}
