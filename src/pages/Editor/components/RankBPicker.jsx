import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import RankBGrid, { FormatFilter } from "./RankBGrid";
import { webRankBLists, RANK_B_REELS_ENABLED, pickView } from "../rankB";

export default function RankBPicker({rows, loading, error, preferredKey, initialFormat, initialMedia, onPick, onVideoPick, Tile}) {
  const groups = useMemo(() => webRankBLists(rows), [rows]);
  const [current, setCurrent] = useState(null);
  const choice = useRef(null);
  const [size,setSize] = useState("all");
  const media = current?.backgroundVideoUrl ? "video" : "image";
  const filter=groups[media].some(g=>g.rankBFormat===size)?size:"all";
  const visible=useMemo(()=>filter==="all"?groups[media]:groups[media].filter(g=>g.rankBFormat===filter), [filter,groups,media]);
  function pick(item) {
    if (choice.current === item) return;
    choice.current = item;
    setCurrent(item);
    onPick(item);
  }

  useLayoutEffect(() => {
    if (loading && !rows.length) return;
    const last = choice.current;
    const key = last?.rankBKey || preferredKey.current;
    const format = RANK_B_REELS_ENABLED ? last?.rankBFormat || initialFormat || "square" : "square";
    const tab = last ? (last.backgroundVideoUrl ? "video" : "image")
      : initialMedia === "video" ? "video" : "image";
    const primary = pickView(groups[tab], key, format);
    const other = pickView(groups[tab === "video" ? "image" : "video"], key, format);
    pick(primary?.rankBKey === key ? primary : other?.rankBKey === key ? other : primary || other);
  }, [groups, loading, rows.length, preferredKey, initialFormat, initialMedia, onPick]);

  function pickFromTap(item) {
    if (item?.backgroundVideoUrl || item?.videoUrl) onVideoPick?.(item);
    pick(item);
  }

  function chooseTab(tab) {
    if (tab === media) {
      if (tab === "video") onVideoPick?.(current);
      return;
    }
    const same=groups[tab].filter(g=>g.rankBFormat===filter);
    if (!same.length) setSize("all");
    pickFromTap(pickView(same.length?same:groups[tab], current?.rankBKey, current?.rankBFormat));
  }
  const tabStyle =
    "min-h-9 flex-1 rounded-lg px-1 text-[12px] font-semibold text-gray-600 dark:text-gray-300 aria-pressed:bg-white aria-pressed:text-[#176cd1] aria-pressed:shadow-sm disabled:opacity-40 dark:aria-pressed:bg-gray-800 dark:aria-pressed:text-blue-300";
  return (
    <div className="rb-picker">
      <div className="my-2 flex shrink-0 items-center gap-1 rounded-xl bg-[#eef2f7] p-1 dark:bg-[#182234]">
        {["image", "video"].map((tab) => (
          <button
            type="button"
            key={tab}
            aria-pressed={media === tab}
            disabled={!groups[tab].length}
            className={tabStyle}
            onClick={() => chooseTab(tab)}
          >
            {tab === "image" ? "Image" : "Video"}
          </button>
        ))}
      </div>
      {RANK_B_REELS_ENABLED && <FormatFilter value={filter} items={groups[media]} onChange={value=>{
        setSize(value);
        if(value!=="all" && current?.rankBFormat!==value){
          pickFromTap(pickView(groups[media].filter(g=>g.rankBFormat===value),current?.rankBKey,value));
        }
      }}/>}
        {error && (
          <p role="alert" className="p-2 text-sm text-red-500">
            {error}
          </p>
        )}
        {!current && !error && (
          <p className="p-2 text-center text-xs">{loading ? "Loading designs…" : "No designs available"}</p>
        )}
        <RankBGrid key={media+filter} items={visible}
          renderTile={(item, index) => (
            <Tile
              key={JSON.stringify([item.rankBKey, item.rankBFormat, media, index])}
              item={item}
              isSelected={current === item}
              isVideo={media === "video"}
              onSelect={pickFromTap}
            />
          )}
        />
    </div>
  );
}
