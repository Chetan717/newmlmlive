import "./homeMotion.css";
import PremiumTemplateBadge from "../../../components/PremiumTemplateBadge";
import React, { useEffect, useRef, useState } from "react";
import { TTrend_templateService } from "./Services/TTrend_templateService";
import { useNavigate, useLocation } from "react-router";
import { useGeneralData } from "../../../Context/GeneralContext";
import defaultImage from "../../../../public/carasol.webp";
import { useSelectedCompany } from "../../../Context/SelectedCompanyContext";
import { openTemplateTile } from "../../../utils/templateTileNavigation";

function displayTitle(item, index) {
  const subtype = String(item?.Subtype || "").trim();
  if (subtype) return subtype;
  const type = String(item?.type || "").replaceAll("_", " ").trim();
  return type && type !== "Trending" && type !== "Today Trending"
    ? type
    : `Today's Pick ${index + 1}`;
}

export default function Carosel() {
  const { pathname } = useLocation();
  const { setSelType } = useGeneralData();
  const { selectedCompany } = useSelectedCompany();
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const navigate = useNavigate();
  const sliderRef = useRef(null);
  const activeIndexRef = useRef(0);
  const interactionRef = useRef(false);

  useEffect(() => {
    let mounted = true;

    const loadTrending = async () => {
      try {
        setLoading(true);
        const data = await TTrend_templateService(selectedCompany?.id || "");
        if (mounted) setSlides(Array.isArray(data) ? data : []);
      } catch {
        if (mounted) setSlides([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadTrending();
    return () => {
      mounted = false;
    };
  }, [selectedCompany?.id]);

  const selectionFor = (item) => ({
    id: item?.id || "",
    MainType: item?.MainType || "General",
    type: item?.type || "Today_Trending",
    serial: item?.serial || 0,
    ShowCaseForm: item?.ShowCaseForm,
    Subtype: item?.Subtype || "",
  });

  const handleImagePress = (item) => {
    openTemplateTile({
      item, selection: selectionFor(item), companyId: selectedCompany?.id, setSelType, navigate,
    });
  };

  const handleViewAll = () => {
    const selection = selectionFor(slides[0]);
    setSelType(selection);
    try {
      localStorage.setItem("selType", JSON.stringify(selection));
    } catch {}
    navigate("/alltemp");
  };

  // Each slide is a full viewport wide with a uniform gap. Estimate the
  // stride from the total range so a swipe never measures individual cards.
  const handleScroll = (event) => {
    const container = event.currentTarget;
    const count = container.childElementCount;
    if (count < 2 || pathname !== "/") return;
    const range = container.scrollWidth - container.clientWidth;
    if (range <= 0) return;
    const index = Math.min(count - 1, Math.max(0,
      Math.round(container.scrollLeft * (count - 1) / range)));
    if (index !== activeIndexRef.current) {
      activeIndexRef.current = index;
      setActiveIndex(index);
    }
  };

  const dynamicSlides = slides.length
    ? slides
    : loading
      ? []
      : [
          {
            id: "fallback-trending",
            type: "Today_Trending",
            Subtype: "Fresh designs for today",
            image: defaultImage,
          },
        ];

  const renderSlides = dynamicSlides;

  useEffect(() => {
    activeIndexRef.current = 0;
    setActiveIndex(0);
    sliderRef.current?.scrollTo?.({ left: 0, behavior: "auto" });
  }, [renderSlides.length]);

  useEffect(() => {
    const container = sliderRef.current;
    if (!container || pathname !== "/" || loading || renderSlides.length < 3 ||
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    let timer = null;
    let disposed = false;
    let visible = typeof IntersectionObserver !== "function";
    const advance = () => {
      if (interactionRef.current || document.hidden || !visible) return;
      const count = container.childElementCount;
      if (count < 3 || !container.clientWidth) return;
      const next = (activeIndexRef.current + 1) % count;
      const stride = (container.scrollWidth - container.clientWidth) / (count - 1);
      container.scrollTo({ left: next * stride, behavior: "smooth" });
      activeIndexRef.current = next;
      setActiveIndex(next);
    };
    const sync = () => {
      if (disposed) return;
      if (visible && !document.hidden) {
        if (timer === null) timer = window.setInterval(advance, 6000);
      } else {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const observer = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          sync();
        })
      : null;
    observer?.observe(container);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      disposed = true;
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.clearInterval(timer);
      interactionRef.current = false;
    };
  }, [loading, renderSlides.length, pathname]);

  return (
    <div className="w-full">
      <div
        ref={sliderRef}
        onScroll={handleScroll}
        onPointerDown={() => {
          interactionRef.current = true;
        }}
        onPointerUp={() => {
          interactionRef.current = false;
        }}
        onPointerCancel={() => {
          interactionRef.current = false;
        }}
        onTouchStart={() => {
          interactionRef.current = true;
        }}
        onTouchEnd={() => {
          interactionRef.current = false;
        }}
        className="hide-scrollbar flex w-full snap-x snap-mandatory gap-2 overflow-x-auto scroll-smooth"
      >
          {renderSlides.map((item, index) => {
            const slideClassName =
              "relative aspect-[1.9/1] min-w-full snap-center overflow-hidden rounded-[14px] border border-[#E3E8F1] bg-[#EAF0F8] text-left shadow-[0_5px_16px_rgba(34,55,88,0.08)] transition dark:border-[#263247] dark:bg-[#172235]";

            const image = (
              <img
                src={item.image || defaultImage}
                alt={displayTitle(item, index)}
                className="h-full w-full object-cotain"
                loading={index === 0 ? "eager" : "lazy"}
                decoding="async"
                onError={(event) => {
                  if (event.currentTarget.dataset.fallbackApplied === "true") {
                    return;
                  }
                  event.currentTarget.dataset.fallbackApplied = "true";
                  event.currentTarget.src = defaultImage;
                }}
              />
            );

            return (
              <button
                key={item.id || `${item.type}-${index}`}
                type="button"
                onClick={() => handleImagePress(item)}
                data-home-hero={renderSlides.length >= 3 ? "slide" : undefined}
                className={`${slideClassName} active:scale-[0.995]`}
              >
                {image}
                <PremiumTemplateBadge template={item} />
              </button>
            );
          })}
      </div>

      <div className="mt-2 flex h-2 items-center justify-center gap-1.5" aria-hidden="true">
        {renderSlides.map((item, index) => (
          <span
            key={item.id || index}
            className={`h-1 rounded-full transition-all duration-200 ${
              index === activeIndex
                ? "w-5 bg-[#1F78EA]"
                : "w-1.5 bg-[#D5DCE8] dark:bg-[#334157]"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
