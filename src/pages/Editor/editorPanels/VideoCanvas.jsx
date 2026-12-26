import React, { useEffect, useMemo, useRef } from "react";
import { Image } from "react-konva";
import { VIDEO_EXPORT } from "../editorConfig/mediaExport.js";

const VideoCanvas = React.memo(function VideoCanvas({
  src,
  playing,
  width,
  height,
  onError,
  onFrame,
  videoElRef,
}) {
  const imageRef = useRef(null);

  const videoEl = useMemo(() => {
    if (typeof document === "undefined") return null;
    const el = document.createElement("video");
    el.crossOrigin = "anonymous";
    el.loop = true;
    el.muted = true;
    el.playsInline = true;
    el.preload = "auto";
    el.src = src;
    return el;
  }, [src]);

  useEffect(() => {
    if (!onFrame || !videoEl) return;
    const ready = () => onFrame(videoEl);
    if (videoEl.readyState >= 2) ready();
    else videoEl.addEventListener("loadeddata",ready,{once:true});
    return () => videoEl.removeEventListener("loadeddata",ready);
  },[videoEl,onFrame]);

  useEffect(() => {
    if (videoElRef) videoElRef.current = videoEl || null;
    return () => {
      if (videoElRef) videoElRef.current = null;
    };
  }, [videoEl, videoElRef]);

  useEffect(() => {
    if (!videoEl) return;
    const handleError = () => onError && onError();
    videoEl.addEventListener("error", handleError);
    return () => videoEl.removeEventListener("error", handleError);
  }, [videoEl, onError]);

  useEffect(() => {
    if (!videoEl) return;
    let rafId = null;
    let cancelled = false;

    // Use rAF loop so we always get the live layer reference each frame,
    // avoiding the null-layer bug from capturing it at effect start.
    let lastDraw = 0;
    const tick = (time) => {
      if (cancelled) return;
      if (time - lastDraw >= VIDEO_EXPORT.previewRedrawMs) {
        lastDraw = time;
        const lyr = imageRef.current?.getLayer?.();
        if (lyr) lyr.batchDraw();
      }
      rafId = requestAnimationFrame(tick);
    };

    if (playing) {
      const tryPlay = () => {
        const p = videoEl.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            videoEl.muted = true;
            videoEl.play().catch(() => { });
          });
        }
        rafId = requestAnimationFrame(tick);
      };
      if (videoEl.readyState >= 2) {
        tryPlay();
      } else {
        videoEl.addEventListener("canplay", tryPlay, { once: true });
      }
      return () => {
        cancelled = true;
        videoEl.removeEventListener("canplay", tryPlay);
        if (rafId) cancelAnimationFrame(rafId);
      };
    }

    // paused state — stop video and do one final draw
    videoEl.pause();
    const lyr = imageRef.current?.getLayer?.();
    if (lyr) lyr.batchDraw();
    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [playing, videoEl]);

  useEffect(() => {
    return () => {
      if (videoEl) {
        videoEl.pause();
        videoEl.removeAttribute("src");
        videoEl.load();
      }
    };
  }, [videoEl]);

  if (!videoEl) return null;
  return (
    <Image
      ref={imageRef}
      name={onFrame ? "rank-b-media" : undefined}
      image={videoEl}
      x={0}
      y={0}
      width={width}
      height={height}
      listening={false}
    />
  );
});

export default VideoCanvas;
