"use client";

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";

type VideoCandidate = {
  video: HTMLVideoElement;
  src: string;
  visible: boolean;
  autoPlay: boolean;
  priority: boolean;
};

type LazyVideoProps = Omit<
  ComponentPropsWithoutRef<"video">,
  "autoPlay" | "preload" | "src"
> & {
  autoPlay?: boolean;
  priority?: boolean;
  src: string;
};

function syncVideoState(candidate: VideoCandidate) {
  const { video, src, visible, autoPlay, priority } = candidate;
  const shouldLoad = visible || priority;
  const loadedSrc = video.dataset.loadedSrc ?? "";

  if (shouldLoad) {
    video.autoplay = autoPlay;
    video.preload = priority ? "auto" : "metadata";

    if (loadedSrc !== src) {
      video.src = src;
      video.dataset.loadedSrc = src;
      video.load();
    }

    if (autoPlay && visible) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
    return;
  }

  if (loadedSrc) {
    video.pause();
  }

  video.autoplay = false;
  video.preload = "none";
}

export function LazyVideo({
  autoPlay = false,
  muted = true,
  playsInline = true,
  priority = false,
  src,
  onBlur,
  onFocus,
  onPointerEnter,
  onPointerLeave,
  ...props
}: LazyVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const candidateRef = useRef<VideoCandidate | null>(null);
  const pointerInsideRef = useRef(false);
  const focusedRef = useRef(false);
  const interactive = Boolean(props.controls);

  function updateCandidatePriority() {
    const candidate = candidateRef.current;
    if (!candidate || !interactive) {
      return;
    }

    candidate.priority = priority || pointerInsideRef.current || focusedRef.current;
    syncVideoState(candidate);
  }

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const candidate: VideoCandidate = {
      video,
      src,
      visible: false,
      autoPlay,
      priority,
    };
    candidateRef.current = candidate;

    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              candidate.visible =
                entry.isIntersecting && entry.intersectionRatio >= 0.15;
              syncVideoState(candidate);
            },
            { threshold: [0, 0.15] },
          );

    if (observer) {
      observer.observe(video);
    } else {
      candidate.visible = true;
      syncVideoState(candidate);
    }

    return () => {
      observer?.disconnect();
      if (candidateRef.current === candidate) {
        candidateRef.current = null;
      }
      video.pause();
      video.removeAttribute("src");
      delete video.dataset.loadedSrc;
      video.autoplay = false;
      video.preload = "none";
      video.load();
    };
  }, [autoPlay, priority, src]);

  return (
    <video
      {...props}
      muted={muted}
      onBlur={(event) => {
        focusedRef.current = false;
        updateCandidatePriority();
        onBlur?.(event);
      }}
      onFocus={(event) => {
        focusedRef.current = true;
        updateCandidatePriority();
        onFocus?.(event);
      }}
      onPointerEnter={(event) => {
        pointerInsideRef.current = true;
        updateCandidatePriority();
        onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        pointerInsideRef.current = false;
        updateCandidatePriority();
        onPointerLeave?.(event);
      }}
      playsInline={playsInline}
      preload="none"
      ref={videoRef}
    />
  );
}
