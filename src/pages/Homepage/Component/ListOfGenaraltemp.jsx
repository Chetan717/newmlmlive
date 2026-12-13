import TemplatePreview from "../../../components/TemplatePreview";
import PremiumTemplateBadge from "../../../components/PremiumTemplateBadge";
import { isPremiumTemplate } from "../../../utils/templatePremium.js";
import React, { useState, useEffect, useCallback, useMemo, memo } from "react";
import { useGeneralData } from "../../../Context/GeneralContext";
import { useNavigate } from "react-router";
import { ArrowUpRight } from "@gravity-ui/icons";
import {
  Award,
  Banknote,
  Cake,
  Dumbbell,
  Gift,
  Handshake,
  Heart,
  ImageIcon,
  Lightbulb,
  Medal,
  Monitor,
  PackageOpen,
  Plane,
  Quote,
  Sparkles,
  Sunrise,
  Trophy,
  Users,
} from "lucide-react";
import { markImageSeen, seenImages } from "./templateCacheUtils";
import AppPopup from "../../../components/AppPopup";
import { isNewSubtype } from "../../../utils/subtypeAddedAt";
import { hasMlmProfileInStorage } from "../../../utils/companyStorage";
import { useSelectedCompany } from "../../../Context/SelectedCompanyContext";
import { rememberTile } from "../../../utils/designFlow";
import { getTemplateTypeDisplayName } from "./homeTemplatePresentation";
import {
  EVERYDAY_MOMENT_ENTRIES,
  isEverydayMomentType,
} from "../../../utils/everydayMoments";
import { buildEverydayMomentsAllTemplatesPath } from "../../../utils/allTemplatesNavigation";

const profileCreate = "/prcrete.webp";

const ImageWithSkeleton = React.memo(({ src, alt, className }) => {
  const alreadySeen = seenImages.has(src);
  const [loaded, setLoaded] = useState(alreadySeen);
  return (
    // bg-muted/50 persists so there is never a white blank — not even when
    // the browser is pulling an already-seen image out of disk cache.
    <div className="relative w-full h-full bg-muted/50">
      {src && !loaded && (
        <div className="absolute inset-0 bg-muted/50 rounded-xl overflow-hidden">
          <div className="absolute inset-0 shimmer-bar" />
        </div>
      )}
      <TemplatePreview
        src={src}
        alt={alt}
        className={`${className} ${loaded ? "opacity-100" : "opacity-0"}`}
        style={loaded ? undefined : { transition: "opacity 0.15s" }}
        loading="lazy"
        decoding="async"
        onUnavailable={() => setLoaded(true)}
        onLoad={() => {
          markImageSeen(src);
          setLoaded(true);
        }}
      />
    </div>
  );
});

function CreateProfileModal({ onConfirm, onDismiss }) {
  return (
    <div
      className="fixed inset-0 z-70 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onDismiss}
    >
      <div
        className="bg-[#d4e4f8] w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl border border-border shadow-2xl p-6 pb-10 sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={profileCreate}
          alt="create profile"
          className={` rounded-xl`}
          decoding="auto"
        />
        <button
          onClick={onConfirm}
          className="w-full py-3.5 mt-5 rounded-2xl text-white font-bold text-[14px] shadow-lg shadow-accent/20 "
          style={{
            background:
              "linear-gradient(135deg,#2F80EA 0%,#236FDE 48%,#1454C5 100%)",
          }}
        >
          Create Profile →
        </button>
        <button
          onClick={onDismiss}
          className="w-full py-2 mt-2 text-[12px] font-medium text-muted-foreground text-center"
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}

const TEMPLATE_SECTION_ICON_BY_TYPE = {
  Today_Trending: Sparkles,
  Product: PackageOpen,
  Motivational: Lightbulb,
  Rank_Promotion: Trophy,
  Rank_Promotion_B: Medal,
  Bonanza: Gift,
  Bonanza_Premium: Gift,
  Domestic_Trip: Plane,
  Welcome_Closing: Handshake,
  Training: Monitor,
  Meeting: Users,
  General_Meeting: Users,
  Achievements: Award,
  Anniversary_Birthday: Cake,
  Income: Banknote,
  ThankYou_Banner_B: Heart,
  ThankYou_Birthday_Anniversary: Heart,
  Capping: Trophy,
  Good_Morning: Sunrise,
  Sport: Dumbbell,
  Daily_Life: Sparkles,
  Greeting_Wishes: Heart,
  Health_Tips: Heart,
  Devotional_Spiritual: Sparkles,
  Leader_Quotes: Quote,
};

function TemplateSectionHeading({ type, label }) {
  const Icon = TEMPLATE_SECTION_ICON_BY_TYPE[type] || Sparkles;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
        <Icon className="h-5 w-5" strokeWidth={1.8} />
      </span>
      <h2
        className="min-w-0 flex-1 truncate text-lg font-display font-bold text-foreground"
        title={label}
      >
        {label}
      </h2>
    </div>
  );
}

