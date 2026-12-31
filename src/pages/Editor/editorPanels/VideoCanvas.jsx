import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image } from "react-konva";
import { Volume2, VolumeX } from "lucide-react";
import { VIDEO_EXPORT } from "../editorConfig/mediaExport.js";

const VideoCanvas = React.memo(function VideoCanvas({
  src, playing, width, height, onError, onFrame, videoElRef,
}) {
  const imageRef = useRef(null);
  // A distinct element for each selected template. Assign the source in the
  // effect so a StrictMode cleanup/restart also restores it.
  const videoEl = useMemo(() => {
    if (typeof document === "undefined") return null;
    const el = document.createElement("video");
    el.crossOrigin = "anonymous";
    el.loop = true;
    el.muted = true;
    el.playsInline = true;
    el.preload = "auto";
    return el;
  }, [src]);

  useEffect(() => {
    if (!videoEl) return;
    videoEl.src = src;
    if (videoElRef) videoElRef.current = videoEl;
    return () => {
      if (videoElRef?.current === videoEl) videoElRef.current = null;
      videoEl.pause();
      videoEl.removeAttribute("src");
      videoEl.load();
    };
  }, [src, videoEl, videoElRef]);

  useEffect(() => {
    if (!videoEl) return;
    const ready = () => {
      imageRef.current?.getLayer()?.batchDraw();
      onFrame?.(videoEl);
    };
    if (videoEl.readyState >= 2) ready();
    else videoEl.addEventListener("loadeddata", ready, { once: true });
    return () => videoEl.removeEventListener("loadeddata", ready);
  }, [videoEl, onFrame]);

  useEffect(() => {
    if (!videoEl) return;
    const failed = () => onError?.();
    videoEl.addEventListener("error", failed);
    return () => videoEl.removeEventListener("error", failed);
  }, [videoEl, onError]);

  useEffect(() => {
    if (!videoEl) return;
    const layer = () => imageRef.current?.getLayer();
    if (!playing) {
      videoEl.pause();
      layer()?.batchDraw();
      return;
    }
    let id, stopped = false, lastDraw = 0;
    const nativeFrames = typeof videoEl.requestVideoFrameCallback === "function";
    function next() {
      id = nativeFrames ? videoEl.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
    }
    function tick(time) {
      if (stopped) return;
      if (nativeFrames || time - lastDraw >= VIDEO_EXPORT.previewRedrawMs) {
        lastDraw = time;
        layer()?.batchDraw();
      }
      next();
    }
    function start() {
      videoEl.play().catch(error => {
        if (stopped || error.name !== "NotAllowedError" || videoEl.muted) return;
        videoEl.muted = true;
        videoEl.play().catch(() => {});
      });
      next();
    }
    if (videoEl.readyState >= 2) start();
    else videoEl.addEventListener("canplay", start, { once: true });
    return () => {
      stopped = true;
      videoEl.removeEventListener("canplay", start);
      if (nativeFrames) videoEl.cancelVideoFrameCallback?.(id);
      else cancelAnimationFrame(id);
    };
  }, [playing, videoEl]);

  if (!videoEl) return null;
  return <Image ref={imageRef} name={onFrame ? "rank-b-media" : undefined}
    image={videoEl} x={0} y={0} width={width} height={height} listening={false} />;
});

// A user tap permits sound even in mobile WebViews that require muted autoplay.
// This control affects monitoring only. MP4 audio is taken from the input bytes.
export function VideoSoundButton({ videoElRef, music, onPlay, onError }) {
  const [audible, setAudible] = useState(false);
  const trackRef = useRef(null);
  const enabled = useRef(false);

  useEffect(() => {
    const video = videoElRef.current;
    if (!video) return;
    enabled.current = false;
    setAudible(false);
    video.muted = true;
    const track = music ? new Audio() : null;
    trackRef.current = track;
    if (track) {
      track.loop = true;
      track.preload = "metadata";
      track.src = URL.createObjectURL(music);
    }
    function mute() {
      enabled.current = false;
      video.muted = true;
      track?.pause();
      setAudible(false);
    }
    function sync() {
      if (!enabled.current || !track || !Number.isFinite(track.duration) || !track.duration) return;
      const position = video.currentTime % track.duration;
      if (Math.abs(track.currentTime - position) > .16) track.currentTime = position;
    }
    function resume() {
      if (enabled.current && track) {
        sync();
        track.play().catch(error => {
          if (error.name !== "AbortError" && trackRef.current === track) mute();
        });
      }
    }
    function pause() { track?.pause(); }
    function volume() { if (!track && video.muted && enabled.current) mute(); }
    video.addEventListener("playing", resume);
    video.addEventListener("timeupdate", sync);
    video.addEventListener("pause", pause);
    video.addEventListener("waiting", pause);
    video.addEventListener("volumechange", volume);
    return () => {
      video.removeEventListener("playing", resume);
      video.removeEventListener("timeupdate", sync);
      video.removeEventListener("pause", pause);
      video.removeEventListener("waiting", pause);
      video.removeEventListener("volumechange", volume);
      video.muted = true;
      enabled.current = false;
      trackRef.current = null;
      if (track) {
        track.pause();
        URL.revokeObjectURL(track.src);
      }
    };
  }, [videoElRef, music]);

  const toggle = async () => {
    const video = videoElRef.current;
    const track = trackRef.current;
    if (!video) return;
    const next = !enabled.current;
    enabled.current = next;
    setAudible(next);
    video.muted = !next || !!track;
    if (!next) {
      track?.pause();
      return;
    }
    try {
      if (track && Number.isFinite(track.duration) && track.duration > 0)
        track.currentTime = video.currentTime % track.duration;
      onPlay();
      await Promise.all([video.play(), track?.play()]);
    } catch {
      if (videoElRef.current !== video || !enabled.current || trackRef.current !== track) return;
      video.muted = true;
      track?.pause();
      enabled.current = false;
      setAudible(false);
      onError("Tap to retry preview sound.", "error");
    }
  };
  const title = audible ? "Mute preview" : "Unmute preview";
  return (
    <button type="button" onClick={toggle} title={title} aria-label={title}
      aria-pressed={audible}
      className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2F80EA] text-white shadow-md transition-transform active:scale-95">
      {audible ? <Volume2 size={20} /> : <VolumeX size={20} />}
    </button>
  );
}

export default VideoCanvas;
