import AchievementFilter from "./AchievementFilter";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  Person,
  PersonPlus,
  PersonGear,
  Persons,
  LocationArrow,
  Handset,
  CircleDollar,
  Picture,
  Briefcase,
  Medal,
  TriangleRightFill,
  CircleCheck,
  TriangleExclamationFill,
  TriangleRight,
} from "@gravity-ui/icons";
import {
  sanitizeAmount,
  sanitizeFormValue,
  sanitizeName,
  sanitizePhone,
} from "../utils/inputSanitize";
import {
  Button,
  Card,
  Input,
  Label,
  TextField,
  FieldError,
  InputGroup,
  Select,
  ListBox,
  Tabs,
  toast,
} from "@heroui/react";
import { detailErrors, profileOnly, normalizeCompanyDesignations } from "../../../utils/designFlow";
import ImageUploadWithBgRemove from "./ImageUploadWithBgRemove";
import ImageEditorCanvas from "./ImageEditorCanvas";
import RemoveBgLoadingOverlay from "./RemoveBgLoadingOverlay";
import useAchievementEntries from "./useAchievementEntries";
import AchievementForm from "./AchievementForm";
import IncomeForm from "./IncomeForm";
import MeetingForm from "./MeetingForm";
import { useSelectedCompany } from "../../../Context/SelectedCompanyContext";
import { isBonanzaFlowType } from "../../../utils/templateTypeConfig";
const ACHIEVER_TITLE_OPTIONS = Object.freeze(["Mr.", "Mrs.", "Miss", "Dr.", "Prof.", "Er.", ""]);
const toBase64 = (blob) =>
  new Promise((res) => {
    if (!blob) return res(null);
    // Already a data-URL string (restored from storage)
    if (typeof blob === "string") return res(blob);
    const reader = new FileReader();
    reader.onloadend = () => res(reader.result);
    reader.readAsDataURL(blob);
  });

function formatTrainingDateText(values = []) {
  const validValues = (values || []).filter(Boolean);
  if (!validValues.length) return "";

  const parsedDates = validValues.map((value) => new Date(`${value}T00:00:00`));
  const monthIndex = parsedDates[0].getMonth();
  const monthAbbrev = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
  ][monthIndex];
  const year = parsedDates[0].getFullYear();
  const dayList = parsedDates.map((date) => date.getDate()).join(",");

  return `${dayList},${monthAbbrev} ${year}`;
}

function InlineError({ message }) {
  if (!message) return null;
  return (
    <div data-field-error="" className="flex items-center gap-1 mt-1">
      <TriangleExclamationFill
        width={12}
        height={12}
        className="text-danger flex-shrink-0"
      />
      <p className="text-danger text-xs">{message}</p>
    </div>
  );
}

// ─── Upload zone ─────────────────────────────────────────────────────────────
function UploadZone({ label, hasError, onClick }) {
  return (
    <div
      onClick={onClick}
      className={[
        "flex flex-col items-center justify-center gap-2 py-5 px-4",
        "border-2 border-dashed rounded-xl cursor-pointer transition-colors",
        hasError
          ? "border-danger bg-danger-50"
          : "border-default-300 bg-default-50 hover:border-primary hover:bg-primary-50",
      ].join(" ")}
    >
      <Picture
        width={28}
        height={28}
        className={hasError ? "text-danger" : "text-primary"}
      />
      <p className="text-sm text-default-600 font-medium">{label}</p>
      <p className="text-xs text-default-400">
        PNG, JPG · Background removal supported
      </p>
    </div>
  );
}

// ─── Upload success row ───────────────────────────────────────────────────────
function UploadedRow({ onRemove }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-success-50 border border-success-200">
      <CircleCheck width={18} height={18} className="text-success" />
      <p className="text-sm text-success-700 font-medium">Photo uploaded</p>
      <button
        className="ml-auto text-xs text-default-500 underline"
        onClick={onRemove}
      >
        Remove
      </button>
    </div>
  );
}

