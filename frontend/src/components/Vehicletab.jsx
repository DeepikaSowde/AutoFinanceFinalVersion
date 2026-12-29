import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  Field,
  Input,
  Textarea,
  Select,
  SearchSelect,
  AdornedInput,
  RadioGroup,
  UploadButton,
  PhotoUpload,
  SectionCard,
  OutlineButton,
  RefreshIcon,
  PlusIcon,
} from "./Formcontrols";

import {
  COLOURS,
  FUEL_TYPES,
  VEHICLE_OWNERSHIP_TYPES,
  FINANCIERS,
  NOC_STATUSES,
  INSURANCE_COMPANIES,
} from "../../Options";
import { getVehicleModelImage } from "../utils/vehicleImageHelper";
import {
  cleanAmountInput,
  formatAmount,
  formatRegNo,
  manufacturingYears,
} from "../utils/vehicleInfo";
import { RTO_OFFICES, searchRto, rtoFromRegNo } from "../utils/rtoOffices";
import { VEHICLE_PHOTO_ACCEPT, VEHICLE_PHOTO_HINT, checkVehiclePhoto } from "../utils/kyc";
import {
  OTHER,
  useVehicleCatalog,
  catalogChoices,
  findModel,
} from "../services/vehicleCatalogApi";

const YES_NO = ["Yes", "No"];

const sameName = (a, b) =>
  String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// The option text matching a stored value (old records may differ in case).
const pick = (list, value) => list.find((item) => sameName(item, value)) || "";

/* =========================================================
   FILE → BASE64
========================================================= */
const fileToBase64 = (file) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      resolve({
        name: file.name,
        type: file.type,
        size: file.size,
        data: reader.result,
      });
    };

    reader.onerror = () => {
      reject(new Error("Failed to read file"));
    };

    reader.readAsDataURL(file);
  });
};

// Red border on a field with an error (important: beats the normal grey border).
const errorCls = (error) => (error ? "border-red-400! focus:border-red-500! focus:ring-red-200!" : "");

