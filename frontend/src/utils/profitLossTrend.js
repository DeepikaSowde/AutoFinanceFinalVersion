// The months of the Foreclosure Analytics "Profit vs Loss Trend" chart: one
// entry for every calendar month of the period, oldest first, with zero where
// nothing was sold.
//
//   Last 3 / 6 Months  the current month (India date) and the months before it
//   All Time           every month from the first sale to the last
import { getLocalDateString } from './dateUtils.js';

const PERIOD_MONTHS = { 'Last 3 Months': 3, 'Last 6 Months': 6 };

// "2026-10-14" -> a running month number, so months can be counted through
const monthNumber = (date) => {
  const [year, month] = date.split('-').map(Number);
  return year * 12 + (month - 1);
};

// the year is shown too, as a period can run into another year
const monthLabel = (number) =>
  new Date(Date.UTC(Math.floor(number / 12), number % 12, 15)).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

// records: [{ isSold, saleDate, realizedProfit, realizedLoss }]
// Returns [] when the period has no sale.
export const profitLossTrend = (records, timeframe, today = getLocalDateString()) => {
  const sales = records
    .filter((record) => record.isSold && record.saleDate)
    .map((record) => ({ record, date: getLocalDateString(record.saleDate) }))
    .filter(({ date }) => /^\d{4}-\d{2}-\d{2}/.test(date))
    .map(({ record, date }) => ({ record, number: monthNumber(date) }));
  if (!sales.length) return [];

  const length = PERIOD_MONTHS[timeframe];
  const last = length ? monthNumber(today) : Math.max(...sales.map((sale) => sale.number));
  const first = length ? last - length + 1 : Math.min(...sales.map((sale) => sale.number));
  if (!sales.some((sale) => sale.number >= first && sale.number <= last)) return [];

  const months = Array.from({ length: last - first + 1 }, (_, index) => {
    const number = first + index;
    return {
      key: `${Math.floor(number / 12)}-${String((number % 12) + 1).padStart(2, '0')}`,
      month: monthLabel(number),
      profit: 0,
      loss: 0,
      count: 0,
    };
  });

  sales.forEach(({ record, number }) => {
    const month = months[number - first];
    if (!month) return;
    month.profit += record.realizedProfit;
    month.loss += record.realizedLoss;
    month.count += 1;
  });

  return months;
};
