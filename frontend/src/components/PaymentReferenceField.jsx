import { needsPaymentReference, paymentReferenceError, paymentReferenceLabel, paymentReferencePlaceholder } from '../utils/paymentReference'

// The mandatory reference of a UPI / Bank Transfer / Cheque payment: shown only
// for those modes, with its error directly under the box once `showError` is
// on (after the first try to save or after leaving the box).
export default function PaymentReferenceField({
  mode,
  value,
  onChange,
  showError = false,
  onBlur,
  className = '',
  labelClassName = 'block text-xs font-semibold text-slate-700 mb-1',
  inputClassName = 'w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none',
}) {
  if (!needsPaymentReference(mode)) return null
  const problem = showError ? paymentReferenceError(mode, value) : ''
  return (
    <div className={className}>
      <label className={labelClassName}>
        {paymentReferenceLabel(mode)} <span className="text-rose-500">*</span>
      </label>
      <input
        type="text"
        value={value}
        maxLength={120}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={paymentReferencePlaceholder(mode)}
        aria-invalid={problem ? 'true' : undefined}
        className={`${inputClassName} ${problem ? '!border-red-500' : ''}`}
      />
      {problem && <p className="mt-1 text-[11px] font-semibold text-red-600">{problem}</p>}
    </div>
  )
}