function AutoScrollCardLabel({ label }) {
  const viewportRef = React.useRef(null);
  const measureRef = React.useRef(null);
  const [shouldScroll, setShouldScroll] = useState(false);

  useEffect(() => {
    const measure = () => {
      const viewport = viewportRef.current;
      const text = measureRef.current;
      if (!viewport || !text) return;
      setShouldScroll(text.scrollWidth > viewport.clientWidth + 1);
    };

    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }

    const observer = new ResizeObserver(measure);
    if (viewportRef.current) observer.observe(viewportRef.current);
    if (measureRef.current) observer.observe(measureRef.current);
    return () => observer.disconnect();
  }, [label]);

  return (
    <div
      ref={viewportRef}
      className="relative w-full overflow-hidden whitespace-nowrap text-[9px] font-semibold leading-none text-[#20283A] dark:text-[#E4EAF4]"
      title={label}
    >
      <span
        ref={measureRef}
        className="pointer-events-none absolute left-0 top-0 w-max whitespace-nowrap opacity-0"
        aria-hidden="true"
      >
        {label}
      </span>
      {shouldScroll ? (
        <span className="template-card-news-ticker inline-flex w-max items-center whitespace-nowrap">
          <span className="shrink-0 pr-5">{label}</span>
          <span className="shrink-0 pr-5" aria-hidden="true">
            {label}
          </span>
        </span>
      ) : (
        <span className="block truncate text-center">{label}</span>
      )}
    </div>
  );
}

const SkeletonCard = React.memo(() => (
  <div className="rounded-2xl overflow-hidden bg-muted aspect-square w-full relative border border-border">
    <div className="absolute inset-0 shimmer-bar" />
  </div>
));

