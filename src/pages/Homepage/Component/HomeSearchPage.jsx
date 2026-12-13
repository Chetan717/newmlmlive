import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Clock3, Search, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import VoiceSearchButton from "../../../components/VoiceSearchButton";
import { useGeneralData } from "../../../Context/GeneralContext";
import ListOfGenaraltemp from "./ListOfGenaraltemp";
import {
  getAllGeneralTemplates,
  loadGeneralTemplateIndex,
} from "./Services/generalTemplateIndex";
import { buildDeepSearchResults } from "./homeSearchRanking";

const RECENT_SEARCHES_KEY = "mlmliv-recent-template-searches";
const MAX_RECENT_SEARCHES = 6;

function readRecentSearches() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === "string" && item.trim()).slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}

function storeRecentSearches(items) {
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items));
  } catch {
    // Search still works even if storage is unavailable.
  }
}

export default function HomeSearchPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);
  const { cachedTemplates } = useGeneralData();
  const [query, setQuery] = useState(() => String(location.state?.voiceQuery || "").slice(0, 50));
  const [recentSearches, setRecentSearches] = useState(() => readRecentSearches());
  const [generalIndexRevision, setGeneralIndexRevision] = useState(0);

  const [indexStatus, setIndexStatus] = useState("loading");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setIndexStatus("loading");
    loadGeneralTemplateIndex({ force: true }).then(
      state => {
        if (!active) return;
        setGeneralIndexRevision(value => value + 1);
        setIndexStatus(state.unavailable || state.source !== "cdn" ? "error" : "ready");
      },
      () => { if (active) setIndexStatus("error"); },
    );
    return () => { active = false; };
  }, [retry]);

  const commitSearch = useCallback((rawValue) => {
    const value = String(rawValue || "").trim();
    if (!value) return;

    setQuery(value);
    setRecentSearches((current) => {
      const next = [
        value,
        ...current.filter((item) => item.toLowerCase() !== value.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES);
      storeRecentSearches(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const state = location.state || {};
    if (!state.voiceQuery && !state.voiceKeyboard) return;
    if (state.voiceQuery) commitSearch(String(state.voiceQuery).slice(0, 50));
    if (state.voiceKeyboard) inputRef.current?.focus();
    const { voiceQuery, voiceKeyboard, ...rest } = state;
    navigate(location.pathname, { replace: true, state: rest });
  }, [location.state, location.pathname, navigate, commitSearch]);

  const filteredTemplates = useMemo(
    () => buildDeepSearchResults(cachedTemplates, query, getAllGeneralTemplates),
    [cachedTemplates, query, generalIndexRevision],
  );

  const clearRecent = () => {
    setRecentSearches([]);
    storeRecentSearches([]);
  };

  return (
    <div className="min-h-full bg-[#F5F7FC] text-[#141A28] dark:bg-[#0B0F19] dark:text-white">
      <header className="bg-[linear-gradient(135deg,#2F80EA_0%,#236FDE_48%,#1454C5_100%)] px-4 pb-5 pt-4 text-white shadow-[0_5px_18px_rgba(26,75,148,0.10)]">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => navigate(-1)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <form
            className="relative min-w-0 flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              commitSearch(query);
            }}
          >
            <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#7E8AA1]" />
            <input
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onBlur={() => query.trim() && commitSearch(query)}
              placeholder="Search templates"
              maxLength={50}
              aria-label="Search templates"
              className="h-[46px] w-full rounded-2xl border-0 bg-white pl-11 pr-[90px] text-[14px] font-medium text-[#1A2232] outline-none placeholder:text-[#8D98AD] dark:bg-[#172033] dark:text-white"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-[46px] top-1/2 flex h-[44px] w-[44px] -translate-y-1/2 items-center justify-center rounded-full text-[#8290A8]"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
            <VoiceSearchButton
              className="absolute right-[2px] top-1/2 h-[44px] w-[44px] -translate-y-1/2"
              cancelSignal={query}
              onStart={() => inputRef.current?.blur()}
              onTranscript={commitSearch}
              onFallback={() => inputRef.current?.focus()}
            />
          </form>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-5">
        {!query.trim() ? (
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h1 className="text-[15px] font-bold">Recent searches</h1>
              {recentSearches.length ? (
                <button
                  type="button"
                  onClick={clearRecent}
                  className="min-h-[44px] px-2 text-[12px] font-semibold text-[#0875F5]"
                >
                  Clear
                </button>
              ) : null}
            </div>

            {recentSearches.length ? (
              <div className="space-y-1">
                {recentSearches.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => commitSearch(item)}
                    className="flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left active:bg-black/[0.03] dark:active:bg-white/[0.04]"
                  >
                    <Clock3 className="h-[18px] w-[18px] shrink-0 text-[#8A95AA]" />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[#202737] dark:text-[#E7EBF3]">
                      {item}
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#8A95AA]" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#DCE3EE] px-4 py-7 text-center text-[13px] font-medium text-[#8A95AA] dark:border-[#293448]">
                Your recent template searches will appear here.
              </div>
            )}
          </section>
        ) : (
          <section>
            {indexStatus === "loading" && (
              <p className="py-4 text-center text-sm text-muted-foreground" role="status">Searching templates…</p>
            )}
            {indexStatus === "error" && (
              <div className="flex items-center justify-center gap-3 text-sm" role="alert">
                Couldn’t load all results.
                <button type="button" className="min-h-[44px] px-2 font-bold text-accent"
                  onClick={() => setRetry(value => value + 1)}>Retry</button>
              </div>
            )}
            {(indexStatus === "ready" || filteredTemplates.some(row => row.templates?.length)) && <ListOfGenaraltemp
              templates={filteredTemplates}
              loading={false}
              searchQuery={query}
              companyName=""
            />}
          </section>
        )}
      </main>
    </div>
  );
}