// ─── Reusable text field with icon prefix ─────────────────────────────────────
function IconTextField({
  label,
  placeholder,
  type = "text",
  inputMode,
  icon: Icon,
  value,
  onChange,
  error,
  maxLength,
  className = "",
}) {
  return (
    <div className={className}>
      <TextField isInvalid={!!error} className="w-full">
        {label && <Label className="text-xs font-medium">{label}</Label>}
        <InputGroup>
          <InputGroup.Input
            aria-label={label || placeholder}
            type={type}
            inputMode={inputMode}
            placeholder={placeholder}
            value={value}
            maxLength={maxLength}
            onChange={(e) => onChange(e.target.value)}
            className="w-full pl-2 text-xs text-foreground dark:text-white"
          />
        </InputGroup>
        <FieldError />
      </TextField>
      <InlineError message={error} />
    </div>
  );
}

// Keep drafts in the current editor only. A download request reveals field errors.
export default function SalesExecutiveForm({ initial, tile: selll, onPreview, onApply, profileImage, showMobile, requested }) {
  const { selectedCompany: company, refreshCompany } = useSelectedCompany();
  const thankYou = selll.type === "ThankYou_Banner_B";
  const [freshCompany, setFreshCompany] = useState(null);
  useEffect(() => {
    if (!thankYou || !refreshCompany) return;
    let active = true;
    Promise.resolve(refreshCompany()).then(next => { if (active) setFreshCompany(next); }).catch(() => {});
    return () => { active = false; };
  }, [thankYou, company?.id]);
  const ranks = useMemo(() => normalizeCompanyDesignations(freshCompany || company), [company, freshCompany]);
  const rankB = selll.type === "Rank_Promotion_B";
  const saved = initial.form;
  const personal = profileOnly(selll.type);
  const [tab, setTab] = useState(saved.tab || "team");
  const [open, setOpen] = useState(false);
  const [bonanzaDays, setBonanzaDays] = useState(saved.bonanzaDays || "None");
  const [bonanzaForWhom, setBonanzaForWhom] = useState(saved.bonanzaForWhom || "SELF");
  const [editingType, setEditingType] = useState("main");
  const dialogRef = useRef(null);
  const formScrollRef = useRef(null);
  // Announce the dialog without opening the soft keyboard on entry.
  useEffect(() => { dialogRef.current?.focus({preventScroll:true}); }, []);
  const submitRef = useRef(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [liveMeetingData, setLiveMeetingData] = useState(initial.meeting);
  const [liveAchievementForm, setLiveAchievementForm] = useState(initial.achievement);
  const [liveIncomeFormData, setLiveIncomeFormData] = useState(initial.income);
  const [editingImage, setEditingImage] = useState(null);
  const [onImageDone, setOnImageDone] = useState(null);
  const [enhanceEnabled, setEnhanceEnabled] = useState(false);
  const [removeBgProcessing, setRemoveBgProcessing] = useState({
    active: false,
    previewUrl: null,
    progressMessage: "",
    progressPct: 0,
    onCancel: null,
  });

  const [achiever, setAchiever] = useState({title:"Mr.",name:"",...saved.achiever});
  const [promoter, setPromoter] = useState(personal ? initial.contact : (saved.promoter || {}));
  const rankImage = thankYou ? ranks.find(row => row.name === promoter.role)?.image || "" : "";
  const [achieverPreviewSrc, setAchieverPreviewSrc] = useState(achiever.image || "");
  const [promoterPreviewSrc, setPromoterPreviewSrc] = useState(promoter.image || "");
  const [trainingDates, setTrainingDates] = useState(initial.dates);
  const [trainingDateInput, setTrainingDateInput] = useState("");

  useEffect(() => {
    if (!achiever?.image) {
      setAchieverPreviewSrc("");
      return undefined;
    }
    if (typeof achiever.image === "string") {
      setAchieverPreviewSrc(achiever.image);
      return undefined;
    }
    const url = URL.createObjectURL(achiever.image);
    setAchieverPreviewSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [achiever?.image]);

  useEffect(() => {
    if (!promoter?.image) {
      setPromoterPreviewSrc("");
      return undefined;
    }
    if (typeof promoter.image === "string") {
      setPromoterPreviewSrc(promoter.image);
      return undefined;
    }
    const url = URL.createObjectURL(promoter.image);
    setPromoterPreviewSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [promoter?.image]);

  const [closeFilter, setCloseFilter] = useState(initial.closing);
  const isWelcome = selll?.Subtype === "WELCOME";
  const isTraining = selll?.type === "Training";
  const isClosing = selll?.Subtype === "CLOSING";

  const isAchievementB = selll?.type === "Achievements_B";
  const awards = useAchievementEntries(isAchievementB ? selll.id : null, selll?.achievementEntries);
  const selectedAward = isAchievementB && awards.rows.find(row =>
    achiever.awardTemplateId === selll.id && String(row.id) === achiever.awardId);
  const isAchievment = selll?.type === "Achievements";
  const isAnyversary = selll?.type === "Anniversary_Birthday";
  const isIncome = selll?.type === "Income";
  const isMeeting = selll?.type === "Meeting" || selll?.type === "General_Meeting";
  const isBonanza = isBonanzaFlowType(selll?.type);
  const livePreviewFormData = useMemo(
    () => ({
      tab,
      ...(selectedAward && { award: selectedAward, awardTemplateId: selll.id }),
      selectedDate: isTraining ? formatTrainingDateText(trainingDates) : "",
      achiever: {
        ...achiever,
        title: ACHIEVER_TITLE_OPTIONS.includes(achiever?.title)
          ? achiever.title
          : "Mr.",
        achieverName: `${ACHIEVER_TITLE_OPTIONS.includes(achiever?.title) ? achiever.title : "Mr."} ${achiever?.name || ""}`.trim(),
        image: achieverPreviewSrc || null,
      },
      promoter:
        tab === "self"
          ? {
              ...promoter,
              image: promoterPreviewSrc || null,
            }
          : null,
      bonanzaForWhom,
      bonanzaDays,
    }),
    [
      selectedAward, selll.id, tab,
      isTraining,
      trainingDates,
      achiever,
      achieverPreviewSrc,
      promoter,
      promoterPreviewSrc,
      bonanzaForWhom,
      bonanzaDays,
    ],
  );

  useEffect(() => {
    onPreview({
      form: livePreviewFormData, meeting: liveMeetingData, achievement: liveAchievementForm,
      income: liveIncomeFormData, closing: closeFilter, dates: trainingDates,
      contact: personal ? {...promoter, rankImage, image:promoterPreviewSrc} : initial.contact,
    });
  }, [livePreviewFormData, liveMeetingData, liveAchievementForm, liveIncomeFormData,
      closeFilter, trainingDates, personal, promoter, rankImage, promoterPreviewSrc, initial, onPreview]);

  const dates = isTraining && trainingDateInput && !trainingDates.includes(trainingDateInput)
    ? [...trainingDates,trainingDateInput].slice(0,4) : trainingDates;
  const selectedDate = isTraining ? formatTrainingDateText(dates) : "";
  const errors = requested ? detailErrors(selll, {
    form: {...livePreviewFormData, selectedDate},
    contact: promoter, meeting: liveMeetingData, income: liveIncomeFormData,
    achievement: liveAchievementForm,
  }, profileImage, showMobile) : {};
  const missing = Object.keys(errors).length;
  const revealFirstError = () => {
    const wrap = formScrollRef.current;
    const issue = wrap?.querySelector('[aria-invalid="true"],[data-field-error],p.text-danger');
    if (!issue || !wrap) return;
    const y = issue.getBoundingClientRect().top - wrap.getBoundingClientRect().top;
    if (y < 0 || y + issue.offsetHeight > wrap.clientHeight) wrap.scrollTop += y - 70;
  };
  useEffect(() => {
    if (!requested) return;
    const frame = requestAnimationFrame(revealFirstError);
    return () => cancelAnimationFrame(frame);
  }, [requested]);

  // The Close button always saves the draft. Real image data must survive
  // the cleanup of the preview URLs when the dialog unmounts.
  const saveDetails = async (closing) => {
    if (busy || open || removeBgProcessing.active) return;
    if (!closing && missing) {
      revealFirstError();
      return;
    }
    setBusy(true);
    try {
      const extra = await submitRef.current?.();
      const contact = {...promoter, rankImage, image: await toBase64(promoter.image)};
      const form = {
        ...livePreviewFormData,
        selectedDate,
        achiever: {...livePreviewFormData.achiever, image: await toBase64(achiever.image)},
        promoter: tab === "self" ? contact : null,
      };
      onApply({form, dates, closing:closeFilter, contact:personal ? contact : initial.contact,
        meeting:isMeeting ? extra : initial.meeting,
        income:isIncome ? extra : null, achievement:isAchievment ? extra : null});
    } catch {
      setMessage("Could not apply the details. Please try again.");
    } finally { setBusy(false); }
  };

  const addTrainingDate = () => {
    if (!trainingDateInput) return;
    if (trainingDates.includes(trainingDateInput)) return;
    setTrainingDates((prev) =>
      prev.length < 4 ? [...prev, trainingDateInput] : prev,
    );
    setTrainingDateInput("");
  };

  const removeTrainingDate = (value) => {
    setTrainingDates((prev) => prev.filter((date) => date !== value));
  };

  const title = personal ? "Your details" : isMeeting ? "Meeting details" : "Edit details";
  return (
    <div ref={dialogRef} className="poster-sheet" role="dialog" aria-modal="true" tabIndex={-1} aria-label={title}>
      <div className="poster-sheet-head">
        {personal || isMeeting ? <strong>{title}</strong> : (
          <div
            className="flex flex-1 gap-1 p-0.5 bg-muted/30 rounded-xl border border-border/50"
            data-guide="design-audience"
          >
            {[
              {
                key: "team",
                label: "For Team",
                icon: <Persons width={13} height={13} />,
              },
              {
                key: "self",
                label: "For Self",
                icon: <Person width={13} height={13} />,
              },
            ].map(({ key, label, icon }) => (
              <button
                key={key}
                aria-pressed={tab === key}
                type="button"
                onClick={() => {
                  setTab(key);
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-[10px] text-[12px] font-bold transition-all duration-200 ${
                  tab === key
                    ? "bg-accent text-white shadow-md shadow-accent/20"
                    : "text-muted-foreground"
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        )}
        <button type="button" onClick={() => saveDetails(true)} disabled={busy || open || removeBgProcessing.active}>Close</button>
      </div>
      {(message || missing > 0) && <p role="alert" className="poster-alert">
        {message || "Complete the highlighted fields to download."}
      </p>}
      <div ref={formScrollRef} className="poster-scroll space-y-2" onChange={()=>setMessage("")}>
        {personal ? (
          <div className="poster-profile-fields">
            <div className="min-w-0 space-y-2">
            <IconTextField label="Full name" placeholder="Your name" value={promoter.name || ""} maxLength={30}
              onChange={v=>{setPromoter(p=>({...p,name:sanitizeName(v)}));}} error={errors.promoterName}/>
            {thankYou && ranks.length > 0 ? (
              <label className="block text-xs font-semibold">Designation
                <select className="mt-1 block w-full rounded-xl border border-border p-3 bg-background text-sm"
                  data-empty={!promoter.role} value={promoter.role || ""} onChange={event=>{
                    setPromoter(p=>({...p,role:event.target.value}));
                  }}>
                  <option value="">Select rank</option>
                  {promoter.role && !ranks.some(r=>r.name === promoter.role) && <option>{promoter.role}</option>}
                  {ranks.map((row,i)=><option key={i} value={row.name}>{row.name}</option>)}
                </select>
                <InlineError message={errors.promoterRole}/>
              </label>
            ) : <IconTextField label="Designation" placeholder="Your designation" value={promoter.role || ""} maxLength={40}
              onChange={v=>{setPromoter(p=>({...p,role:sanitizeFormValue(v,40)}));}} error={errors.promoterRole}/>}
            {showMobile && <IconTextField label="Mobile" placeholder="10-digit number" type="tel" inputMode="tel"
              value={promoter.mobile || ""} maxLength={10}
              onChange={v=>{setPromoter(p=>({...p,mobile:sanitizePhone(v)}));}} error={errors.promoterMobile}/>}
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-xs font-semibold">Your photo</p>
              <ImageUploadWithBgRemove guideTarget="design-photo"
                onImageReady={image=>{setPromoter(p=>({...p,image}));}}
                setEditingImage={setEditingImage} setOnImageDone={setOnImageDone}
                setEnhanceEnabled={setEnhanceEnabled} onProcessingChange={setRemoveBgProcessing}
                currentImage={promoter.image || profileImage}
                trigger={<UploadZone label="Upload photo" hasError={!!errors.promoterImage}/>}
                setOpen={setOpen} open={open} type="form" editingType={editingType} setEditingType={setEditingType}/>
              <InlineError message={errors.promoterImage}/>
            </div>
          </div>
        ) : <>
        {/* Top upline selection is intentionally hidden here; saved profile uplines are used automatically by the design. */}

        {isMeeting ? (
          <MeetingForm initial={initial.meeting} submitRef={submitRef} errors={errors} onPreviewChange={setLiveMeetingData} />
        ) : null}

        {isMeeting ? null : (
          <div
            className="rounded-2xl border border-border bg-background p-4 space-y-4"
            data-guide="design-details"
          >
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded-full bg-accent flex-shrink-0" />
              <p className="text-[13px] font-bold text-foreground">
                Achiever Details
              </p>
            </div>

            <div className="flex w-full gap-2 justify-center items-center">
              <div
                className={
                  isAchievment
                    ? `flex flex-col w-[100%] gap-2 items-center`
                    : `flex flex-col w-[60%] gap-2 items-center`
                }
              >
                <div className="flex flex-row gap-2 w-full">
                  <div className="poster-title-field">
                    <select
                      aria-label="Title"
                      value={achiever.title ?? "Mr."}
                      onChange={(e) => {
                        const key = e.target.value;
                        setAchiever((p) => ({
                          ...p,
                          title: key,
                          achieverName: `${key} ${p.name || ""}`.trim(),
                        }));
                      }}
                      className="poster-title-select"
                      style={{ background: "var(--field-background)", color: "var(--field-foreground)" }}
                    >
                      {ACHIEVER_TITLE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt || "None"}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1 min-w-0">
                    <IconTextField
                      placeholder="Full Name"
                      icon={Person}
                      value={achiever.name || ""}
                      onChange={(v) => {
                        const sanitized = sanitizeName(v);
                        setAchiever((p) => ({
                          ...p,
                          name: sanitized,
                          achieverName:
                            `${p.title ?? "Mr."} ${sanitized}`.trim(),
                        }));
                      }}
                      error={errors.achieverName}
                      maxLength={30}
                    />
                  </div>
                </div>

                {isWelcome ? (
                  <div className="flex-1 w-full h-[36px]"></div>
                ) : null}
                <div className="flex-1 w-full">
                  <IconTextField
                    label="From team / City"
                    placeholder="City or Team Name"
                    icon={LocationArrow}
                    value={achiever.city || ""}
                    onChange={(v) => {
                      setAchiever((p) => ({
                        ...p,
                        city: sanitizeFormValue(v, 40),
                      }));
                    }}
                    error={errors.achieverCity}
                    maxLength={40}
                  />

                  {isTraining ? (
                    <div className="mt-3 space-y-3">
                      <p className="text-[11px] font-semibold text-foreground/60">
                        Training Dates (up to 4)
                        {errors.date && !trainingDates.length && <span data-field-error="" className="text-danger"> {errors.date}</span>}
                      </p>
                      <div className="space-y-2">
                        <div className="relative">
                          <input
                            type="date"
                            value={trainingDateInput}
                            onChange={(e) =>
                              setTrainingDateInput(e.target.value)
                            }
                            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-[12px] text-foreground"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={addTrainingDate}
                          disabled={
                            !trainingDateInput || trainingDates.length >= 4
                          }
                          className="w-full inline-flex justify-center items-center gap-2 rounded-xl bg-accent px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-accent-dark disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <span className="text-xs">+</span>
                          Add Date
                        </button>
                      </div>
                      {trainingDates.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {trainingDates.map((dateValue) => (
                            <div
                              key={dateValue}
                              className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/20 px-3 py-1 text-[11px] text-foreground"
                            >
                              {new Date(`${dateValue}T00:00:00`).getDate()},
                              {new Date(`${dateValue}T00:00:00`)
                                .toLocaleString("en-US", {
                                  month: "short",
                                })
                                .toUpperCase()}{" "}
                              {new Date(`${dateValue}T00:00:00`).getFullYear()}
                              <button
                                type="button"
                                onClick={() => removeTrainingDate(dateValue)}
                                className="ml-2 text-xs font-bold text-danger"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <div className="flex-1 w-full">
                  {isAchievementB || isAchievment ||
                  isWelcome ||
                  isAnyversary ||
                  isIncome ||
                  isBonanza ||
                  isTraining ? null : (
                    <IconTextField
                      label={
                        isClosing ? `Enter ${closeFilter} Amount` : "Amount (₹)"
                      }
                      placeholder="XXXX"
                      type={rankB ? "text" : "number"}
                      icon={CircleDollar}
                      value={achiever.amount || ""}
                      onChange={(v) => {
                        setAchiever((p) => ({
                          ...p,
                          amount: rankB ? v.replace(/[^0-9]/g, "").slice(0, 8) : sanitizeAmount(v),
                        }));
                      }}
                      error={errors.achieverAmount}
                      maxLength={rankB ? 18 : 7}
                      inputMode="numeric"
                    />
                  )}
                </div>
              </div>

              {isAchievment ? null : (
                <div className="w-[40%]">
                  <ImageUploadWithBgRemove
                    guideTarget="design-photo"
                    onImageReady={(img) => {
                      setAchiever((p) => ({ ...p, image: img }));
                    }}
                    setEditingImage={setEditingImage}
                    setOnImageDone={setOnImageDone}
                    setEnhanceEnabled={setEnhanceEnabled}
                    onProcessingChange={setRemoveBgProcessing}
                    currentImage={achiever.image}
                    trigger={
                      <UploadZone
                        label="Upload achiever photo"
                        hasError={!!errors.achieverImage}
                      />
                    }
                    setOpen={setOpen}
                    open={open}
                    type="form"
                    editingType={editingType}
                    setEditingType={setEditingType}
                  />
                  <InlineError message={errors.achieverImage} />
                </div>
              )}
            </div>

            {isAchievementB && (
              <div className="mt-3">
                <AchievementFilter rows={awards.rows} selected={selectedAward} loading={awards.loading}
                  onApply={awardId => {
                    setAchiever(previous => ({ ...previous, awardId, awardTemplateId: selll.id }));
                    
                  }} />
                {awards.error && <button type="button" onClick={awards.retry}>Retry loading achievements</button>}
                <InlineError message={errors.award} />
              </div>
            )}

            {isClosing && (
              <div>
                <Select
                  placeholder="Select"
                  selectedKey={closeFilter}
                  onSelectionChange={(k) => setCloseFilter(k)}
                  className="w-full text-xs"
                >
                  <Label className="text-xs text-accent/70 font-medium">
                    Filter
                  </Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover className="poster-form-options">
                    <ListBox>
                      {["SP", "BV", "SI", "PV"].map((k) => (
                        <ListBox.Item key={k} id={k} textValue={k}>
                          {k}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
              </div>
            )}
          </div>
        )}
        {isIncome ? (
          <IncomeForm
            initial={initial.income} submitRef={submitRef} errors={errors}
            onPreviewChange={setLiveIncomeFormData}
          />
        ) : null}
        {/* ── Bonanza: Days + For Whom ── */}
        {isBonanza && (
          <div className="rounded-2xl border border-border bg-background p-4 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded-full bg-accent flex-shrink-0" />
              <p className="text-[13px] font-bold text-foreground">
                {selll?.type === "Domestic_Trip"
                  ? "Domestic Trip Details"
                  : "Bonanza Details"}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-foreground/60 mb-2">
                Days
              </p>
              <div className="poster-options grid grid-cols-2 gap-2">
                {[
                  "None",
                  "1 Night/2 Day",
                  "2 Night/3 Day",
                  "3 Night/4 Day",
                ].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      
                      setBonanzaDays(opt);
                    }}
                    className={`px-3 py-2 rounded-xl text-[10px] font-semibold border transition-all active:scale-95 ${
                      bonanzaDays === opt
                        ? "bg-accent text-white border-accent shadow-sm shadow-accent/20"
                        : "bg-muted/30 text-foreground border-border"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-foreground/60 mb-2">
                For Whom
              </p>
              <div className="poster-options flex gap-2">
                {["SELF", "FAMILY"].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      
                      setBonanzaForWhom(opt);
                    }}
                    className={`flex-1 py-2.5 rounded-xl text-[13px] font-bold border transition-all active:scale-95 ${
                      bonanzaForWhom === opt
                        ? "bg-accent text-white border-accent shadow-sm shadow-accent/20"
                        : "bg-muted/30 text-foreground border-border"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {isAchievment ? (
          <div className="rounded-2xl border border-border bg-background p-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-4 rounded-full bg-accent flex-shrink-0" />
              <p className="text-[13px] font-bold text-foreground">
                Achievement Details
              </p>
            </div>
            <AchievementForm
              editingType={editingType}
              setEditingType={setEditingType}
              initial={initial.achievement} submitRef={submitRef} errors={errors}
              onPreviewChange={setLiveAchievementForm}
            />
          </div>
        ) : null}

        {!isMeeting && tab === "self" ? (
          <div className="rounded-2xl border border-border bg-background p-4 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded-full bg-accent flex-shrink-0" />
              <p className="text-[13px] font-bold text-foreground">
                Promoter Details
              </p>
            </div>

            <IconTextField
              label="Name"
              placeholder="Promoter full name"
              icon={PersonPlus}
              value={promoter.name || ""}
              onChange={(v) => {
                setPromoter((p) => ({ ...p, name: sanitizeName(v) }));
              }}
              error={errors.promoterName}
              maxLength={30}
            />

            <div>
              {ranks.length ? <Select
                placeholder="Select role"
                isInvalid={!!errors.promoterRole}
                selectedKey={promoter.role || null}
                onSelectionChange={(key) => {
                  setPromoter((p) => ({ ...p, role: key }));
                }}
                className="w-full text-xs"
              >
                <Label className="text-xs text-accent/70 font-medium">
                  Role
                </Label>
                <Select.Trigger>
                  <Select.Value style={{ fontSize: 12 }} />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover className="poster-form-options">
                  <ListBox>
                    {ranks.map((p) => (
                      <ListBox.Item
                        key={p.profilename}
                        id={p.profilename}
                        textValue={p.profilename}
                        style={{ fontSize: 12 }}
                      >
                        {p.profilename}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select> : <IconTextField label="Role" placeholder="Your designation" value={promoter.role || ""}
                onChange={v=>{setPromoter(p=>({...p,role:sanitizeFormValue(v,40)}));}}/>}
              <InlineError message={errors.promoterRole} />
            </div>

            <IconTextField
              label="Mobile"
              placeholder="10-digit mobile number"
              type="tel"
              inputMode="tel"
              icon={Handset}
              value={promoter.mobile || ""}
              onChange={(v) => {
                setPromoter((p) => ({ ...p, mobile: sanitizePhone(v) }));
              }}
              error={errors.promoterMobile}
              maxLength={10}
            />

            <div>
              <p className="text-[11px] font-semibold text-foreground/60 mb-2">
                Promoter Photo
              </p>
              <ImageUploadWithBgRemove
                guideTarget="design-photo"
                onImageReady={(img) => {
                  setPromoter((p) => ({ ...p, image: img }));
                }}
                setEditingImage={setEditingImage}
                setOnImageDone={setOnImageDone}
                setEnhanceEnabled={setEnhanceEnabled}
                onProcessingChange={setRemoveBgProcessing}
                currentImage={promoter.image}
                trigger={
                  <UploadZone
                    label="Upload promoter photo"
                    hasError={!!errors.promoterImage}
                  />
                }
                setOpen={setOpen}
                open={open}
              />
              <InlineError message={errors.promoterImage} />
            </div>
          </div>
        ) : null}
        </>}
      </div>
      <div className="poster-actions">
        <button type="button" data-guide="design-submit" onClick={() => saveDetails(false)}
          disabled={busy || open || removeBgProcessing.active} aria-busy={busy}>
          {busy ? "Applying…" : "Apply details"}
        </button>
      </div>

      {open && editingImage ? (
        <div className="fixed inset-0 z-[99998] h-[100dvh] w-full overflow-hidden bg-[#181818]">
          <ImageEditorCanvas
            src={editingImage}
            onDone={(blob) => {
              const shouldClose = onImageDone?.(blob) !== false;
              if (shouldClose) setEditingImage(null);
              return shouldClose;
            }}
            onCancel={() => setEditingImage(null)}
            setOpen={setOpen}
            enableEnhance={enhanceEnabled}
          />
        </div>
      ) : null}

      {removeBgProcessing.active ? (
        <RemoveBgLoadingOverlay
          previewUrl={removeBgProcessing.previewUrl}
          progressMessage={removeBgProcessing.progressMessage}
          progressPct={removeBgProcessing.progressPct}
          onCancel={removeBgProcessing.onCancel}
        />
      ) : null}
    </div>
  );
}
