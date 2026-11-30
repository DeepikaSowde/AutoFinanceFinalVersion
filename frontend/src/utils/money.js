// Adding rupee amounts in the browser can leave stray decimals
// (3946.399999999999). Amounts are kept to whole paise.

export const roundMoney = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.round((n + Number.EPSILON) * 100) / 100 : 0
}

// The text for an amount box: "3946.40", or "3946" when there are no paise.
export const amountText = (value) => {
  const n = roundMoney(value)
  return Number.isInteger(n) ? String(n) : n.toFixed(2)
}