const CheckIcon = ({ size = "sm" }) => {
  const dim = size === "sm" ? "w-5 h-5" : "w-6 h-6";
  const icon = size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5";
  return (
    <div
      className={`absolute top-2 right-2 ${dim} bg-accent rounded-full flex items-center justify-center shadow-md`}
    >
      <svg
        className={`${icon} text-white`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={3}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    </div>
  );
};

const NewBadge = ({ lower = false }) => (
  <div className={`absolute ${lower ? "bottom-2" : "top-2"} left-2 z-10 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-accent shadow-md pointer-events-none`}>
    <span className="relative flex h-1.5 w-1.5 shrink-0">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-70" />
      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" />
    </span>
    <span className="text-[8px] font-bold text-white uppercase tracking-wide leading-none">
      New
    </span>
  </div>
);

function ListOfGenaraltemp({ templates, loading, searchQuery, companyName }) {
  const { selectedCompany } = useSelectedCompany();
  const [selectedTemp, setSelectedTemp] = useState(null);
  const [profileModalPending, setProfileModalPending] = useState(null);
  const navigate = useNavigate();
  const { selType: contextSelType, setSelType } = useGeneralData();

  const selType = useMemo(() => {
    if (contextSelType?.type) {
      return contextSelType;
    }
    try {
      const stored = localStorage.getItem("selType");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }, [contextSelType]);

  // Sync selType to localStorage as a side-effect, not inside useMemo
  useEffect(() => {
    if (contextSelType?.type) {
      try {
        localStorage.setItem("selType", JSON.stringify(contextSelType));
      } catch {}
    }
  }, [contextSelType]);

  const handleViewAll = useCallback(
    (group) => {
      const selttype = {
        MainType:
          group?.templates?.[0]?.MainType || group?.MainType || "General",
        type: group.type,
        id: group.templates?.[0]?.id,
        serial: group.templates?.[0]?.serial,
        ShowCaseForm: group.templates?.[0]?.ShowCaseForm,
        Subtype: group.templates?.[0]?.Subtype,
      };
      setSelType(selttype);
      navigate("/alltemp");
    },
    [navigate, setSelType],
  );

  const lastCard = React.useRef(null);
  const handleImagePress = useCallback(
    (item, { includeAllSubtypes = false } = {}) => {
      const now = performance.now();
      if (lastCard.current?.item === item && now - lastCard.current.time < 350) return;
      lastCard.current = { item, time: now };
      setSelectedTemp(item);
      const selttype = {
        MainType: item.MainType,
        ...(Array.isArray(item.achievementEntries) ? { achievementEntries: item.achievementEntries } : {}),
        id: item.id,
        type: item.type,
        serial: item.serial,
        ShowCaseForm: item.ShowCaseForm,
        Subtype: includeAllSubtypes ? "" : item.Subtype,
      };
      setSelType(selttype);
      localStorage.setItem("selType", JSON.stringify(selttype));
      rememberTile(item, selttype, selectedCompany?.id);

      if (hasMlmProfileInStorage()) navigate("/mlmform");
      else setProfileModalPending(selttype);
    },
    [selectedCompany?.id, navigate, setSelType],
  );

  if (loading && (!templates || templates.length === 0)) {
    return (
      <div role="status" className="pb-4">
        <span className="sr-only">Loading templates…</span>
        {[0, 1].map(row => (
          <div key={row} aria-hidden="true" className="mb-5 motion-safe:animate-pulse">
            <div className="mb-3 h-5 w-32 rounded bg-muted" />
            <div className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map(slot => <div key={slot} className="aspect-square rounded-xl bg-muted" />)}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const renderViewAllButton = (group) => (
    <button
      onClick={() => handleViewAll(group)}
      className="flex h-8 min-w-[78px] shrink-0 min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-full bg-accent/10 px-3 text-xs font-bold text-accent dark:bg-white/10 dark:text-white"
    >
      View All
      <ArrowUpRight className="h-3 w-3 shrink-0" />
    </button>
  );

  const renderGroupTemplates = (group, displayName) => {
    const isCapping = group?.type === "Capping";
    const isTrending = group?.type === "Today_Trending";
    const items = isCapping
      ? (group.templates || []).slice(0, 1)
      : group.templates || [];
    const fillRow = items.length <= 2;
    const isWideCard = items.length === 1;

    return (
      <div className="-mx-1.5 overflow-x-auto scroll-smooth snap-x snap-mandatory px-1.5 pb-2 hide-scrollbar scroll-gpu md:-mx-3 md:px-3">
        <div
          className={
            fillRow
              ? `grid w-full min-w-0 gap-3 ${isWideCard ? "grid-cols-1" : "grid-cols-2"}`
              : "flex w-max min-w-full gap-3 pr-1.5"
          }
        >
          {items.map((item) => {
            const cardLabel = item?.Subtype || displayName;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleImagePress(item)}
                className={`${fillRow ? "w-full min-w-0" : "w-[118px]"} 
                  shrink-0 snap-start overflow-hidden rounded-[15px] border bg-white text-center shadow-[0_4px_14px_rgba(28,54,92,0.08)] transition-transform duration-150 active:scale-[0.985] dark:bg-[#111827] ${
                    selectedTemp?.id === item?.id
                      ? "border-[#2F80EA] ring-2 ring-[#2F80EA]/20"
                      : "border-[#E4EAF3] dark:border-[#263146]"
                  }`}
              >
                <div
                  className={`relative w-full overflow-hidden bg-[#EAF1FB] dark:bg-[#172235] ${
                    isWideCard ? "aspect-[14/7]" : "aspect-square"
                  }`}
                >
                  {item?.image ? (
                    <ImageWithSkeleton
                      src={isTrending ? item?.ShowCaseForm : item.image}
                      // src={item.image}
                      className={`${
                        isWideCard
                          ? "h-full w-full object-cover"
                          : "h-full w-full object-cover"
                      }`}
                      alt={cardLabel}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#8ABAF2] dark:text-[#5F86B4]">
                      <ImageIcon className="h-4 w-4" strokeWidth={1.6} />
                    </div>
                  )}
                  <PremiumTemplateBadge template={item} />
                  {isNewSubtype(item) ? <NewBadge lower={isPremiumTemplate(item)} /> : null}
                </div>

                <div
                  className={`flex items-center ${isWideCard ? "h-[30px] px-3" : "h-[27px] px-2"}`}
                >
                  <AutoScrollCardLabel label={cardLabel} />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const visibleGroups = (Array.isArray(templates) ? templates : []).filter(
    (group) => Array.isArray(group?.templates) && group.templates.length > 0,
  );

  const everydayMomentCards = EVERYDAY_MOMENT_ENTRIES.map((entry) => {
    const group = visibleGroups.find(
      (candidate) => candidate?.type === entry.type,
    );
    const item = group?.templates?.[0] || null;
    const label =
      !searchQuery && entry.type === "Greeting_Wishes" ? "Good Night" : entry.label;
    return item ? { ...entry, label, group, item } : null;
  }).filter(Boolean);

  const regularGroups = visibleGroups.filter(
    (group) => !isEverydayMomentType(group?.type),
  );
  const noResults = Boolean(
    searchQuery &&
    regularGroups.length === 0 &&
    everydayMomentCards.length === 0,
  );

  return (
    <div className="flex w-full flex-col pb-[14px]">
      <AppPopup
        onTemplateSelect={handleImagePress}
        blocked={Boolean(profileModalPending)}
      />
      <style>{`
        @keyframes templateCardNewsTicker {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .template-card-news-ticker {
          animation: templateCardNewsTicker 6s linear infinite;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .template-card-news-ticker { animation: none; }
        }
      `}</style>
      {noResults ? (
        <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF1FB] text-[#8ABAF2] dark:bg-[#172235] dark:text-[#5F86B4]">
            <ImageIcon className="h-5 w-5" strokeWidth={1.6} />
          </div>
          <p className="text-[13px] font-semibold text-[#1C2433] dark:text-white">
            No templates found
          </p>
          <p className="mt-1 text-[10px] text-[#8A94A8] dark:text-[#8F9AAE]">
            Try a different keyword
          </p>
        </div>
      ) : (
        <div className="space-y-[18px]">
          {regularGroups.map((group) => {
            const displayName = getTemplateTypeDisplayName(group.type);
            return (
              <section key={group.type} className="min-w-0">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <TemplateSectionHeading
                    type={group.type}
                    label={
                      displayName === "Today Trending"
                        ? "Company Trending"
                        : displayName === "Training"
                          ? "Seat Booking"
                          : displayName
                    }
                  />
                  {renderViewAllButton(group)}
                </div>
                {renderGroupTemplates(group, displayName)}
              </section>
            );
          })}

          {everydayMomentCards.length > 0 && (
            <section className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                    <Sparkles className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <h2 className="truncate text-lg font-display font-bold text-foreground">
                    Everyday Moments
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    navigate(buildEverydayMomentsAllTemplatesPath())
                  }
                  className="flex h-8 min-w-[78px] shrink-0 min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-full bg-[#E8F5FD] px-3 text-[11px] font-semibold text-[#2F80EA] dark:bg-[#17314A] dark:text-[#74C8FF]"
                >
                  View All
                  <ArrowUpRight className="h-3 w-3 shrink-0" />
                </button>
              </div>

              <div className="px-0.5 pb-2">
                <div className="grid grid-cols-3 gap-3">
                  {everydayMomentCards.map(({ type, label, item }) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleImagePress(item)}
                      className={`w-full min-w-0 overflow-hidden rounded-[15px] border bg-white text-center shadow-[0_4px_14px_rgba(28,54,92,0.08)] transition-transform duration-150 active:scale-[0.985] dark:bg-[#111827] ${
                        selectedTemp?.id === item?.id
                          ? "border-[#2F80EA] ring-2 ring-[#2F80EA]/20"
                          : "border-[#E4EAF3] dark:border-[#263146]"
                      }`}
                      aria-label={label}
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-[#EAF1FB] dark:bg-[#172235]">
                        {item?.image ? (
                          <ImageWithSkeleton
                            src={item.image}
                            className="h-full w-full object-cover"
                            alt={label}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#8ABAF2] dark:text-[#5F86B4]">
                            <ImageIcon className="h-4 w-4" strokeWidth={1.6} />
                          </div>
                        )}
                        <PremiumTemplateBadge template={item} />
                        {isNewSubtype(item) ? <NewBadge lower={isPremiumTemplate(item)} /> : null}
                      </div>
                      <div className="flex h-[27px] items-center px-2">
                        <AutoScrollCardLabel label={label} />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {profileModalPending && (
        <CreateProfileModal
          onConfirm={() => {
            setProfileModalPending(null);
            navigate("/mlmprofile");
          }}
          onDismiss={() => setProfileModalPending(null)}
        />
      )}

      {loading && templates?.length > 0 && (
        <div className="flex justify-center py-4">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#DCE4EF] border-t-[#2F80EA] dark:border-t-[#70AFFF]" />
        </div>
      )}
    </div>
  );
}

export default ListOfGenaraltemp;
