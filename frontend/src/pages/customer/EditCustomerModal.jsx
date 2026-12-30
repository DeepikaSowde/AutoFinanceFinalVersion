import React, { useState } from 'react';
import { X } from 'lucide-react';
import { apiPut } from '../../services/api';
import {
  ADDRESS_MAX,
  LOCALITY_MAX,
  NAME_MAX,
  cleanName,
  cleanText,
  isInvalidReferrerName,
  validateAddress,
  validateCustomerName,
  validateLocality,
  validatePincode,
} from '../../utils/customerDetails';
import { validateMobile } from '../../utils/mobile';

// The only customer details that can be edited after onboarding.
const FIELDS = [
  { key: 'name', api: 'name', label: 'Customer Name', max: NAME_MAX, check: validateCustomerName },
  { key: 'mobile', api: 'mobileNumber', label: 'Mobile Number', max: 10, check: validateMobile, digits: true },
  { key: 'pincode', api: 'pincode', label: 'PIN Code', max: 6, check: validatePincode, digits: true },
  { key: 'area', api: 'area', label: 'Area', max: LOCALITY_MAX, check: (v) => validateLocality(v, 'Area / Locality') },
  { key: 'landmark', api: 'landmark', label: 'Landmark', max: LOCALITY_MAX, check: (v) => validateLocality(v, 'Landmark') },
  { key: 'referredBy', api: 'referredBy', label: 'Referred By', max: NAME_MAX, check: (v) => (cleanText(v) && isInvalidReferrerName(v) ? "Referred By can only have letters, spaces, and . ' -" : '') },
  { key: 'address', api: 'address', label: 'Full Address', max: ADDRESS_MAX, check: validateAddress, multiline: true },
];

const clean = (key, value) => (key === 'name' || key === 'referredBy' ? cleanName(value) : cleanText(value));

export default function EditCustomerModal({ customerId, initial, onClose }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map(({ key }) => [key, String(initial[key] ?? '')]))
  );
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const change = (field, value) => {
    const next = field.digits ? value.replace(/\D/g, '') : value;
    setValues((current) => ({ ...current, [field.key]: next }));
    setErrors((current) => ({ ...current, [field.key]: '' }));
  };

  const save = async (event) => {
    event.preventDefault();
    // Only what was changed is checked and sent, so a customer saved before
    // today's rules can still have another field corrected.
    const changed = FIELDS.filter(({ key }) => clean(key, values[key]) !== clean(key, initial[key]));
    const found = Object.fromEntries(changed.map((field) => [field.key, field.check(values[field.key])]));
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    if (!changed.length) return onClose();

    setSaving(true);
    setSaveError('');
    try {
      const personal = Object.fromEntries(changed.map(({ key, api }) => [api, clean(key, values[key])]));
      await apiPut(`/customers/${encodeURIComponent(customerId)}`, { customer: { personal } });
      onClose();
    } catch (error) {
      setSaveError(error.message);
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <form
        onSubmit={save}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-label="Edit Customer Details"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">Edit Customer Details</h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
          {FIELDS.map((field) => {
            const Control = field.multiline ? 'textarea' : 'input';
            return (
              <label key={field.key} className={`block ${field.multiline ? 'sm:col-span-2' : ''}`}>
                <span className="mb-1 block text-xs font-semibold text-slate-600">{field.label}</span>
                <Control
                  name={field.key}
                  value={values[field.key]}
                  maxLength={field.max}
                  inputMode={field.digits ? 'numeric' : undefined}
                  rows={field.multiline ? 3 : undefined}
                  onChange={(event) => change(field, event.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600 ${errors[field.key] ? 'border-red-400' : 'border-slate-200'}`}
                />
                {errors[field.key] && <span className="mt-1 block text-xs text-red-600">{errors[field.key]}</span>}
              </label>
            );
          })}
        </div>

        {saveError && (
          <div role="alert" className="mx-5 mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {saveError}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-[#006052] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
