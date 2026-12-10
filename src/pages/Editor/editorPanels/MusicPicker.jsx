import React from "react";
import { Button } from "@heroui/react";
import { MUSIC_LIBRARY } from "../editorConfig/mediaExport.js";

function LoadingIcon({ size }) {
  return (
    <svg className="animate-spin" width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" className="opacity-75" />
    </svg>
  );
}

function DeviceUpload({ busy, progress, onBrowse }) {
  return (
    <div className="px-4 pb-3">
      <button
        type="button"
        onClick={onBrowse}
        disabled={busy}
        className={`flex w-full items-center gap-3 rounded-[18px] border border-dashed px-3 py-3 text-left ${busy ? "border-[#9ec3ff] bg-[#edf4ff]" : "border-[#bcd1f5] dark:border-[#365378] bg-white dark:bg-[#151d2b]"}`}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e9eef8] text-[#9aa4b2]">
          {busy ? (
            <LoadingIcon size="18" />
          ) : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="M7 10l5-5 5 5" />
              <path d="M12 5v12" />
            </svg>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-[#1f2937] dark:text-white">
            Upload from device
          </span>
          <span className="block text-[12px] text-[#98a2b3] dark:text-[#9eabc0]">
            MP3, M4A or WAV · up to 60 sec
          </span>
        </span>
        <span className="text-[14px] font-medium text-[#2F80EA]">
          Browse
        </span>
      </button>
      {busy && (
        <div className="mt-2 overflow-hidden rounded-full bg-[#d8e4fb]">
          <div
            className="h-1.5 rounded-full bg-[#2F80EA] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}

function TrackRow({ track, isActive, isPlaying, isLoading, onPlay, onSelect }) {
  const trackName = track.Name_Music || "Unknown Track";
  return (
    <div
      className={`flex items-center gap-3 rounded-[18px] px-3 py-3 transition-colors ${isActive
        ? "bg-[#dfe9f8] dark:bg-[#173057]"
        : "bg-white dark:bg-[#151d2b]"
        }`}
    >
      <button
        onClick={() => onPlay(track)}
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${isActive || isPlaying
          ? "bg-[#2F80EA] text-white"
          : "bg-[#eef2f8] dark:bg-[#223047] text-[#667085] dark:text-[#b9c5d8]"
          }`}
      >
        {isPlaying ? (
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <rect
              x="6"
              y="4"
              width="4"
              height="16"
              rx="1"
            />
            <rect
              x="14"
              y="4"
              width="4"
              height="16"
              rx="1"
            />
          </svg>
        ) : (
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        )}
      </button>

      <button
        type="button"
        className="min-w-0 flex-1 text-left"
        onClick={() => onSelect(track)}
      >
        <p className="truncate text-[14px] font-semibold text-[#1f2937] dark:text-white">
          {trackName}
        </p>
        <p className="text-[12px] text-[#98a2b3] dark:text-[#9eabc0]">
          {track.Category || track.Type || "Instrumental"}
          {track.duration ? ` · ${track.duration}` : ""}
        </p>
      </button>

      <button
        onClick={() => onSelect(track)}
        disabled={isLoading}
        className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border ${isActive
          ? "border-[#2F80EA] bg-[#2F80EA] text-white"
          : "border-[#d0d5dd] bg-white text-transparent"
          }`}
      >
        {isLoading ? (
          <LoadingIcon size="12" />
        ) : isActive ? (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        ) : null}
      </button>
    </div>
  );
}

export default function MusicPicker({ selectedMusic, onClose, onRemove, library, playback, upload }) {
  return (
    <div
      className="fixed inset-0 z-[600] flex items-end justify-center bg-black/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-[420px] flex-col rounded-t-[28px] bg-[#f8f9fd] dark:bg-[#111827] shadow-2xl"
        style={{ maxHeight: "78vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <audio
          ref={playback.playerRef}
          onEnded={playback.onEnded}
        />

        <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-[#d8dde8]" />

        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <h3 className="text-[15px] font-bold text-[#1f2937] dark:text-white">
            Add music
          </h3>
          <button
            type="button"
            onClick={() => selectedMusic ? onRemove() : onClose()}
            className="text-[14px] font-medium text-[#2F80EA]"
          >
            {selectedMusic ? "Remove" : "None"}
          </button>
        </div>

        <div className="px-4 pb-3">
          <div className="flex items-center gap-3 rounded-[16px] border border-[#d7ddeb] dark:border-[#2d3a50] bg-white dark:bg-[#1b2536] px-4 py-3">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-[#98a2b3]"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              value={library.search}
              onChange={(e) => library.onSearchChange(e.target.value)}
              placeholder="Search tracks"
              maxLength={MUSIC_LIBRARY.maxSearchLength}
              className="w-full bg-transparent text-[15px] text-[#344054] dark:text-white outline-none placeholder:text-[#98a2b3] dark:placeholder:text-[#91a0b8]"
            />
          </div>
        </div>

        <div
          role="group"
          aria-label="Music categories"
          className="flex w-full min-w-0 shrink-0 items-center gap-2 overflow-x-auto overflow-y-hidden px-4 pb-4 hide-scrollbar"
        >
          {MUSIC_LIBRARY.categories.map((option) => {
            const active = library.category === option.key;
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={active}
                onClick={() => library.onCategoryChange(option.key)}
                className={`inline-flex h-10 min-w-[64px] shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-4 text-[13px] font-medium leading-none transition-colors ${active
                  ? "border-[#2F80EA] bg-[#2F80EA] text-white"
                  : "border-[#d7ddeb] dark:border-[#2d3a50] bg-white dark:bg-[#1b2536] text-[#667085] dark:text-[#b9c5d8]"
                  }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <DeviceUpload {...upload} />

        <div
          ref={library.listRef}
          onScroll={library.onScroll}
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
        >
          <div className="space-y-2">
            {library.loading && library.tracks.length === 0 && (
              <div className="flex items-center justify-center gap-3 py-10">
                <div className="h-6 w-6 rounded-full border-2 border-[#d0d5dd] border-t-[#2F80EA] animate-spin" />
                <span className="text-sm text-[#667085] dark:text-[#b9c5d8]">
                  Loading tracks...
                </span>
              </div>
            )}

            {!library.loading && library.tracks.length === 0 && (
              <div className="rounded-[18px] border border-dashed border-[#d7ddeb] dark:border-[#2d3a50] bg-white dark:bg-[#151d2b] px-4 py-8 text-center text-sm text-[#98a2b3]">
                {library.search
                  ? "No tracks found for your search."
                  : "No tracks available yet."}
              </div>
            )}

            {library.tracks.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isActive={selectedMusic?.name === track.Name_Music}
                isPlaying={playback.trackId === track.id && playback.playerRef.current && !playback.playerRef.current.paused}
                isLoading={library.loadingTrackId === track.id}
                onPlay={playback.onPlay}
                onSelect={library.onSelect}
              />
            ))}

            {library.loading && library.tracks.length > 0 && (
              <div className="flex justify-center py-3">
                <div className="h-5 w-5 rounded-full border-2 border-[#d0d5dd] border-t-[#2F80EA] animate-spin" />
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-[#e7ebf3] dark:border-[#2a3548] bg-[#f8f9fd] dark:bg-[#111827] px-4 py-4">
          <Button
            onClick={onClose}
            className="h-14 w-full rounded-2xl bg-[#2F80EA] text-base font-semibold text-white shadow-none"
          >
            Apply music
          </Button>
        </div>
      </div>
    </div>
  );
}