const VehicleTab = ({
  data,
  onChange,
  chassisError = "",
  onChassisBlur,
  infoErrors = {},
  onInfoBlur = () => {},
  regNoNotice = "",
  // The open section (kept by NewLoan, which opens the one that needs
  // attention). Asking for a later section checks the earlier ones first.
  section: activeSection = "vehicle",
  onSection = () => {},
  // Registration and Insurance Details (utils/registrationInfo.js)
  rcErrors = {},
  onRcBlur = () => {},
  insuranceComplete = false,
}) => {
  const { t } = useTranslation();

  const [checking, setChecking] = useState(false);
  const [amountFocused, setAmountFocused] = useState(false);

  // RTO picked from the vehicle number (replaced again if the number
  // changes, but never a choice made by hand), and "Other state" typing.
  const [autoRto, setAutoRto] = useState("");
  const [otherRto, setOtherRto] = useState(false);

  const openSection = async (id) => {
    if (checking) return;
    setChecking(true);
    try {
      await onSection(id);
    } finally {
      setChecking(false);
    }
  };

  const set = (key) => (e) => onChange(key, e.target.value);

  const hypothecated = data.hypothecation === "Yes";

  // This year back to 1980, newest first (an older saved year stays listed).
  const yearOptions = (() => {
    const years = manufacturingYears();
    return data.year && !years.includes(String(data.year)) ? [...years, String(data.year)] : years;
  })();

  /* =========================================================
     VEHICLE CATALOG: Type -> Subcategory -> Brand -> Model
     "Other" lets staff type a brand/model that is not listed.
  ========================================================= */
  const catalog = useVehicleCatalog();
  const [brandOther, setBrandOther] = useState(false);
  const [modelOther, setModelOther] = useState(false);
  // True when the subcategory was filled in from the picked model (not
  // chosen by the user); it then stops filtering once the brand/model changes.
  const [subcategoryAuto, setSubcategoryAuto] = useState(false);
  // True while Fuel Type is the "Electric" filled in from an electric model.
  const [fuelAuto, setFuelAuto] = useState(false);
  // Undo an auto-filled "Electric" when the vehicle changes to a non-EV.
  const clearAutoFuel = () => {
    if (!fuelAuto) return {};
    setFuelAuto(false);
    return data.fuelType === "Electric" ? { fuelType: "" } : {};
  };

  // Only a subcategory the user picked narrows the Brand / Model lists.
  const filterSubcategory = subcategoryAuto ? "" : data.subcategory;
  const choices = catalogChoices(catalog, {
    type: data.type,
    subcategory: filterSubcategory,
    brand: data.brand,
  });

  // A saved brand/model that is not in the list (older records, or typed
  // under "Other") opens in "Other" mode with its text kept.
  const brandIsOther =
    brandOther || (Boolean(catalog) && Boolean(data.brand) && !pick(choices.brands, data.brand));
  const modelNames = choices.models.map((item) => item.name);
  const modelIsOther =
    brandIsOther ||
    modelOther ||
    (Boolean(catalog) && Boolean(data.model) && !pick(modelNames, data.model));

  const typeValue = pick(choices.categories, data.type) || data.type || "";
  const typeOptions =
    data.type && !pick(choices.categories, data.type)
      ? [...choices.categories, data.type]
      : choices.categories;

  const subcategoryValue = pick(choices.subcategories, data.subcategory) || data.subcategory || "";
  const subcategoryOptions =
    data.subcategory && !pick(choices.subcategories, data.subcategory)
      ? [...choices.subcategories, data.subcategory]
      : choices.subcategories;

  const handleType = (e) => {
    const value = e.target.value;
    if (sameName(value, data.type)) return;
    setBrandOther(false);
    setModelOther(false);
    setSubcategoryAuto(false);
    onChange({ type: value, subcategory: "", brand: "", model: "", variant: "", ...clearAutoFuel() });
  };

  const handleSubcategory = (e) => {
    const value = e.target.value;
    setSubcategoryAuto(false);
    const next = catalogChoices(catalog, { type: data.type, subcategory: value, brand: data.brand });
    const patch = { subcategory: value };
    // Keep the brand/model only while they still fit the new subcategory.
    if (!brandIsOther && data.brand && !pick(next.brands, data.brand)) {
      patch.brand = "";
      patch.model = "";
    } else if (!modelIsOther && data.model && !pick(next.models.map((item) => item.name), data.model)) {
      patch.model = "";
    }
    onChange(patch);
  };

  const handleBrand = (e) => {
    const value = e.target.value;
    setModelOther(false);
    // a subcategory taken from the previous model no longer applies
    const clearAuto = { ...(subcategoryAuto ? { subcategory: "" } : {}), ...clearAutoFuel() };
    setSubcategoryAuto(false);
    if (value === OTHER) {
      setBrandOther(true);
      onChange({ brand: "", model: "", variant: "", ...clearAuto });
      return;
    }
    setBrandOther(false);
    onChange({ brand: value, model: "", variant: "", ...clearAuto });
  };

  const handleModel = (e) => {
    const value = e.target.value;
    if (value === OTHER) {
      setModelOther(true);
      setSubcategoryAuto(false);
      onChange({ model: "", variant: "", ...(subcategoryAuto ? { subcategory: "" } : {}), ...clearAutoFuel() });
      return;
    }
    setModelOther(false);
    const found = findModel(catalog, { type: data.type, brand: data.brand, model: value });
    // Filled from the model unless the user had picked the subcategory.
    if (found?.subcategoryName && (subcategoryAuto || !data.subcategory)) setSubcategoryAuto(true);
    let fuelPatch = {};
    if (found?.isEv) {
      if (data.fuelType !== "Electric") setFuelAuto(true);
    } else {
      fuelPatch = clearAutoFuel();
    }
    onChange({
      model: value,
      // a different model's variant no longer applies
      ...(sameName(value, data.model) ? {} : { variant: "" }),
      ...fuelPatch,
      // the model decides its subcategory; an electric model is Electric
      ...(found?.subcategoryName ? { subcategory: found.subcategoryName } : {}),
      ...(found?.isEv ? { fuelType: "Electric" } : {}),
    });
  };

  const loadingText = t("vehicle.loadingCatalog", { defaultValue: "Loading…" });

  /* =========================================================
     HANDLE FILE UPLOAD
  ========================================================= */
  const handleFileChange = async (key, file) => {
    if (!file) {
      onChange(key, null);
      return;
    }

    try {
      const fileData = await fileToBase64(file);
      onChange(key, fileData);
    } catch (error) {
      console.error(`Failed to save ${key}:`, error);
    }
  };

  // Vehicle photo (optional): checked by its real content (JPG/PNG, 5 MB)
  // before it replaces the auto-selected model image.
  const [photoState, setPhotoState] = useState({ busy: false, error: "", message: "" });
  const handlePhoto = async (file) => {
    setPhotoState({ busy: true, error: "", message: "" });
    const result = await checkVehiclePhoto(file);
    if (result.error) {
      setPhotoState({ busy: false, error: result.error, message: "" });
      return;
    }
    onChange("photo", result.file);
    setPhotoState({ busy: false, error: "", message: "Photo uploaded." });
  };
  const removePhoto = () => {
    onChange("photo", null);
    setPhotoState({ busy: false, error: "", message: "Photo removed; the model image is shown." });
  };

  const sections = [
    {
      id: "vehicle",
      number: "01",
      label: t("vehicle.sections.vehicle.label"),
      description: t("vehicle.sections.vehicle.description"),
    },
    {
      id: "registration",
      number: "02",
      label: t("vehicle.sections.registration.label"),
      description: t("vehicle.sections.registration.description"),
    },
    {
      id: "insurance",
      number: "03",
      label: t("vehicle.sections.insurance.label"),
      description: t("vehicle.sections.insurance.description"),
    },
  ];

  return (
    <div className="space-y-3">

      {/* =====================================================
          INTERNAL VEHICLE NAVIGATION
      ====================================================== */}

      <div className="rounded-lg border border-slate-200 bg-white p-1.5">
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">

          {sections.map((section) => {
            const active = activeSection === section.id;

            return (
              <button
                key={section.id}
                type="button"
                onClick={() => openSection(section.id)}
                className={[
                  "flex items-center gap-3 rounded-md px-3 py-2.5 text-left transition-all",
                  active
                    ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-100"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-700",
                ].join(" ")}
              >
                <span
                  className={[
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                    active
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-500",
                  ].join(" ")}
                >
                  {section.number}
                </span>

                <span className="min-w-0">
                  <span
                    className={[
                      "block text-xs font-semibold",
                      active ? "text-emerald-800" : "text-slate-700",
                    ].join(" ")}
                  >
                    {section.label}
                  </span>

                  <span className="mt-0.5 block truncate text-[10px] text-slate-400">
                    {section.description}
                  </span>
                </span>
              </button>
            );
          })}

        </div>
      </div>

      {/* =====================================================
          01. VEHICLE INFORMATION
      ====================================================== */}

      {activeSection === "vehicle" && (
        <SectionCard title={t("vehicle.information.title")}>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1fr_260px]">

            {/* LEFT COLUMN */}

            <div className="space-y-3">

              <Field
                label={t("vehicle.vehicleNumber")}
                required
                error={infoErrors.regNo}
                hint={infoErrors.regNo ? "" : t("vehicle.vehicleNumberHint")}
              >
                <Input
                  value={data.regNo || ""}
                  maxLength={16}
                  autoComplete="off"
                  aria-invalid={infoErrors.regNo ? "true" : undefined}
                  // letters, digits, spaces and hyphens only, upper case
                  onChange={(e) =>
                    onChange("regNo", e.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g, ""))
                  }
                  // "tn09ab1234" -> "TN 09 AB 1234", then checked (and for duplicates)
                  // and the RTO filled from it ("TN 57 ..." -> "TN57 - Dindigul")
                  // when empty or picked from an earlier number.
                  onBlur={(e) => {
                    const formatted = formatRegNo(e.target.value);
                    const changes = {};
                    if (formatted !== e.target.value) changes.regNo = formatted;
                    const rto = rtoFromRegNo(formatted);
                    const current = data.rto || "";
                    if (rto && rto !== current && (!current || current === autoRto)) {
                      changes.rto = rto;
                      setAutoRto(rto);
                      setOtherRto(false);
                    }
                    if (Object.keys(changes).length) onChange(changes);
                    onInfoBlur("regNo", formatted);
                  }}
                  placeholder={t("vehicle.enterVehicleNumber")}
                  className={errorCls(infoErrors.regNo)}
                />
                {/* An already known vehicle (see NewLoan regNoNotice) */}
                {!infoErrors.regNo && regNoNotice && (
                  <p role="status" className="mt-1 rounded border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] text-sky-900">
                    {regNoNotice}
                  </p>
                )}
              </Field>

              <Field label={t("vehicle.vehicleType")} required error={infoErrors.type}>
                <Select
                  options={typeOptions}
                  placeholder={catalog ? t("vehicle.selectVehicleType") : loadingText}
                  translationKey="options.vehicleTypes"
                  disabled={!catalog}
                  value={typeValue}
                  onChange={handleType}
                  aria-invalid={infoErrors.type ? "true" : undefined}
                  className={errorCls(infoErrors.type)}
                />
              </Field>

              <Field label={t("vehicle.brand")} required error={infoErrors.brand}>
                <Select
                  options={[...choices.brands, OTHER]}
                  placeholder={catalog ? t("vehicle.selectBrand") : loadingText}
                  translationKey="options.brands"
                  disabled={!catalog || !data.type}
                  value={brandIsOther ? OTHER : pick(choices.brands, data.brand)}
                  onChange={handleBrand}
                  aria-invalid={infoErrors.brand ? "true" : undefined}
                  className={brandIsOther ? "" : errorCls(infoErrors.brand)}
                />
                {brandIsOther && (
                  <Input
                    className={`mt-1.5 ${errorCls(infoErrors.brand)}`}
                    value={data.brand || ""}
                    maxLength={60}
                    onChange={set("brand")}
                    onBlur={(e) => onInfoBlur("brand", e.target.value)}
                    placeholder={t("vehicle.enterBrand", { defaultValue: "Type the brand name" })}
                  />
                )}
              </Field>

              <Field label={t("vehicle.model")} required error={infoErrors.model}>
                {!brandIsOther && (
                  <Select
                    options={[
                      ...choices.models.map((item) => ({ value: item.name, label: item.label })),
                      OTHER,
                    ]}
                    placeholder={catalog ? t("vehicle.selectModel") : loadingText}
                    translationKey="options.models"
                    disabled={!catalog || !data.brand}
                    value={modelIsOther ? OTHER : pick(modelNames, data.model)}
                    onChange={handleModel}
                    aria-invalid={infoErrors.model ? "true" : undefined}
                    className={modelIsOther ? "" : errorCls(infoErrors.model)}
                  />
                )}
                {modelIsOther && (
                  <Input
                    className={`${brandIsOther ? "" : "mt-1.5"} ${errorCls(infoErrors.model)}`}
                    value={data.model || ""}
                    maxLength={60}
                    onChange={set("model")}
                    onBlur={(e) => onInfoBlur("model", e.target.value)}
                    placeholder={t("vehicle.enterModel", { defaultValue: "Type the model name" })}
                  />
                )}
              </Field>

              <Field label={t("vehicle.colour")} required error={infoErrors.colour}>
                <Select
                  options={COLOURS}
                  placeholder={t("vehicle.selectColour")}
                  translationKey="options.colours"
                  value={data.colour || ""}
                  onChange={set("colour")}
                  aria-invalid={infoErrors.colour ? "true" : undefined}
                  className={errorCls(infoErrors.colour)}
                />
              </Field>

              <Field label={t("vehicle.fuelType")} required error={infoErrors.fuelType}>
                <Select
                  options={FUEL_TYPES}
                  placeholder={t("vehicle.selectFuelType")}
                  translationKey="options.fuelTypes"
                  value={data.fuelType || ""}
                  onChange={(e) => {
                    setFuelAuto(false);
                    onChange("fuelType", e.target.value);
                  }}
                  aria-invalid={infoErrors.fuelType ? "true" : undefined}
                  className={errorCls(infoErrors.fuelType)}
                />
              </Field>

            </div>

            {/* MIDDLE COLUMN */}

            <div className="space-y-3">

              <Field label={t("vehicle.subcategory", { defaultValue: "Subcategory" })}>
                <Select
                  options={subcategoryOptions}
                  placeholder={
                    catalog
                      ? t("vehicle.selectSubcategory", { defaultValue: "Select Subcategory" })
                      : loadingText
                  }
                  disabled={!catalog || !data.type || subcategoryOptions.length === 0}
                  value={subcategoryValue}
                  onChange={handleSubcategory}
                />
              </Field>

              <Field label={t("vehicle.variant")} error={infoErrors.variant}>
                <Input
                  value={data.variant || ""}
                  maxLength={60}
                  onChange={set("variant")}
                  placeholder={t("vehicle.enterVariant", { defaultValue: "e.g. Disc, ZXi, LX" })}
                  className={errorCls(infoErrors.variant)}
                />
              </Field>

              <Field label={t("vehicle.manufacturingYear")} required error={infoErrors.year}>
                <Select
                  options={yearOptions}
                  placeholder={t("vehicle.selectYear")}
                  value={data.year || ""}
                  onChange={set("year")}
                  aria-invalid={infoErrors.year ? "true" : undefined}
                  className={errorCls(infoErrors.year)}
                />
              </Field>

              <Field label="Vehicle Ownership Type" required error={infoErrors.ownershipType}>
                <Select
                  options={VEHICLE_OWNERSHIP_TYPES}
                  placeholder="Select Ownership Type"
                  value={data.ownershipType || ""}
                  onChange={set("ownershipType")}
                  aria-invalid={infoErrors.ownershipType ? "true" : undefined}
                  className={errorCls(infoErrors.ownershipType)}
                />
              </Field>

              <Field label={t("vehicle.vehicleAmount")} required error={infoErrors.amount}>
                {/* Digits with up to 2 decimals; shown as 1,25,000 when not being edited */}
                <AdornedInput
                  prefix="₹"
                  inputMode="decimal"
                  aria-label={t("vehicle.vehicleAmount")}
                  aria-invalid={infoErrors.amount ? "true" : undefined}
                  value={amountFocused ? data.amount || "" : formatAmount(data.amount)}
                  onFocus={() => setAmountFocused(true)}
                  onBlur={() => {
                    setAmountFocused(false);
                    onInfoBlur("amount", data.amount || "");
                  }}
                  onChange={(e) => onChange("amount", cleanAmountInput(e.target.value))}
                  placeholder={t("vehicle.enterVehicleAmount")}
                  className={errorCls(infoErrors.amount)}
                />
              </Field>

            </div>

            {/* VEHICLE PHOTO */}

            <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3">

              <p className="mb-2 text-xs font-semibold text-emerald-900">
                {t("vehicle.photo.title")}
              </p>

              <PhotoUpload
                title={t("vehicle.photo.upload")}
                hint={t("vehicle.photo.hint")}
                file={data.photo}
                defaultPreviewUrl={getVehicleModelImage(data.type, data.model)}
                alt={`${data.brand || ''} ${data.model || ''}`.trim() || 'Vehicle'}
                accept={VEHICLE_PHOTO_ACCEPT}
                onFile={handlePhoto}
                onRemove={removePhoto}
                busy={photoState.busy}
                error={photoState.error}
                message={photoState.message}
              />

              <p className="mt-2 text-[10px] text-slate-400">
                {t("common.optional")} · {VEHICLE_PHOTO_HINT}
              </p>

            </div>

          </div>

          <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">

            <button
              type="button"
              onClick={() => openSection("registration")}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {t("vehicle.nextRegistration")}
              <span>→</span>
            </button>

          </div>

        </SectionCard>
      )}

      {/* =====================================================
          02. REGISTRATION & IDENTIFICATION
      ====================================================== */}

      {activeSection === "registration" && (
        <SectionCard
          title={t("vehicle.registration.title")}
          right={
            // Fetching from the vehicle number needs an RC lookup service,
            // not set up yet: shown as coming soon, not clickable.
            <OutlineButton
              disabled
              title={t("vehicle.registration.fetchHint")}
              className="cursor-not-allowed border-slate-300! text-slate-400! hover:bg-white!"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              {t("vehicle.registration.fetchVehicle")}
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                {t("vehicle.registration.comingSoon")}
              </span>
            </OutlineButton>
          }
        >

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">

            <Field
              label={t("vehicle.rtoLocation")}
              required
              error={rcErrors.rto}
              hint={
                rcErrors.rto
                  ? ""
                  : otherRto
                    ? ""
                    : autoRto && data.rto === autoRto
                      ? t("vehicle.rtoAutoPicked")
                      : t("vehicle.rtoSearchHint")
              }
            >
              {/* Type a code ("57") or a place ("dind"); vehicles from
                  another state: "Other state" and type the RTO. */}
              <SearchSelect
                options={RTO_OFFICES}
                filter={searchRto}
                placeholder={t("vehicle.selectRtoLocation")}
                noMatchText={t("vehicle.rtoNoMatch")}
                value={otherRto ? "" : data.rto || ""}
                displayText={otherRto ? t("vehicle.rtoOtherState") : undefined}
                onChange={(value) => {
                  setOtherRto(false);
                  onChange("rto", value);
                }}
                extra={{
                  label: t("vehicle.rtoOtherState"),
                  onSelect: () => {
                    setOtherRto(true);
                    // a listed office is cleared; typed text is kept
                    if (RTO_OFFICES.some((o) => o.value === data.rto)) onChange("rto", "");
                  },
                }}
                aria-invalid={rcErrors.rto ? "true" : undefined}
                className={errorCls(rcErrors.rto)}
              />
              {otherRto && (
                <Input
                  autoFocus
                  className={`mt-1.5 ${errorCls(rcErrors.rto)}`}
                  value={data.rto || ""}
                  maxLength={60}
                  placeholder={t("vehicle.rtoOtherPlaceholder")}
                  onChange={(e) => onChange("rto", e.target.value.replace(/^\s+/, ""))}
                  onBlur={() => onRcBlur("rto")}
                />
              )}
            </Field>

            <Field label={t("vehicle.dateOfRegistration")} required error={rcErrors.regDate}>
              <Input
                type="date"
                max={new Date().toLocaleDateString("en-CA")}
                value={data.regDate || ""}
                onChange={set("regDate")}
                onBlur={() => onRcBlur("regDate")}
                aria-invalid={rcErrors.regDate ? "true" : undefined}
                className={errorCls(rcErrors.regDate)}
              />
            </Field>

            <Field
              label={t("vehicle.chassisNumber")}
              required
              hint={t("vehicle.chassisNumberHint")}
              error={chassisError}
            >
              <Input
                value={data.chassisNo || ""}
                onChange={(e) =>
                  onChange("chassisNo", e.target.value.replace(/^\s+/, "").toUpperCase())
                }
                onBlur={() => onChassisBlur?.()}
                maxLength={17}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={chassisError ? "true" : undefined}
                className={errorCls(chassisError)}
                placeholder={t("vehicle.enterChassisNumber")}
              />
            </Field>

            <Field label={t("vehicle.engineNumber")} required error={rcErrors.engineNo}>
              <Input
                value={data.engineNo || ""}
                onChange={(e) => onChange("engineNo", e.target.value.toUpperCase())}
                maxLength={50}
                placeholder={t("vehicle.enterEngineNumber")}
                onBlur={() => onRcBlur("engineNo")}
                aria-invalid={rcErrors.engineNo ? "true" : undefined}
                className={errorCls(rcErrors.engineNo)}
              />
            </Field>

          </div>

          {/* HYPOTHECATION */}

          <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/60 p-3">

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[180px_1fr]">

              <Field label={t("vehicle.hypothecation")} required error={rcErrors.hypothecation}>

                <RadioGroup
                  name="hypothecation"
                  options={YES_NO}
                  translationKey="options.yesNo"
                  value={data.hypothecation || ""}
                  onChange={(value) =>
                    onChange("hypothecation", value)
                  }
                />

              </Field>

              <div className="ta-two grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">

                <Field label={t("vehicle.existingFinancier")} required={hypothecated} error={rcErrors.financier}>

                  <Select
                    options={FINANCIERS}
                    placeholder={t("vehicle.selectFinancier")}
                    translationKey="options.financiers"
                    disabled={!hypothecated}
                    value={data.financier || ""}
                    onChange={set("financier")}
                    aria-invalid={rcErrors.financier ? "true" : undefined}
                    className={errorCls(rcErrors.financier)}
                  />

                </Field>

                <Field label={t("vehicle.nocStatus")} required={hypothecated} error={rcErrors.nocStatus}>

                  <Select
                    options={NOC_STATUSES}
                    placeholder={t("vehicle.selectStatus")}
                    translationKey="options.nocStatuses"
                    disabled={!hypothecated}
                    value={data.nocStatus || ""}
                    onChange={set("nocStatus")}
                    aria-invalid={rcErrors.nocStatus ? "true" : undefined}
                    className={errorCls(rcErrors.nocStatus)}
                  />

                </Field>

                <Field label={t("vehicle.nocDocument")}>

                  <UploadButton
                    label={t("vehicle.uploadNoc")}
                    icon={PlusIcon}
                    disabled={!hypothecated}
                    file={data.nocFile}
                    onFile={(file) =>
                      handleFileChange("nocFile", file)
                    }
                  />

                </Field>

              </div>

            </div>

          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">

            <button
              type="button"
              onClick={() => openSection("vehicle")}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              ← {t("vehicle.backVehicle")}
            </button>

            <button
              type="button"
              onClick={() => openSection("insurance")}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {t("vehicle.nextInsurance")}
              <span>→</span>
            </button>

          </div>

        </SectionCard>
      )}

      {/* =====================================================
          03. INSURANCE & COMPLIANCE
      ====================================================== */}

      {activeSection === "insurance" && (
        <SectionCard title={t("vehicle.insurance.title")}>

          <div className="ta-two grid grid-cols-1 gap-3 md:grid-cols-3">

            <Field label={t("vehicle.taxExpiry")} required error={rcErrors.taxExpiry}>
              <Input
                type="date"
                value={data.taxExpiry || ""}
                onChange={set("taxExpiry")}
                onBlur={() => onRcBlur("taxExpiry")}
                aria-invalid={rcErrors.taxExpiry ? "true" : undefined}
                className={errorCls(rcErrors.taxExpiry)}
              />
            </Field>

            <Field label={t("vehicle.insuranceCompany")} required error={rcErrors.insuranceCompany}>
              <Select
                options={INSURANCE_COMPANIES}
                placeholder={t("vehicle.selectInsuranceCompany")}
                translationKey="options.insuranceCompanies"
                value={data.insuranceCompany || ""}
                onChange={set("insuranceCompany")}
                aria-invalid={rcErrors.insuranceCompany ? "true" : undefined}
                className={errorCls(rcErrors.insuranceCompany)}
              />
            </Field>

            <Field label={t("vehicle.policyNumber")} required error={rcErrors.policyNo}>
              <Input
                value={data.policyNo || ""}
                onChange={set("policyNo")}
                maxLength={50}
                placeholder={t("vehicle.enterPolicyNumber")}
                onBlur={() => onRcBlur("policyNo")}
                aria-invalid={rcErrors.policyNo ? "true" : undefined}
                className={errorCls(rcErrors.policyNo)}
              />
            </Field>

            <Field label={t("vehicle.insuranceExpiry")} required error={rcErrors.insuranceExpiry}>
              <Input
                type="date"
                value={data.insuranceExpiry || ""}
                onChange={set("insuranceExpiry")}
                onBlur={() => onRcBlur("insuranceExpiry")}
                aria-invalid={rcErrors.insuranceExpiry ? "true" : undefined}
                className={errorCls(rcErrors.insuranceExpiry)}
              />
            </Field>

            <Field label={t("vehicle.financierEndorsement")} required error={rcErrors.financierEndorsement}>

              <RadioGroup
                name="endorsement"
                options={YES_NO}
                translationKey="options.yesNo"
                value={data.financierEndorsement || ""}
                onChange={(value) =>
                  onChange("financierEndorsement", value)
                }
              />

            </Field>

            <Field label={t("vehicle.insuranceDocument")}>

              <UploadButton
                label={t("vehicle.uploadInsuranceDocument")}
                icon={PlusIcon}
                file={data.insuranceFile}
                onFile={(file) =>
                  handleFileChange("insuranceFile", file)
                }
              />

            </Field>

          </div>

          {/* REMARKS */}

          <div className="mt-3">

            <Field label={t("vehicle.remarks")}>

              <Textarea
                rows={3}
                value={data.remarks || ""}
                onChange={set("remarks")}
                placeholder={t("vehicle.enterRemarks")}
                className="resize-none"
              />

            </Field>

          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">

            <button
              type="button"
              onClick={() => openSection("registration")}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              ← {t("vehicle.backRegistration")}
            </button>

            <div className="flex items-center gap-2">

              {insuranceComplete && (
                <span className="hidden text-[11px] text-emerald-600 sm:block">
                  ✓ {t("vehicle.completed")}
                </span>
              )}

            </div>

          </div>

        </SectionCard>
      )}

    </div>
  );
};

export default VehicleTab;