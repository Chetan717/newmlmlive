import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import VirtualTemplateGrid from "./VirtualTemplateGrid";
import { rankBChoices, chooseRankB } from "../rankB";

export default function RankBPicker({ rows, loading, error, preferredKey, onPick, Tile }) {
  const choices = useMemo(() => rankBChoices(rows), [rows]);
  const [current, setCurrent] = useState(null);
  const choice = useRef(null);
  const scroll = useRef(null);
  const format = current?.rankBFormat || "square";
  const media = current?.backgroundVideoUrl ? "video" : "image";
  const available = (size) => choices[size].image.length + choices[size].video.length > 0;

  const pick = (item) => {
    choice.current = item;
    setCurrent(item);
    onPick(item);
  };

  // A late CDN response must not undo a choice made from the initial seed.
  useLayoutEffect(() => {
    if (!rows.length && loading) return;
    const last = choice.current;
    const key = last?.rankBKey || preferredKey.current;
    const size = last?.rankBFormat || "square";
    const tab = last?.backgroundVideoUrl ? "video" : "image";
    const first = chooseRankB(choices, size, tab, key);
    const other = chooseRankB(choices, size === "square" ? "reel" : "square", tab, key);
    const next = first?.rankBKey === key ? first : other?.rankBKey === key ? other : first || other;
    if (last !== next) {
      choice.current = next;
      setCurrent(next);
      onPick(next);
    }
  }, [choices, loading, rows.length, preferredKey, onPick]);

  const chooseSize = (size) => {
    if (format === size) return;
    pick(chooseRankB(choices, size, media, current?.rankBKey));
    if (scroll.current) scroll.current.scrollTop = 0;
  };
  const chooseTab = (tab) => {
    if (media === tab) return;
    const items = choices[format][tab];
    pick(items.find((item) => item.rankBKey === current?.rankBKey) || items[0]);
    if (scroll.current) scroll.current.scrollTop = 0;
  };
  const tabStyle =
    "min-h-9 flex-1 rounded-lg px-1 text-[12px] font-semibold text-gray-600 dark:text-gray-300 aria-pressed:bg-white aria-pressed:text-[#176cd1] aria-pressed:shadow-sm disabled:opacity-40 dark:aria-pressed:bg-gray-800 dark:aria-pressed:text-blue-300";
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mx-4 my-2 flex shrink-0 items-center gap-1 rounded-xl bg-[#eef2f7] p-1 dark:bg-[#182234]">
        {available("reel") && (
          <>
            {["square", "reel"].map((size) => (
              <button
                type="button"
                key={size}
                aria-pressed={format === size}
                disabled={!available(size)}
                className={tabStyle}
                onClick={() => chooseSize(size)}
              >
                {size === "square" ? "Square 1:1" : "Reel 9:16"}
              </button>
            ))}
            <span className="h-5 w-px bg-gray-300 dark:bg-gray-600" />
          </>
        )}
        {["image", "video"].map((tab) => (
          <button
            type="button"
            key={tab}
            aria-pressed={media === tab}
            disabled={!choices[format][tab].length}
            className={tabStyle}
            onClick={() => chooseTab(tab)}
          >
            {tab === "image" ? "Image" : "Video"}
          </button>
        ))}
      </div>
      <div
        data-template-scroll="true"
        ref={scroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6"
      >
        {error && (
          <p role="alert" className="p-2 text-sm text-red-500">
            {error}
          </p>
        )}
        {!current && !error && (
          <p className="p-2 text-center text-xs">{loading ? "Loading designs…" : "No designs available"}</p>
        )}
        <VirtualTemplateGrid
          items={choices[format][media]}
          renderTile={(item, index) => (
            <Tile
              key={JSON.stringify([item.rankBKey, format, media, index])}
              item={item}
              isSelected={current === item}
              isVideo={media === "video"}
              onSelect={pick}
            />
          )}
        />
      </div>
    </div>
  );
}
