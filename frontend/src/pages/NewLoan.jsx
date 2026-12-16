import React, { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'

import CustomerTab from '../components/CustomerTab'
import VehicleTab from '../components/Vehicletab'
import LoanTab from '../components/Loantab'
import ReviewTab from '../components/Reviewtab'
import RepaymentScheduleModal from '../components/RepaymentScheduleModal'

import { ArrowLeft, ArrowRight } from '../components/Formcontrols'

import { useTranslation } from 'react-i18next'

import {
  saveCustomerOnboarding,
  getCustomerOnboarding,
  clearCustomerOnboarding,
  getOnboardingDraftId,
  setOnboardingDraftId
} from '../utils/customerOnboardingStorage'
import { deleteDraft, getDraft, listDrafts, saveDraft } from '../services/draftApi'

import { getFundingSummary, hasGuarantorIn, hasReferralIn, principalOf, submitLoanApplication } from '../services/customerApi'
import { CheckCircle2, FileText, Trash2, X, RefreshCw } from 'lucide-react'
import { recordPersonRelationship } from '../utils/guarantorReferralStorage'
import { paymentReferenceValue } from '../utils/paymentReference'
import { uploadFormDocuments } from '../services/documentApi'
import { formatDate } from '../utils/dateUtils'
import { validateChassis } from '../utils/chassis'
import { localToday } from '../utils/applicationDate'
import { INVALID_FIRST_DUE_DATE, validateFirstDueDate } from '../utils/firstDueDate'
import { expiredDates, validateInsurance, validateRegistration } from '../utils/registrationInfo'
import { hasErrors, validateCustomerDetails, validateCustomerField } from '../utils/customerDetails'
import { kycHasErrors, validateAadhaar, validateDrivingLicence, validateKyc } from '../utils/kyc'
import { validateVehicleInfo, vehicleInfoHasErrors } from '../utils/vehicleInfo'
import { useVehicleCatalog } from '../services/vehicleCatalogApi'
import { commissionAmountFor, formsFor, personHasErrors, shownPersonErrors, validatePerson } from '../utils/personDetails'
import { apiGet } from '../services/api'
import useRestorableState from '../hooks/useRestorableState';

const STEPS = [
  { key: 'customer', labelKey: 'app.steps.customer', titleKey: 'app.titles.customer', subtitleKey: 'app.subtitles.customer' },
  { key: 'vehicle', labelKey: 'app.steps.vehicle', titleKey: 'app.titles.vehicle', subtitleKey: 'app.subtitles.vehicle' },
  { key: 'loan', labelKey: 'app.steps.loan', titleKey: 'app.titles.loan', subtitleKey: 'app.subtitles.loan' },
  { key: 'review', labelKey: 'app.steps.review', titleKey: 'app.titles.review', subtitleKey: 'app.subtitles.review' },
]

const initialForm = () => ({
  customer: {
    applicationDate: localToday(),
    name: '', countryCode: '+91', mobile: '', profession: '', residenceType: 'Own House', referredBy: '', referredByPercentage: '',
    address: '', area: '', landmark: '', pincode: '',
    aadhaarNo: '', aadhaarFile: null, panNo: '', panFile: null,
    dlNo: '', dlFile: null, voterNo: '', voterFile: null,
  },
  vehicle: {
    type: '', subcategory: '', brand: '', model: '', variant: '', colour: '', year: '', fuelType: '', amount: '', ownershipType: '', photo: null,
    regNo: '', rto: '', regDate: '', chassisNo: '', engineNo: '',
    hypothecation: 'No', financier: '', nocStatus: '', nocFile: null,
    taxExpiry: '', insuranceCompany: '', policyNo: '', insuranceExpiry: '',
    financierEndorsement: 'No', insuranceFile: null, remarks: '',
  },
  guarantor: {
    name: '', fullName: '', countryCode: '+91', mobile: '', phone: '',
    address: '', area: '', landmark: '', pincode: '',
    aadhaarNo: '', aadhaarNumber: '', aadhaarFile: null, additionalDocs: [],
    guarantorId: '', id: '',
  },
  referral: {
    name: '', fullName: '', countryCode: '+91', mobile: '', phone: '',
    address: '', area: '', landmark: '', pincode: '',
    aadhaarNo: '', aadhaarNumber: '', aadhaarFile: null, additionalDocs: [],
    referralId: '', id: '',
    commissionPercentage: '',
    commissionAmount: '',
    payCommission: false,
    paymentMode: 'Cash',
  },
  loan: {
    vehicleAmount: null,
    loanAmount: '',
    relationshipOption: 'none',
    downPayment: '', interestType: 'Flat', interestRate: '', paymentFrequency: '',
    tenure: '', tenureUnit: 'Months', firstDueDate: '', documentCharge: '',
    customizeRules: false, gracePeriod: '', latePenalty: '', penaltyType: 'Per Day',
  },
})

/* ---------- stepper ---------- */
const Stepper = ({ current, onStepClick, t }) => (
  <nav aria-label="Application Progress" className="overflow-x-auto py-0.5">
    <ol className="flex items-center min-w-[360px] sm:min-w-0">
      {STEPS.map((s, i) => {
        const done = i < current
        const active = i === current
        const isLast = i === STEPS.length - 1

        return (
          <li key={s.key} className="flex items-center last:flex-none">
            <button
              type="button"
              onClick={() => onStepClick(i)}
              className="group flex items-center gap-1.5 focus:outline-none cursor-pointer"
              aria-current={active ? 'step' : undefined}
            >
              <span
                className={`flex h-5 w-5 sm:h-5.5 sm:w-5.5 items-center justify-center rounded-full text-[10px] sm:text-[11px] font-bold transition-all shrink-0 ${
                  active
                    ? 'bg-[#006052] text-white ring-2 ring-emerald-200/90 shadow-2xs'
                    : done
                    ? 'bg-[#006052] text-white shadow-2xs'
                    : 'border border-slate-300 bg-white text-slate-400 group-hover:border-slate-400 group-hover:text-slate-600'
                }`}
              >
                {done ? '✓' : i + 1}
              </span>
              <span
                className={`text-[11px] sm:text-xs whitespace-nowrap transition-colors ${
                  active
                    ? 'font-bold text-[#0F1E36]'
                    : done
                    ? 'font-semibold text-slate-700 group-hover:text-slate-900'
                    : 'text-slate-400 group-hover:text-slate-600'
                }`}
              >
                {t(s.labelKey)}
              </span>
            </button>

            {!isLast && (
              <div
                className={`mx-2 sm:mx-3 h-[1.5px] w-4 sm:w-7 transition-colors shrink-0 ${
                  done ? 'bg-[#006052]' : 'bg-slate-200'
                }`}
              />
            )}
          </li>
        )
      })}
    </ol>
  </nav>
)

/* ---------- page ---------- */
const NewLoan = () => {
  const { t } = useTranslation()

  const [step, setStep] = useRestorableState('NewLoan.step', 0)
  const [loanSubTab, setLoanSubTab] = useRestorableState('NewLoan.loanSubTab', 'loan')

  // The unfinished form kept in this browser. A Re-Loan's form (with the
  // existing customer's id) is only reused when this page was opened for that
  // same Re-Loan; opened any other way it is dropped, so a new application can
  // never be filed under the old customer. A plain unfinished application is
  // restored, with a note and a way to start fresh.
  const [boot] = useState(() => {
    const saved = getCustomerOnboarding()
    const route = window.history.state?.usr || {}
    const savedIsReLoan = Boolean(saved?.customer?.isReLoanCustomer || saved?.loan?.isReLoan)
    const sameReLoan = Boolean(route.isReLoan && route.customerId && saved?.customer?.customerId === route.customerId)
    if (saved && savedIsReLoan && !sameReLoan) {
      clearCustomerOnboarding()
      setOnboardingDraftId(null)
      return { saved: null, restoredName: '' }
    }
    if (saved && route.isReLoan && !sameReLoan) {
      // opened for a Re-Loan, but the kept form is something else
      clearCustomerOnboarding()
      setOnboardingDraftId(null)
      return { saved: null, restoredName: '' }
    }
    const hasWork = saved && !savedIsReLoan && Boolean(saved.customer?.name || saved.customer?.mobile || saved.vehicle?.regNo)
    return { saved, restoredName: hasWork ? saved.customer?.name || saved.customer?.mobile || saved.vehicle?.regNo : '' }
  })
  const [restoredName, setRestoredName] = useState(boot.restoredName)

  // A remembered step only makes sense with the form that was being filled in.
  useEffect(() => {
    if (!boot.saved) setStep(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [form, setForm] = useState(() => {
    const saved = boot.saved
    const init = initialForm()
    if (!saved) return init
    return {
      ...init,
      ...saved,
      guarantor: { ...init.guarantor, ...(saved.guarantor || {}) },
      referral: { ...init.referral, ...(saved.referral || {}) },
      loan: {
        ...init.loan,
        ...(saved.loan || {}),
        relationshipOption:
          saved.loan?.relationshipOption ||
          (saved.guarantor?.name && saved.referral?.name
            ? 'both'
            : saved.guarantor?.name
            ? 'guarantor'
            : saved.referral?.name
            ? 'referral'
            : 'none'),
      },
    }
  })

  const [verified, setVerified] = useState(false)
  const [draftId, setDraftIdState] = useState(() => getOnboardingDraftId())
  const setDraftId = (id) => {
    setDraftIdState(id)
    setOnboardingDraftId(id)
  }
  const [savingDraft, setSavingDraft] = useState(false)
  const [notice, setNotice] = useState('')
  const [draftsOpen, setDraftsOpen] = useState(false)
  const [drafts, setDrafts] = useState({ list: [], loading: false, error: '' })
  const [showScheduleModal, setShowScheduleModal] = useState(false)

  useEffect(() => {
    saveCustomerOnboarding(form)
  }, [form])

  const update = (section) => (fieldOrObj, value) =>
    setForm((f) => {
      if (typeof fieldOrObj === 'object' && fieldOrObj !== null) {
        return {
          ...f,
          [section]: {
            ...f[section],
            ...fieldOrObj,
          },
        }
      }
      return {
        ...f,
        [section]: {
          ...f[section],
          [fieldOrObj]: value,
        },
      }
    })

  const clearGuarantor = () => {
    setForm((f) => ({
      ...f,
      guarantor: {
        name: '', fullName: '', countryCode: '+91', mobile: '', phone: '',
        address: '', area: '', landmark: '', pincode: '',
        aadhaarNo: '', aadhaarNumber: '', aadhaarFile: null, additionalDocs: [],
        guarantorId: '', id: '',
      },
    }))
  }

  const clearReferral = () => {
    setForm((f) => ({
      ...f,
      referral: {
        name: '', fullName: '', countryCode: '+91', mobile: '', phone: '',
        address: '', area: '', landmark: '', pincode: '',
        aadhaarNo: '', aadhaarNumber: '', aadhaarFile: null, additionalDocs: [],
        referralId: '', id: '',
        commissionPercentage: '',
        commissionAmount: '',
        payCommission: false,
        paymentMode: 'Cash',
      },
    }))
  }

  // Customer Details (utils/customerDetails.js): Customer Name, Mobile Number
  // and Address are required, Application Date is today or earlier, Pincode /
  // Area / Landmark are checked when filled in. Checked on leaving a field,
  // before leaving the Customer step and again on submit; the server checks
  // too. A re-loan keeps the existing customer's name, mobile and address.
  // Save Draft never checks: a draft may be incomplete.
  const [customerErrors, setCustomerErrors] = useState({})

  // KYC & Identity Documents (utils/kyc.js): Aadhaar / Driving Licence are
  // optional but must be valid when filled in; an additional document needs
  // both a type and a file. A re-loan keeps the existing customer's KYC.
  const [kycErrors, setKycErrors] = useState({})
  const kycFor = (customer) => (isReLoan ? {} : validateKyc(customer))

  const customerStepAcceptable = () => {
    const errors = validateCustomerDetails(form.customer, { isReLoan })
    const kyc = kycFor(form.customer)
    setCustomerErrors(errors)
    setKycErrors(kyc)
    if (hasErrors(errors) || kycHasErrors(kyc)) {
      setStep(0)
      return false
    }
    return true
  }

  // Existing customer: a customer with the same mobile or Aadhaar number is
  // looked up (new applications only). A registered mobile number allows only
  // a Re-Loan for its customer (or another number). For an Aadhaar match staff
  // choose: Re-Loan, or continue as a different, new customer. Next waits; the
  // server refuses these duplicates too.
  const [existingCustomer, setExistingCustomer] = useState(null)
  const [existingCustomerAlert, setExistingCustomerAlert] = useState(false)
  const lookupExistingCustomer = async (customer = form.customer) => {
    if (isReLoan) return null
    const mobile = String(customer.mobile || '').replace(/\D/g, '')
    const aadhaar = String(customer.aadhaarNo || '').replace(/\D/g, '')
    if (mobile.length !== 10 && aadhaar.length !== 12) {
      setExistingCustomer(null)
      return null
    }
    try {
      const { matches = [] } = await apiGet(
        `/customers/lookup?mobile=${encodeURIComponent(mobile)}&aadhaar=${encodeURIComponent(aadhaar)}`
      )
      const found = matches[0] || null
      setExistingCustomer(found)
      if (!found) setExistingCustomerAlert(false)
      return found
    } catch {
      return null // the server checks again on submit
    }
  }
  const confirmedNew = (found) =>
    Boolean(found && found.matchedBy !== 'mobile' && form.customer.confirmedNewCustomer === found.customerId)

  const confirmNewCustomer = () => {
    if (!existingCustomer || existingCustomer.matchedBy === 'mobile') return
    update('customer')('confirmedNewCustomer', existingCustomer.customerId)
    setExistingCustomerAlert(false)
  }
  const undoConfirmNewCustomer = () => update('customer')('confirmedNewCustomer', '')
  const startReLoanForExisting = () => {
    if (!existingCustomer) return
    navigate(`/re-loan/${encodeURIComponent(existingCustomer.customerId)}`)
  }

  // Customer step fields valid AND an existing-customer match decided.
  const customerStepReady = async () => {
    if (!customerStepAcceptable()) return false
    const found = await lookupExistingCustomer()
    if (found && !confirmedNew(found)) {
      setExistingCustomerAlert(true)
      setStep(0)
      return false
    }
    return true
  }

  const checkKycField = (field, value) => {
    if (isReLoan) return
    const message = field === 'aadhaarNo' ? validateAadhaar(value) : validateDrivingLicence(value)
    setKycErrors((current) => ({ ...current, [field]: message }))
    if (field === 'aadhaarNo' && !message) lookupExistingCustomer({ ...form.customer, aadhaarNo: value })
  }

  // Leaving a field shows its error; once an error shows, it follows the
  // value as it is fixed.
  const checkCustomerField = (field, value = form.customer[field]) => {
    if (isReLoan && field !== 'applicationDate') return
    const message = validateCustomerField(field, value)
    setCustomerErrors((current) => ({ ...current, [field]: message }))
    if (field === 'mobile' && !message) lookupExistingCustomer({ ...form.customer, mobile: value })
  }

  // Chassis Number (VIN): checked when the user leaves the field and again
  // before leaving the Vehicle step (format here, then the server also looks
  // for a live vehicle that already has it).
  const [chassisError, setChassisError] = useState('')
  // The open part of the Vehicle step: 'vehicle' | 'registration' | 'insurance'.
  const [vehicleSection, setVehicleSection] = useRestorableState('NewLoan.vehicleSection', 'vehicle')
  const openVehicleSection = (section) => {
    setStep(1)
    setVehicleSection(section)
  }

  const checkChassisFormat = () => {
    const { value, error } = validateChassis(form.vehicle.chassisNo, form.vehicle.year)
    // Stored trimmed and upper-case, whatever way it got into the form.
    if (value !== form.vehicle.chassisNo) update('vehicle')('chassisNo', value)
    setChassisError(error)
    return error
  }

  const chassisAcceptable = async () => {
    const formatError = checkChassisFormat()
    let message = formatError
    if (!formatError) {
      try {
        const { value } = validateChassis(form.vehicle.chassisNo, form.vehicle.year)
        // A Re-Loan on the customer's own saved vehicle is not a duplicate.
        const customerId = isReLoan ? form.customer?.customerId || location.state?.customerId || '' : ''
        const own = customerId ? `&customerId=${encodeURIComponent(customerId)}&regNo=${encodeURIComponent(form.vehicle.regNo || '')}` : ''
        const result = await apiGet(
          `/vehicles/chassis-check?chassis=${encodeURIComponent(value)}&year=${encodeURIComponent(form.vehicle.year || '')}${own}`
        )
        message = result?.error || ''
      } catch {
        // Offline or the check is unavailable: the server checks again on submit.
        message = ''
      }
      setChassisError(message)
    }
    if (message) {
      openVehicleSection('registration')
      return false
    }
    return true
  }

  // Vehicle Information (utils/vehicleInfo.js): every required field, and the
  // vehicle number not already on another customer's live vehicle (asked of
  // the server). Checked on Next: Registration, Next: Loan, a stepper jump and
  // submit; the server checks again when the loan is saved.
  const [vehicleErrors, setVehicleErrors] = useState({})
  const vehicleCatalog = useVehicleCatalog()
  const vehicleTypes = vehicleCatalog && !vehicleCatalog.isFallback ? vehicleCatalog.categories.map((c) => c.name) : null

  // Asks the server about the vehicle number: an error when another
  // customer's live vehicle has it; otherwise a note when the vehicle is
  // already known. The Re-Loan customer's own saved vehicle fills only the
  // empty fields (never overwrites what was typed, and the server keeps the
  // saved vehicle as it is).
  const [regNoNotice, setRegNoNotice] = useState('')
  const regNoDuplicateError = async (regNo) => {
    try {
      const customerId = isReLoan ? form.customer?.customerId || location.state?.customerId || '' : ''
      const result = await apiGet(
        `/vehicles/registration-check?regNo=${encodeURIComponent(regNo)}${customerId ? `&customerId=${encodeURIComponent(customerId)}` : ''}`
      )
      const existing = result?.existing
      if (result?.error || !existing) {
        setRegNoNotice('')
      } else if (existing.kind === 'own') {
        const empty = Object.fromEntries(
          Object.entries(existing.details || {}).filter(([key, value]) => value && !String(form.vehicle[key] ?? '').trim())
        )
        if (Object.keys(empty).length) update('vehicle')(empty)
        setRegNoNotice(
          `This is the customer's saved vehicle${existing.vehicleId ? ` (${existing.vehicleId})` : ''}. The new loan is added to it and its saved details are kept${Object.keys(empty).length ? '; empty fields were filled from it' : ''}.`
        )
      } else {
        setRegNoNotice(
          `Known vehicle: financed before for ${existing.customerName || 'another customer'} (${existing.customerId}), ${existing.status === 'SOLD' ? 'since sold' : 'loan closed'}. It will be added as this customer's vehicle.`
        )
      }
      return result?.error || ''
    } catch {
      return '' // offline / unavailable: the server checks again on submit
    }
  }

  const vehicleInfoAcceptable = async () => {
    const errors = validateVehicleInfo(form.vehicle, { vehicleTypes })
    if (!errors.regNo) errors.regNo = await regNoDuplicateError(form.vehicle.regNo)
    setVehicleErrors(errors)
    if (vehicleInfoHasErrors(errors)) {
      openVehicleSection('vehicle')
      return false
    }
    return true
  }

  // One field, when the user leaves it (the vehicle number also for duplicates).
  const checkVehicleField = async (field, value) => {
    const vehicle = { ...form.vehicle, [field]: value }
    let message = validateVehicleInfo(vehicle, { vehicleTypes })[field] || ''
    if (field === 'regNo' && !message) message = await regNoDuplicateError(value)
    setVehicleErrors((current) => ({ ...current, [field]: message }))
  }

  // Registration and Insurance Details (utils/registrationInfo.js): both are
  // required before the Loan step. A field's message shows once the user
  // leaves it; all of a section's messages show when it is skipped past (Next,
  // a section tab, the stepper, Submit), and follow the values as they are
  // fixed. Save Draft never checks.
  const [rcShown, setRcShown] = useState({})
  const registrationProblems = validateRegistration(form.vehicle, { today: localToday() })
  const insuranceProblems = validateInsurance(form.vehicle, { today: localToday() })
  // An expired tax or insurance date is reported as soon as it is picked, and stops Next.
  const expiredNow = expiredDates(form.vehicle, { today: localToday() })
  const expiryBlocked = Object.values(expiredNow).some(Boolean)
  const shownRc = (section, problems) =>
    Object.fromEntries(Object.entries(problems).filter(([field]) => rcShown[section] || rcShown[field]))
  const rcErrors = {
    ...shownRc('registration', registrationProblems),
    ...shownRc('insurance', insuranceProblems),
    ...Object.fromEntries(Object.entries(expiredNow).filter(([, message]) => message)),
  }
  const checkRcField = (field) => setRcShown((shown) => ({ ...shown, [field]: true }))
  const resetVehicleChecks = () => {
    setRcShown({})
    setVehicleSection('vehicle')
  }

  const registrationAcceptable = async () => {
    setRcShown((shown) => ({ ...shown, registration: true }))
    const chassisOk = await chassisAcceptable()
    if (chassisOk && !Object.values(registrationProblems).some(Boolean)) return true
    openVehicleSection('registration')
    return false
  }
  const insuranceAcceptable = () => {
    setRcShown((shown) => ({ ...shown, insurance: true }))
    if (!Object.values(insuranceProblems).some(Boolean)) return true
    openVehicleSection('insurance')
    return false
  }
  // Everything on the Vehicle step, stopping at the first part that is not done.
  const vehicleStepAcceptable = async () =>
    (await vehicleInfoAcceptable()) && (await registrationAcceptable()) && insuranceAcceptable()

  // A section tab or a section's Next / Back button. Going back is always
  // allowed; going forward needs the earlier sections complete.
  const goToVehicleSection = async (section) => {
    const order = ['vehicle', 'registration', 'insurance']
    if (order.indexOf(section) > order.indexOf(vehicleSection)) {
      if (!(await vehicleInfoAcceptable())) return
      if (section === 'insurance' && !(await registrationAcceptable())) return
    }
    setVehicleSection(section)
  }

  // First Due Date (utils/firstDueDate.js): required and on or after the Loan
  // Date (the Application Date). Checked on leaving the field, before View
  // Schedule, before leaving the Loan step and on submit; the server checks
  // too. A complete date that is too early shows its error straight away, also
  // when the Loan Date was changed afterwards (a year still being typed, such
  // as 0020, is left alone).
  const [firstDueChecked, setFirstDueChecked] = useState(false)
  const [firstDueIncomplete, setFirstDueIncomplete] = useState(false)
  const loanDate = form.customer.applicationDate || localToday()
  const firstDue = form.loan.firstDueDate || ''
  const firstDueProblem = validateFirstDueDate(firstDue, loanDate)
  const firstDueError =
    !firstDue && firstDueIncomplete
      ? INVALID_FIRST_DUE_DATE
      : firstDueChecked || (firstDue >= '2000' && firstDue < loanDate)
      ? firstDueProblem
      : ''
  const firstDueAcceptable = () => {
    if (!firstDueProblem) return true
    setFirstDueChecked(true)
    setLoanSubTab('loan')
    setStep(2)
    return false
  }

  // Guarantor & Referral (utils/personDetails.js): the chosen option says
  // which forms must be valid. A field's message shows once the user leaves
  // it; all of a form's messages show after Next, Review, Submit or +, and
  // follow the values as they are fixed. Save Draft never checks.
  const noneShown = { guarantor: {}, referral: {} }
  const [personShown, setPersonShown] = useState(noneShown)
  const [activePerson, setActivePerson] = useRestorableState('NewLoan.activePerson', 'guarantor')
  const resetPersonChecks = () => {
    setPersonShown(noneShown)
    setActivePerson('guarantor')
  }
  // The referral commission amount is worked out from the loan amount here, so
  // the form, Review and what is saved always agree.
  const principal = principalOf(form)
  const filled = {
    ...form,
    referral: { ...form.referral, commissionAmount: commissionAmountFor(principal, form.referral?.commissionPercentage) },
  }
  const personErrors = (type) => validatePerson(form[type], type, { principal })
  const showPerson = (type, field) => setPersonShown((shown) => ({ ...shown, [type]: { ...shown[type], [field]: true } }))
  const personChecks = {
    activeForm: activePerson,
    setActiveForm: setActivePerson,
    errors: {
      guarantor: shownPersonErrors(personErrors('guarantor'), personShown.guarantor),
      referral: shownPersonErrors(personErrors('referral'), personShown.referral),
    },
    onFieldBlur: showPerson,
    validate: (type) => {
      if (!personHasErrors(personErrors(type))) return true
      showPerson(type, '*')
      return false
    },
    reset: (type) => setPersonShown((shown) => ({ ...shown, [type]: {} })),
  }
  const peopleAcceptable = () => {
    const bad = formsFor(form.loan.relationshipOption).filter((type) => personHasErrors(personErrors(type)))
    if (!bad.length) return true
    bad.forEach((type) => showPerson(type, '*'))
    setActivePerson(bad[0])
    setLoanSubTab('guarantor')
    setStep(2)
    return false
  }

  const current = STEPS[step]
  const isFirst = step === 0
  const isLast = step === STEPS.length - 1

  // Next on the Loan step goes to Review from either sub-tab once the First Due
  // Date and the chosen Guarantor / Referral forms are valid.
  const goNext = async () => {
    if (step === 0) {
      if (!(await customerStepReady())) return
      setVehicleSection('vehicle')
    }
    if (step === 1) {
      if (!(await vehicleStepAcceptable())) return
      setLoanSubTab('loan')
      setStep(2)
      return
    }
    if (step === 2 && !(firstDueAcceptable() && peopleAcceptable())) return
    setStep((s) => Math.min(s + 1, STEPS.length - 1))
  }

  // The stepper may jump ahead; moving past the Vehicle step needs complete
  // Vehicle, Registration and Insurance Details, going back never does.
  const goToStep = async (target) => {
    if (target > 0 && !(await customerStepReady())) return
    if (target > 1 && !(await vehicleStepAcceptable())) return
    if (target > 2 && !(firstDueAcceptable() && peopleAcceptable())) return
    if (target === 1 && step !== 1) setVehicleSection('vehicle')
    setStep(target)
  }

  // Back from Review returns to the Loan sub-tab the user left from.
  const goBack = () => {
    if (step === 3) {
      setStep(2)
      return
    }
    if (step === 2 && loanSubTab === 'guarantor') {
      setLoanSubTab('loan')
      return
    }
    if (step === 2) setVehicleSection('vehicle')
    setStep((s) => Math.max(s - 1, 0))
  }

  const [showSuccess, setShowSuccess] = useState(false)
  const [submittedLoan, setSubmittedLoan] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const flash = (message) => {
    setNotice(message)
    setTimeout(() => setNotice(''), 4000)
  }

  // Saves the form to the server so it can be resumed on any device. The
  // first save creates the draft; later saves update the same one.
  const handleSaveDraft = async () => {
    if (savingDraft) return
    setSavingDraft(true)
    try {
      const saved = await saveDraft(draftId, await compressObjectImages(form))
      setDraftId(saved.id)
      flash(`Draft ${saved.id} saved${saved.customerName ? ` for ${saved.customerName}` : ''}.`)
    } catch (e) {
      if (e.status === 404 && draftId) {
        // The draft was deleted elsewhere; save this form as a new one.
        setDraftId(null)
        alert('That draft no longer exists. Click Save Draft again to save this form as a new draft.')
      } else {
        alert(e.message || 'Could not save the draft.')
      }
    } finally {
      setSavingDraft(false)
    }
  }

  const openDrafts = async () => {
    setDraftsOpen(true)
    setDrafts({ list: [], loading: true, error: '' })
    try {
      setDrafts({ list: await listDrafts(), loading: false, error: '' })
    } catch (e) {
      setDrafts({ list: [], loading: false, error: e.message })
    }
  }

  // Fills any fields the form gained since the draft was saved.
  const mergeWithBlank = (saved = {}) => {
    const blank = initialForm()
    const merged = { ...blank }
    for (const key of Object.keys(blank)) merged[key] = { ...blank[key], ...(saved[key] || {}) }
    return merged
  }

  const handleOpenDraft = async (summary) => {
    const hasWork = Boolean(form.customer?.name || form.customer?.mobile || form.vehicle?.regNo)
    if (hasWork && summary.id !== draftId && !window.confirm('Replace the form you are filling in with this draft? Unsaved changes will be lost.')) return
    try {
      const draft = await getDraft(summary.id)
      setForm(mergeWithBlank(draft.form))
      setDraftId(draft.id)
      setCustomerErrors({})
      setKycErrors({})
      setVehicleErrors({})
      setFirstDueChecked(false)
      setFirstDueIncomplete(false)
      resetPersonChecks()
      resetVehicleChecks()
      setExistingCustomer(null)
      setExistingCustomerAlert(false)
      setRegNoNotice('')
      setRestoredName('')
      setStep(0)
      setVerified(false)
      setDraftsOpen(false)
      flash(`Opened draft ${draft.id}. Re-attach any KYC documents before submitting.`)
    } catch (e) {
      alert(e.message || 'Could not open the draft.')
    }
  }

  const handleDeleteDraft = async (summary) => {
    if (!window.confirm(`Delete draft ${summary.id}${summary.customerName ? ` (${summary.customerName})` : ''}?`)) return
    try {
      await deleteDraft(summary.id)
      if (summary.id === draftId) setDraftId(null)
      setDrafts((current) => ({ ...current, list: current.list.filter((d) => d.id !== summary.id) }))
    } catch (e) {
      alert(e.message || 'Could not delete the draft.')
    }
  }
  
  const compressImage = (base64Str, maxWidth = 1000, maxHeight = 1000, quality = 0.6) => {
    return new Promise((resolve) => {
      if (!base64Str || typeof base64Str !== 'string' || !base64Str.startsWith('data:image')) {
        return resolve(base64Str);
      }
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = width * ratio;
          height = height * ratio;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(base64Str);
    });
  };

  const compressObjectImages = async (obj) => {
    if (!obj) return obj;
    const newObj = Array.isArray(obj) ? [] : {};
    for (const key in obj) {
      if (typeof obj[key] === 'string' && obj[key].startsWith('data:image')) {
        newObj[key] = await compressImage(obj[key]);
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        newObj[key] = await compressObjectImages(obj[key]);
      } else {
        newObj[key] = obj[key];
      }
    }
    return newObj;
  };

  const handleSubmit = async () => {
    if (submitting) return
    setSubmitting(true)
    try {
      // Saved to the register after the loan, for the forms the option chose.
      const withGuarantor = hasGuarantorIn(form)
      const withReferral = hasReferralIn(form)

      // A draft or the stepper can reach Review without passing earlier steps.
      {
        const errors = validateCustomerDetails(form.customer, { isReLoan })
        if (hasErrors(errors)) {
          setCustomerErrors(errors)
          setStep(0)
          alert(Object.values(errors).find(Boolean))
          return
        }
        const kyc = kycFor(form.customer)
        if (kycHasErrors(kyc)) {
          setKycErrors(kyc)
          setStep(0)
          alert('Please fix the KYC & Identity Documents section.')
          return
        }
        const found = await lookupExistingCustomer()
        if (found && !confirmedNew(found)) {
          setExistingCustomerAlert(true)
          setStep(0)
          const who = `${found.name || found.customerId} (${found.customerId})`
          alert(
            found.matchedBy === 'mobile'
              ? `This mobile number is already registered to ${who}. Start a Re-Loan for them, or enter a different mobile number.`
              : `${who} is an existing customer. Start a Re-Loan for them, or confirm this is a new customer.`
          )
          return
        }
      }
      if (!(await vehicleInfoAcceptable())) {
        alert('Please fix the Vehicle Information section.')
        return
      }
      const chassisProblem = validateChassis(form.vehicle.chassisNo, form.vehicle.year).error
      if (chassisProblem) {
        setChassisError(chassisProblem)
        setRcShown((shown) => ({ ...shown, registration: true }))
        openVehicleSection('registration')
        alert(chassisProblem)
        return
      }
      if (Object.values(registrationProblems).some(Boolean)) {
        setRcShown((shown) => ({ ...shown, registration: true }))
        openVehicleSection('registration')
        alert('Please complete the Registration Details.')
        return
      }
      if (!insuranceAcceptable()) {
        alert('Please complete the Insurance Details.')
        return
      }

      if (!firstDueAcceptable()) {
        alert(firstDueProblem)
        return
      }
      // Checked before the loan is created, so it can't be saved half way.
      if (!peopleAcceptable()) {
        alert('Please fix the Guarantor & Referral details.')
        return
      }

      const vehicleAmount = form.loan.vehicleAmount !== null && form.loan.vehicleAmount !== '' && form.loan.vehicleAmount !== undefined
        ? Number(form.loan.vehicleAmount)
        : Number(form.vehicle.amount || 0)
      if (vehicleAmount > 0 && Number(form.loan.downPayment || 0) > vehicleAmount) {
        alert('Down payment cannot exceed vehicle amount.')
        return
      }

      // Early, friendly check; the server re-checks inside the transaction
      // that creates and funds the loan.
      const { availableInvestmentBalance } = await getFundingSummary()
      if (principal > availableInvestmentBalance) {
        alert(`Insufficient available balance for this loan. Available: ₹${Number(availableInvestmentBalance).toLocaleString('en-IN')}.`)
        return
      }

      const entry = await submitLoanApplication(await compressObjectImages(filled))

      // Record the guarantor / referrer against the new loan in the shared
      // register (with the referral commission, and its expense if paid now).
      const links = []
      if (withGuarantor) links.push({ person: form.guarantor, type: 'Guarantor' })
      if (withReferral) {
        links.push({
          person: filled.referral,
          type: 'Referral',
          commissionPercentage: filled.referral.commissionPercentage,
          commissionAmount: filled.referral.commissionAmount,
          payCommission: form.referral?.payCommission,
          paymentMode: form.referral?.paymentMode || 'Cash',
          transactionId: paymentReferenceValue(form.referral?.paymentMode || 'Cash', form.referral?.transactionId),
        })
      }
      const linkErrors = []
      for (const link of links) {
        try {
          await recordPersonRelationship({ ...link, customerId: entry.customerId, loanId: entry.loanId })
        } catch (relError) {
          console.error('Failed to record guarantor/referral relationship:', relError)
          linkErrors.push(`${link.type}: ${relError.message}`)
        }
      }
      if (linkErrors.length) {
        alert(`Loan ${entry.loanId} was created, but these could not be saved to the Guarantor / Referral register:\n${linkErrors.join('\n')}`)
      }

      // The picked KYC files are saved to the customer. The originals, not the
      // compressed copies: the server checks each file against its name.
      const documentErrors = await uploadFormDocuments(entry.customerId, filled.customer)
      if (documentErrors.length) {
        alert(`Loan ${entry.loanId} was created, but these documents could not be saved. Add them from Customer Details:\n${documentErrors.join('\n')}`)
      }

      if (draftId) {
        deleteDraft(draftId).catch(() => {})
        setDraftId(null)
      }

      setSubmittedLoan(entry)
      setShowSuccess(true)
    } catch (e) {
      console.error("Submission failed", e)
      if (e.code === 'EXISTING_CUSTOMER' && e.existing) {
        // The server found an existing customer: let staff choose on the Customer step.
        setExistingCustomer(e.existing)
        setExistingCustomerAlert(true)
        setStep(0)
      }
      alert(e.message || "Error submitting loan application.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleClosePopup = () => {
    setShowSuccess(false)
    setSubmittedLoan(null)
    clearCustomerOnboarding()
    setDraftId(null)
    setForm(initialForm())
    setCustomerErrors({})
    setKycErrors({})
    setVehicleErrors({})
    setFirstDueChecked(false)
    setFirstDueIncomplete(false)
    resetPersonChecks()
    resetVehicleChecks()
    setExistingCustomer(null)
    setExistingCustomerAlert(false)
    setRegNoNotice('')
    setRestoredName('')
    setStep(0)
    setVerified(false)
    navigate('/loans')
  }

  // Drops the restored unfinished application and starts a blank one (the
  // saved draft, if any, is kept in Drafts).
  const startNewApplication = () => {
    clearCustomerOnboarding()
    setDraftId(null)
    setForm(initialForm())
    setCustomerErrors({})
    setKycErrors({})
    setVehicleErrors({})
    setFirstDueChecked(false)
    setFirstDueIncomplete(false)
    resetPersonChecks()
    resetVehicleChecks()
    setExistingCustomer(null)
    setExistingCustomerAlert(false)
    setRegNoNotice('')
    setRestoredName('')
    setVerified(false)
    setStep(0)
  }

  // The schedule's dates run from the First Due Date, so it must be valid.
  const handleViewSchedule = () => {
    if (firstDueAcceptable()) setShowScheduleModal(true)
  }
  const handleFetchVehicle = () => console.log('Fetch vehicle details', form.vehicle.regNo)

  const navigate = useNavigate()
  const location = useLocation()
  const isReLoan = Boolean(location.state?.isReLoan || form.customer?.isReLoanCustomer || form.loan?.isReLoan)

  const outlineBtn = 'rounded-md border border-slate-300 bg-white px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-slate-800 hover:border-emerald-700 hover:text-emerald-800 transition-colors'
  const primaryBtn = 'inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-md bg-emerald-800 px-4 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 transition-colors'

  return (
    <div className="mx-auto w-full max-w-4xl lg:max-w-5xl px-3 py-2 sm:px-4 sm:py-2.5 flex flex-col h-[calc(100vh-1rem)] sm:h-[calc(100vh-1.5rem)] max-h-[96vh]">
      {/* Top Navigation */}
      <div className="shrink-0 mb-1.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(isReLoan ? '/re-loan' : '/loans')}
          className="group inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-emerald-800 transition-colors focus:outline-none"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          <span>{isReLoan ? 'Back to Re-Loan' : 'Back to Loans'}</span>
        </button>
        <div className="flex items-center gap-2">
          {draftId && <span className="text-[11px] sm:text-xs text-slate-500">Editing draft {draftId}</span>}
          <button
            type="button"
            onClick={openDrafts}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs sm:text-sm font-medium text-slate-700 hover:border-emerald-700 hover:text-emerald-800 transition-colors"
          >
            <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Drafts
          </button>
        </div>
      </div>

      <div className="flex flex-col flex-1 min-h-0 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {/* Header: Title on Left, Chain Stepper on Right */}
        <div className="shrink-0 px-4 py-2.5 sm:px-5 sm:py-3 ta-flow border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-white">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-[#0F1E36] tracking-tight leading-tight">{t(current.titleKey)}</h1>
            <p className="text-xs text-slate-500 leading-tight mt-0.5">{t(current.subtitleKey)}</p>
          </div>
          <Stepper current={step} onStepClick={goToStep} t={t} />
        </div>

        {/* Re-Loan Banner if in Re-Loan workflow */}
        {isReLoan && (
          <div className="shrink-0 px-4 py-2 bg-emerald-50 border-b border-emerald-200/80 text-emerald-950 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <RefreshCw className="h-4 w-4 text-[#006052] shrink-0" />
              <span className="truncate">
                <strong>Re-Loan Application</strong> for existing customer <strong>{form.customer?.name || location.state?.customerName}</strong> ({form.customer?.customerId || location.state?.customerId}). A new independent Loan ID will be assigned.
              </span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0 ml-2">
              Re-Loan Mode
            </span>
          </div>
        )}

        {/* An unfinished application restored from this browser */}
        {!isReLoan && restoredName && (
          <div role="status" className="shrink-0 px-4 py-2 bg-sky-50 border-b border-sky-200/80 text-sky-950 text-xs flex items-center justify-between gap-3">
            <span className="truncate">
              Continuing the unfinished application for <strong>{restoredName}</strong>.
            </span>
            <span className="flex shrink-0 items-center gap-3">
              <button type="button" onClick={startNewApplication} className="font-semibold text-[#006052] hover:underline">
                Start a new application
              </button>
              <button type="button" onClick={() => setRestoredName('')} aria-label="Dismiss" className="text-sky-700 hover:text-sky-900">
                ✕
              </button>
            </span>
          </div>
        )}

        {/* Consistent content area with fixed available height based on viewport */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3 sm:px-5 sm:py-3.5 bg-white">
          {step === 0 && (
            <CustomerTab
              data={form.customer}
              onChange={(field, value) => {
                // Once an error is showing, it follows the value as it is fixed.
                if (typeof field === 'string' && customerErrors[field]) {
                  setCustomerErrors((current) => ({ ...current, [field]: validateCustomerField(field, value) }))
                }
                if ((field === 'aadhaarNo' || field === 'dlNo') && kycErrors[field]) checkKycField(field, value)
                if (field === 'additionalDocs' && kycErrors.docs && !isReLoan) {
                  setKycErrors((current) => ({ ...current, docs: validateKyc({ additionalDocs: value }).docs }))
                }
                // A different mobile / Aadhaar may be a different person: look again on leaving the field.
                if (field === 'mobile' || field === 'aadhaarNo') setExistingCustomerAlert(false)
                // The notice was for the old number: drop it while the number is changed.
                if (existingCustomer && field === (existingCustomer.matchedBy === 'mobile' ? 'mobile' : 'aadhaarNo')) {
                  setExistingCustomer(null)
                }
                update('customer')(field, value)
              }}
              errors={customerErrors}
              onFieldBlur={checkCustomerField}
              kycErrors={kycErrors}
              onKycBlur={checkKycField}
              existingCustomer={isReLoan ? null : existingCustomer}
              existingConfirmed={confirmedNew(existingCustomer)}
              existingAlert={existingCustomerAlert}
              onStartReLoan={startReLoanForExisting}
              onConfirmNewCustomer={confirmNewCustomer}
              onUndoConfirm={undoConfirmNewCustomer}
              lockedIdentity={isReLoan}
            />
          )}
          {step === 1 && (
            <VehicleTab
              data={form.vehicle}
              onChange={(field, value) => {
                if (field === 'chassisNo') setChassisError('')
                if (field === 'regNo') setRegNoNotice('')
                // Errors showing follow the values as they are fixed (one
                // field, or several changed together like brand + model).
                const changed = typeof field === 'object' && field !== null ? field : { [field]: value }
                const showing = Object.keys(changed).filter((key) => vehicleErrors[key])
                if (showing.length) {
                  const next = validateVehicleInfo({ ...form.vehicle, ...changed }, { vehicleTypes })
                  // (the vehicle number's duplicate check runs again on leaving it)
                  setVehicleErrors((current) => ({
                    ...current,
                    ...Object.fromEntries(showing.map((key) => [key, next[key]])),
                  }))
                }
                update('vehicle')(field, value)
              }}
              infoErrors={vehicleErrors}
              onInfoBlur={checkVehicleField}
              section={vehicleSection}
              onSection={goToVehicleSection}
              rcErrors={rcErrors}
              onRcBlur={checkRcField}
              insuranceComplete={!Object.values(insuranceProblems).some(Boolean)}
              regNoNotice={regNoNotice}
              onFetchVehicle={handleFetchVehicle}
              chassisError={chassisError}
              onChassisBlur={checkChassisFormat}
            />
          )}
          {step === 2 && (
            <LoanTab
              data={form.loan}
              vehicleAmountFromVehicle={form.vehicle.amount}
              onChange={update('loan')}
              onViewSchedule={handleViewSchedule}
              loanDate={loanDate}
              firstDueDateError={firstDueError}
              onFirstDueDateBlur={(incomplete) => {
                setFirstDueIncomplete(incomplete)
                if (form.loan.firstDueDate || incomplete) setFirstDueChecked(true)
              }}
              personChecks={personChecks}
              guarantorData={form.guarantor}
              referralData={filled.referral}
              onGuarantorChange={update('guarantor')}
              onGuarantorClear={clearGuarantor}
              onReferralChange={update('referral')}
              onReferralClear={clearReferral}
              activeSection={loanSubTab}
              onSectionChange={setLoanSubTab}
            />
          )}
          {step === 3 && <ReviewTab form={filled} onViewSchedule={handleViewSchedule} />}
        </div>

        {/* Bottom Action Bar: Consistently positioned at the bottom */}
        <div className="ta-flow flex shrink-0 items-center justify-between border-t border-slate-200 px-4 py-2.5 sm:px-5 sm:py-3 bg-slate-50">
          <div>
            {!isFirst && (
              <button type="button" onClick={goBack} className={`${outlineBtn} inline-flex items-center justify-center gap-1.5 py-1.5 px-3.5 text-xs sm:text-sm`}>
                <ArrowLeft className="h-3.5 w-3.5" /> {t('app.back')}
              </button>
            )}
          </div>

          <div className="ta-flow flex items-center justify-end gap-2 ml-auto">
            {isLast && (
              <label className="flex items-center gap-1.5 text-xs text-slate-600 mr-2">
                <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="h-3.5 w-3.5 accent-emerald-700" />
                <span>{t('app.verifiedDetails')}</span>
              </label>
            )}
            <button type="button" onClick={handleSaveDraft} disabled={savingDraft} className={`${outlineBtn} py-1.5 px-3.5 text-xs sm:text-sm disabled:opacity-50`}>
              {savingDraft ? 'Saving…' : t('app.saveDraft')}
            </button>
            {isLast ? (
              <button type="button" onClick={handleSubmit} disabled={!verified || submitting} className={`${primaryBtn} py-1.5 px-4 text-xs sm:text-sm`}>
                {t('app.submitApplication')} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={goNext}
                disabled={step === 1 && expiryBlocked}
                title={step === 1 && expiryBlocked ? Object.values(expiredNow).filter(Boolean).join(' ') : undefined}
                className={`${primaryBtn} py-1.5 px-4 text-xs sm:text-sm disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {t('app.next')}: {t(STEPS[step + 1].labelKey)} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* SUCCESS POPUP */}
      {notice && (
        <div className="fixed bottom-6 right-6 z-[70] rounded-lg bg-[#006052] px-5 py-3.5 text-sm font-medium text-white shadow-xl">
          {notice}
        </div>
      )}

      {draftsOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Saved drafts</h2>
                <p className="text-xs text-slate-500">Unfinished applications, saved from any device.</p>
              </div>
              <button type="button" onClick={() => setDraftsOpen(false)} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto">
              {drafts.loading && <p className="px-5 py-6 text-center text-sm text-slate-500">Loading…</p>}
              {drafts.error && <p className="px-5 py-6 text-center text-sm text-red-600">Could not load drafts: {drafts.error}</p>}
              {!drafts.loading && !drafts.error && drafts.list.length === 0 && (
                <p className="px-5 py-6 text-center text-sm text-slate-500">No saved drafts.</p>
              )}
              <ul className="divide-y divide-slate-100">
                {drafts.list.map((d) => (
                  <li key={d.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">
                        {d.customerName || 'Unnamed customer'}
                        <span className="ml-2 text-xs font-normal text-slate-500">{d.id}{d.id === draftId ? ' · open now' : ''}</span>
                      </p>
                      <p data-tamil-context="drafts" className="text-xs text-slate-500">
                        {d.mobileNumber || 'No mobile'} · saved {new Date(d.updatedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        {d.updatedBy ? ` by ${d.updatedBy}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenDraft(d)}
                        className="rounded-md bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(d)}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {showSuccess && submittedLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            
            <div className="flex flex-col items-center mb-6">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">New Loan Created</h3>
            </div>
            
            <div className="space-y-4 rounded-lg bg-slate-50 p-4 text-sm">
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Customer:</span>
                <span className="font-semibold text-slate-900">{submittedLoan.customer.name}</span>
              </div>
              
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Loan ID:</span>
                <span className="font-semibold text-slate-900">{submittedLoan.loanId}</span>
              </div>
              
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Loan Amount:</span>
                <span className="font-semibold text-slate-900">
                  ₹{Math.round(Number(submittedLoan.loanAmount)).toLocaleString('en-IN')}
                </span>
              </div>
              
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Installment Amount:</span>
                <span className="font-semibold text-slate-900 text-right">
                  ₹{Math.round(Number(submittedLoan.emiAmount)).toLocaleString('en-IN')} / {submittedLoan.paymentFrequency || 'Monthly'}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-slate-500">Next Due Date:</span>
                <span className="font-semibold text-slate-900">
                  {submittedLoan.nextDueDate ? formatDate(submittedLoan.nextDueDate) : '—'}
                </span>
              </div>
            </div>
            
            <div className="mt-6 flex flex-col gap-3">
              <button 
                onClick={handleClosePopup}
                className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                Done
              </button>
              <button 
                onClick={handleClosePopup}
                className="w-full text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors"
              >
                Cancel
              </button>
            </div>
            
          </div>
        </div>
      )}

      {/* REPAYMENT SCHEDULE MODAL */}
      <RepaymentScheduleModal 
        isOpen={showScheduleModal} 
        onClose={() => setShowScheduleModal(false)} 
        loanDetails={form.loan} 
      />
    </div>
  )
}

export default NewLoan