import TemplatePreview from "../../../components/TemplatePreview";
import PremiumTemplateBadge from "../../../components/PremiumTemplateBadge";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { Festival_template } from "./Services/Festival_template";
import { useGeneralData } from "../../.././Context/GeneralContext";
import { useNavigate } from "react-router";
import { Skeleton } from "@heroui/react";
import { Calendar } from "@gravity-ui/icons";
import { hasMlmProfileInStorage } from "../../../utils/companyStorage";
import { rememberEditorBackTarget } from "../../../utils/editorNavigation";
import { useSelectedCompany } from "../../../Context/SelectedCompanyContext";
import { storeEditorTemplateSeed } from "../../../utils/editorTemplateSelection";
import SingleLineScrollLabel from "../../../components/SingleLineScrollLabel";

const HOME_FESTIVAL_DAYS = 6; // today + next 5 days

export default function Festival() {
  const sliderRef = useRef(null);
  const dateSliderRef = useRef(null);
  const cardGroupRefs = useRef({});
  const loadedDateRef = useRef(new Set());
  const requestedDate = useRef(null);

  const dates = useMemo(() => generateDates(), []);
  const homeDates = useMemo(() => dates.slice(0, HOME_FESTIVAL_DAYS), [dates]);

  const [selectedDate, setSelectedDate] = useState(dates[0].iso);
  const [allFestivalData, setAllFestivalData] = useState({});
  const [loadingDates, setLoadingDates] = useState({});
  const [initialLoading, setInitialLoading] = useState(true);

  const { setSelType, cachedFestivalData, setCachedFestivalData } =
    useGeneralData();
  const navigate = useNavigate();
  const { selectedCompany } = useSelectedCompany();

  const mounted = useRef(false);
  const requests = useRef(new Map());
  const [failedDates, setFailedDates] = useState({});
  const ensureDateLoaded = useCallback((iso, initial = false) => {
    if (!iso || loadedDateRef.current.has(iso)) return Promise.resolve();
    const pending = requests.current.get(iso);
    if (pending) return pending;
    setLoadingDates(prev => ({ ...prev, [iso]: true }));
    setFailedDates(prev => ({ ...prev, [iso]: false }));
    const todayIso = dates[0].iso;
    const request = (async () => {
      try {
        const cached = cachedFestivalData[iso];
        const data = !initial && Array.isArray(cached)
          ? cached
          : await Festival_template(iso, { bypassEmptyCache: iso === todayIso, reportFailure: true });
        if (!mounted.current) return;
        loadedDateRef.current.add(iso);
        const nextData = { [iso]: data };
        setCachedFestivalData((prev) => ({ ...prev, ...nextData }));
        setAllFestivalData((prev) => ({ ...prev, ...nextData }));
      } catch {
        if (mounted.current) setFailedDates(prev => ({ ...prev, [iso]: true }));
      } finally {
        if (mounted.current) {
          setLoadingDates(prev => ({ ...prev, [iso]: false }));
          if (iso === dates[0].iso) setInitialLoading(false);
        }
      }
    })();
    requests.current.set(iso, request);
    request.finally(() => requests.current.delete(iso));
    return request;
  }, [cachedFestivalData, dates, setCachedFestivalData]);

  // Start today first. Publish dates independently so a slow later response
  // cannot keep today's cards hidden or reset a newer date selection.
  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    void Promise.allSettled(homeDates.map(day => ensureDateLoaded(day.iso, true))).then(() => {
      if (!cancelled) setInitialLoading(false);
    });
    return () => { cancelled = true; mounted.current = false; };
    // One home window per mount. Subsequent cache writes must not refetch it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollCardsToDate = useCallback((iso) => {
    const el = cardGroupRefs.current[iso];
    if (el && sliderRef.current) {
      sliderRef.current.scrollTo({
        left: Math.max(0, el.offsetLeft - 16),
        behavior: "smooth",
      });
    }
  }, []);

  // First six dates are already fetched automatically. Any later date is
  // fetched only when the user taps its date chip.
  const handleDateSelect = (iso) => {
    requestedDate.current = iso;
    setInitialLoading(false);
    setSelectedDate(iso);

    if (loadedDateRef.current.has(iso)) {
      scrollCardsToDate(iso);
    } else {
      void ensureDateLoaded(iso).then(() => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (mounted.current && requestedDate.current === iso) scrollCardsToDate(iso);
        }));
      });
    }

    const dateChip = dateSliderRef.current?.querySelector(`[data-iso="${iso}"]`);
    if (dateChip) {
      dateChip.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  };

  const handleCardScroll = useCallback(() => {
    if (!sliderRef.current) return;
    const containerLeft = sliderRef.current.getBoundingClientRect().left;

    for (const date of dates.map((d) => d.iso)) {
      const el = cardGroupRefs.current[date];
      if (!el) continue;
      const elLeft = el.getBoundingClientRect().left - containerLeft;
      if (elLeft >= -10) {
        if (selectedDate !== date) {
          setSelectedDate(date);
          const dateChip = dateSliderRef.current?.querySelector(`[data-iso="${date}"]`);
          dateChip?.scrollIntoView({
            behavior: "smooth",
            inline: "center",
            block: "nearest",
          });
        }
        break;
      }
    }
  }, [dates, selectedDate]);

  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return;
    el.addEventListener("scroll", handleCardScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleCardScroll);
  }, [handleCardScroll]);

  const handleImagePress = (item) => {
    const graphics = Array.isArray(item?.GraphicsLink)
      ? item.GraphicsLink.filter(Boolean)
      : [];
    const firstGraphic =
      graphics.find((graphic) => !graphic?.backgroundVideoUrl) ||
      graphics[0] ||
      null;

    const templateForSeed = {
      ...item,
      MainType: item?.MainType || "General",
      SelectType: item?.type || "Festival",
      type: item?.type || "Festival",
    };
    const seed = firstGraphic
      ? storeEditorTemplateSeed({
          template: templateForSeed,
          selectedGraphic: firstGraphic,
          companyId: selectedCompany?.id || "",
          maxItems: 20,
        })
      : null;

    const selttype = {
      id: item.id,
      MainType: item?.MainType || "General",
      type: item.type || "Festival",
      serial: item.serial,
      ShowCaseForm: item.ShowCaseForm,
      Subtype: item.Subtype || "",
      selectedGraphicKey: seed?.selectedGraphicKey || "",
    };

    setSelType(selttype);
    localStorage.setItem("selType", JSON.stringify(selttype));

    if (hasMlmProfileInStorage()) {
      rememberEditorBackTarget("/", selttype);
      navigate("/editor", { state: { editorBackTarget: "/" } });
    } else {
      navigate("/mlmprofile");
    }
  };

  const visibleDates = dates.filter((d) => {
    const cards = allFestivalData[d.iso];
    return loadingDates[d.iso] || (Array.isArray(cards) && cards.length > 0);
  });

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center gap-2 px-1">
        <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent">
          <Calendar className="w-5 h-5" />
        </div>
        <h3 className="text-lg font-display font-bold text-foreground">
          Festival Calendar
        </h3>
      </div>

      <div
        ref={dateSliderRef}
        className="flex hide-scrollbar gap-3 overflow-x-auto w-full pt-2 pb-2 px-1 snap-x"
      >
        {dates.map((d) => {
          const isSelected = selectedDate === d.iso;
          const hasData = allFestivalData[d.iso]?.length > 0;
          return (
            <button
              key={d.iso}
              data-iso={d.iso}
              onClick={() => handleDateSelect(d.iso)}
              className={`relative flex h-[50px] w-[50px] min-w-[50px] flex-col items-center justify-center rounded-[7px] transition-all duration-300 snap-center shrink-0 border ${
                isSelected
                  ? "bg-accent text-white shadow-md border-transparent scale-105"
                  : "bg-white dark:bg-black/20 text-foreground border-border hover:border-accent/50 hover:bg-accent/5"
              }`}
            >
              <span
                className={`text-[9px] font-semibold uppercase tracking-wider mb-0.5 ${isSelected ? "text-white/80" : "text-muted-foreground"}`}
              >
                {d.monthShort}
              </span>
              <span
                className={`text-xl font-display font-bold leading-none ${isSelected ? "text-white" : ""}`}
              >
                {d.day}
              </span>
              {hasData && (
                <span
                  className={`absolute bottom-1.5 w-1 h-1 rounded-full ${isSelected ? "bg-white/70" : "bg-accent"}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {failedDates[selectedDate] && (
        <button type="button" className="min-h-[44px] px-3 text-sm text-accent" onClick={() => handleDateSelect(selectedDate)}>
          Couldn’t load this date. Retry
        </button>
      )}
      {initialLoading ? (
        <div className="flex gap-3 overflow-x-hidden px-1 pb-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="w-[118px] shrink-0 overflow-hidden rounded-[15px] border border-border bg-white shadow-[0_4px_14px_rgba(28,54,92,0.08)] dark:bg-[#111827]"
            >
              <div className="aspect-square w-full overflow-hidden bg-muted/40">
                <Skeleton className="h-full w-full" />
              </div>
              <div className="px-2.5 py-2.5">
                <div className="h-3 w-3/4 rounded bg-muted animate-pulse mx-auto" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleDates.length > 0 ? (
        <div
          ref={sliderRef}
          className="flex gap-3 overflow-x-auto scroll-smooth snap-x snap-mandatory hide-scrollbar px-1 pb-2"
        >
          {visibleDates.map((d) => {
            const cards = allFestivalData[d.iso] || [];
            const isLoading = loadingDates[d.iso];

            return (
              <div
                key={d.iso}
                ref={(el) => {
                  cardGroupRefs.current[d.iso] = el;
                }}
                className="flex shrink-0 gap-3"
              >
                {isLoading
                  ? [1, 2].map((i) => (
                      <div
                        key={i}
                        className="w-[118px] shrink-0 snap-start overflow-hidden rounded-[15px] border border-border bg-white shadow-[0_4px_14px_rgba(28,54,92,0.08)] dark:bg-[#111827]"
                      >
                        <div className="aspect-square w-full overflow-hidden bg-muted/40">
                          <Skeleton className="h-full w-full" />
                        </div>
                        <div className="px-2.5 py-2.5">
                          <div className="h-3 w-3/4 rounded bg-muted animate-pulse mx-auto" />
                        </div>
                      </div>
                    ))
                  : cards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleImagePress(card)}
                        className="w-[118px] shrink-0 snap-start overflow-hidden rounded-[15px] border border-[#E4EAF3] bg-white text-center shadow-[0_4px_14px_rgba(28,54,92,0.08)] transition-transform duration-150 active:scale-[0.985] dark:border-[#263146] dark:bg-[#111827]"
                      >
                        <div className="relative aspect-square w-full overflow-hidden bg-muted/40">
                          <TemplatePreview
                            src={card.image}
                            alt={card.Subtype || "festival template"}
                            className="h-full w-full object-cover"
                            loading="lazy"
                            decoding="async"
                          />
                          <PremiumTemplateBadge template={card} />
                          <div className="absolute bottom-1.5 right-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-[7px] bg-accent/90 px-1.5 backdrop-blur-sm">
                            <span className="text-[10px] font-bold leading-none text-white">
                              {d.day}
                            </span>
                          </div>
                        </div>
                        <div className="px-2.5 py-2.5">
                          <SingleLineScrollLabel
                            label={card.Subtype || "Festival"}
                            className="text-[10px] font-semibold leading-[13px] text-[#20283A] dark:text-[#E4EAF4]"
                          />
                        </div>
                      </button>
                    ))}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function getLocalIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function generateDates() {
  const dates = [];
  const base = new Date();
  base.setHours(12, 0, 0, 0);

  for (let i = 0; i < 17; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    dates.push({
      iso: getLocalIsoDate(d),
      day: d.getDate(),
      month: d.toLocaleString("default", { month: "long" }),
      monthShort: d.toLocaleString("default", { month: "short" }),
    });
  }
  return dates;
}
