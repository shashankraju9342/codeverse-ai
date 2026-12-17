"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  Captions,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { PublicCheckpoint, VideoPlaybackDescriptor } from "@/lib/video/types";
import { formatVideoTime, resumePosition } from "@/lib/video/progress";
import styles from "./video.module.css";

type YouTubePlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getPlaybackRate(): number;
  setPlaybackRate(rate: number): void;
  setVolume(value: number): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  destroy(): void;
};

type YouTubePlayerOptions = {
  videoId: string;
  width?: string | number;
  height?: string | number;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: () => void;
    onStateChange?: (event: { data: number }) => void;
    onError?: (event: { data: number }) => void;
  };
};

type YouTubeApi = {
  Player: new (element: HTMLElement | string, options: YouTubePlayerOptions) => YouTubePlayer;
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number; BUFFERING: number; CUED: number };
};

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApiPromise: Promise<YouTubeApi> | null = null;

function loadYouTubeApi() {
  if (typeof window === "undefined") return Promise.reject(new Error("Video requires a browser."));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;
  youtubeApiPromise = new Promise<YouTubeApi>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error("The YouTube player could not be initialized."));
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => reject(new Error("The YouTube player could not be loaded."));
      document.head.appendChild(script);
    }
    window.setTimeout(() => {
      if (!window.YT?.Player) reject(new Error("The YouTube player did not load in time."));
    }, 15000);
  }).catch((error) => {
    youtubeApiPromise = null;
    throw error;
  });
  return youtubeApiPromise;
}

const YOUTUBE_ERROR: Record<number, string> = {
  2: "This YouTube video ID is invalid.",
  5: "YouTube could not play this video in the current browser.",
  100: "This video is private, deleted or otherwise unavailable.",
  101: "The video owner does not allow it to be embedded.",
  150: "The video owner does not allow it to be embedded here.",
};

export type VideoPlayerHandle = {
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  currentTime: () => number;
  duration: () => number;
  isPlaying: () => boolean;
  playbackRate: () => number;
};

export type VideoPlayerProps = {
  descriptor: VideoPlaybackDescriptor;
  initialPosition?: number;
  initialDuration?: number | null;
  checkpoints?: Pick<PublicCheckpoint, "id" | "timestampSeconds" | "passed" | "required">[];
  onTime?: (current: number, duration: number, playing: boolean) => void;
  onPlayingChange?: (playing: boolean) => void;
  onReady?: (duration: number) => void;
  onEnded?: () => void;
  onCheckpointClick?: (checkpointId: string) => void;
  className?: string;
  compact?: boolean;
};

function CheckpointRail({
  current,
  duration,
  checkpoints,
  onSeek,
}: {
  current: number;
  duration: number;
  checkpoints: VideoPlayerProps["checkpoints"];
  onSeek: (seconds: number) => void;
}) {
  if (!checkpoints?.length || duration <= 0) return null;
  const percent = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
  return (
    <div className={styles.rail} aria-label="Video checkpoints">
      <span className={styles.railFill} style={{ width: `${percent}%` }} aria-hidden="true" />
      {checkpoints.map((checkpoint) => (
        <button
          key={checkpoint.id}
          type="button"
          className={`${styles.marker} ${checkpoint.passed ? styles.markerPassed : ""}`}
          style={{ left: `${Math.min(100, (checkpoint.timestampSeconds / duration) * 100)}%` }}
          title={`Checkpoint at ${formatVideoTime(checkpoint.timestampSeconds)}${checkpoint.passed ? " (passed)" : ""}`}
          aria-label={`Checkpoint at ${formatVideoTime(checkpoint.timestampSeconds)}${checkpoint.passed ? ", passed" : checkpoint.required ? ", required" : ""}`}
          onClick={() => onSeek(checkpoint.timestampSeconds)}
        />
      ))}
    </div>
  );
}

type VideoPlayerInnerProps = VideoPlayerProps & { onRetry: () => void };

const VideoPlayerInner = forwardRef<VideoPlayerHandle, VideoPlayerInnerProps>(
  function VideoPlayerInner(
    {
      descriptor,
      initialPosition = 0,
      initialDuration = null,
      checkpoints = [],
      onTime,
      onPlayingChange,
      onReady,
      onEnded,
      onCheckpointClick,
      onRetry,
      className = "",
      compact = false,
    },
    ref,
  ) {
  const playback = descriptor.playback;
  const youtubeId = playback?.kind === "youtube" ? playback.videoId : null;
  const containerRef = useRef<HTMLDivElement>(null);
  const youtubeHostRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const hlsRef = useRef<{ destroy: () => void } | null>(null);
  const resumedRef = useRef(false);
  const readyRef = useRef(false);
  const playingRef = useRef(false);
  const durationRef = useRef(initialDuration ?? 0);
  const timeRef = useRef(initialPosition ?? 0);

  const callbacks = useRef({ onTime, onPlayingChange, onReady, onEnded, onCheckpointClick });
  useEffect(() => {
    callbacks.current = { onTime, onPlayingChange, onReady, onEnded, onCheckpointClick };
  });

  const [current, setCurrent] = useState(Math.max(0, initialPosition));
  const [duration, setDuration] = useState(Math.max(0, initialDuration ?? 0));
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [captionIndex, setCaptionIndex] = useState(() =>
    Math.max(-1, descriptor.captions.findIndex((track) => track.default)),
  );

  const setPlayingState = (next: boolean) => {
    playingRef.current = next;
    setPlaying(next);
    callbacks.current.onPlayingChange?.(next);
  };

  const publishTime = (value: number, total: number, isPlaying: boolean) => {
    timeRef.current = value;
    durationRef.current = total;
    setCurrent(value);
    setDuration(total);
    callbacks.current.onTime?.(value, total, isPlaying);
  };

  // A hot reload or provider switch can briefly leave a stale object in the
  // ref. Only call methods that exist on an initialized YouTube player.
  const youtubePlayer = useCallback(() => {
    const player = playerRef.current;
    return player && typeof player.getCurrentTime === "function" ? player : null;
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      play: () => {
        const player = youtubePlayer();
        if (player) player.playVideo();
        else void videoRef.current?.play().catch(() => undefined);
      },
      pause: () => {
        const player = youtubePlayer();
        if (player) player.pauseVideo();
        else videoRef.current?.pause();
      },
      seek: (seconds: number) => {
        const total = durationRef.current;
        const target = Math.max(0, total ? Math.min(seconds, total) : seconds);
        const player = youtubePlayer();
        if (player) player.seekTo(target, true);
        else if (videoRef.current) videoRef.current.currentTime = target;
        timeRef.current = target;
        setCurrent(target);
      },
      currentTime: () =>
        youtubePlayer()?.getCurrentTime() ?? videoRef.current?.currentTime ?? timeRef.current,
      duration: () =>
        youtubePlayer()?.getDuration() ?? videoRef.current?.duration ?? durationRef.current,
      isPlaying: () => playingRef.current,
      playbackRate: () =>
        youtubePlayer()?.getPlaybackRate() ?? videoRef.current?.playbackRate ?? rate,
    }),
    [rate, youtubePlayer],
  );

  useEffect(() => {
    const onFullscreen = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => document.removeEventListener("fullscreenchange", onFullscreen);
  }, []);

  useEffect(() => {
    if (!youtubeId) return;
    let disposed = false;
    let timer: number | undefined;
    let activePlayer: YouTubePlayer | null = null;
    resumedRef.current = false;

    loadYouTubeApi()
      .then((api) => {
        if (disposed || !youtubeHostRef.current) return;
        const player = new api.Player(youtubeHostRef.current, {
          videoId: youtubeId,
          width: "100%",
          height: "100%",
          playerVars: {
            enablejsapi: 1,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            iv_load_policy: 3,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              if (disposed) return;
              readyRef.current = true;
              setReady(true);
              setLoading(false);
              const total = player.getDuration();
              durationRef.current = total;
              setDuration(total);
              const resume = resumePosition(initialPosition, total);
              if (resume > 0 && !resumedRef.current) {
                resumedRef.current = true;
                player.seekTo(resume, true);
              }
              callbacks.current.onReady?.(total);
              timer = window.setInterval(() => {
                if (disposed) return;
                const value = player.getCurrentTime();
                const length = player.getDuration();
                const state = player.getPlayerState();
                const isPlaying = state === 1;
                if (isPlaying !== playingRef.current) setPlayingState(isPlaying);
                publishTime(value, length, isPlaying);
              }, 500);
            },
            onStateChange: (event) => {
              if (disposed) return;
              if (event.data === 0) {
                setPlayingState(false);
                callbacks.current.onEnded?.();
              } else if (event.data === 1) {
                setPlayingState(true);
              } else if (event.data === 2 || event.data === 5) {
                setPlayingState(false);
              }
            },
            onError: (event) => {
              if (disposed) return;
              setLoading(false);
              setError(YOUTUBE_ERROR[event.data] ?? "This video is unavailable.");
            },
          },
        });
        activePlayer = player;
        playerRef.current = player;
      })
      .catch((reason: unknown) => {
        if (disposed) return;
        setLoading(false);
        setError(reason instanceof Error ? reason.message : "The YouTube player could not be loaded.");
      });

    return () => {
      disposed = true;
      if (timer) window.clearInterval(timer);
      try {
        activePlayer?.destroy();
      } catch {
        /* The iframe may already be gone during navigation. */
      }
      if (playerRef.current === activePlayer) playerRef.current = null;
      readyRef.current = false;
      playingRef.current = false;
    };
  }, [youtubeId, initialPosition]);

  useEffect(() => {
    if (!playback || playback.kind === "youtube") return;
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    resumedRef.current = false;
    hlsRef.current?.destroy();
    hlsRef.current = null;

    const source = playback.src;
    if (playback.kind === "hls" && !video.canPlayType("application/vnd.apple.mpegurl")) {
      void import("hls.js")
        .then(({ default: Hls }) => {
          if (disposed) return;
          if (!Hls.isSupported()) {
            video.src = source;
            return;
          }
          const hls = new Hls({ enableWorker: true });
          hlsRef.current = hls;
          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (data.fatal) {
              setLoading(false);
              setError(
                data.type === Hls.ErrorTypes.NETWORK_ERROR
                  ? "The video could not be loaded. Check your connection or the media host."
                  : "This video could not be played. It may be unavailable or restricted.",
              );
            }
          });
          hls.loadSource(source);
          hls.attachMedia(video);
        })
        .catch(() => {
          if (!disposed) {
            setLoading(false);
            setError("The video player could not be loaded.");
          }
        });
    } else {
      video.src = source;
    }
    return () => {
      disposed = true;
      hlsRef.current?.destroy();
      hlsRef.current = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [playback]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    for (let index = 0; index < video.textTracks.length; index++)
      video.textTracks[index].mode =
        captionIndex === index && descriptor.captions.length > 0 ? "showing" : "disabled";
  }, [captionIndex, descriptor.captions.length, ready]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.muted = muted;
    }
    const player = youtubePlayer();
    player?.setVolume(Math.round(volume * 100));
    if (muted) player?.mute();
    else player?.unMute();
  }, [volume, muted, ready, youtubePlayer]);

  useEffect(() => {
    const player = youtubePlayer();
    if (player) player.setPlaybackRate(rate);
    else if (videoRef.current) videoRef.current.playbackRate = rate;
  }, [rate, ready, youtubePlayer]);

  const togglePlay = () => {
    const player = youtubePlayer();
    if (playingRef.current) {
      player?.pauseVideo();
      videoRef.current?.pause();
    } else if (player) {
      player.playVideo();
    } else {
      void videoRef.current?.play().catch(() => setError("Playback was blocked by the browser."));
    }
  };

  const seekBy = (seconds: number) => {
    const total = durationRef.current;
    const next = Math.max(0, Math.min(total || Infinity, timeRef.current + seconds));
    const player = youtubePlayer();
    if (player) player.seekTo(next, true);
    else if (videoRef.current) videoRef.current.currentTime = next;
    timeRef.current = next;
    setCurrent(next);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void containerRef.current?.requestFullscreen().catch(() => undefined);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(target.tagName)) return;
    if (event.key === " " || event.key === "k") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      seekBy(-5);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      seekBy(5);
    } else if (event.key.toLowerCase() === "f") {
      event.preventDefault();
      toggleFullscreen();
    } else if (event.key.toLowerCase() === "m") {
      event.preventDefault();
      setMuted((value) => !value);
    } else if (event.key.toLowerCase() === "c" && descriptor.captions.length > 0) {
      event.preventDefault();
      setCaptionIndex((value) => (value >= 0 ? -1 : 0));
    }
  };

  if (!playback || descriptor.unavailable) {
    return (
      <div className={`${styles.frame} ${styles.unavailable} ${className}`} role="alert">
        <div>
          <strong>Video unavailable</strong>
          <p>{descriptor.unavailable ?? "This lesson video is not available right now."}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`${styles.frame} ${compact ? styles.compact : ""} ${className}`}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label="Lesson video player"
    >
      <div className={styles.stage}>
      {playback.kind === "youtube" ? (
        <div className={styles.youtubeWrap}>
          <div ref={youtubeHostRef} className={styles.youtubeHost} />
        </div>
      ) : (
        <video
          ref={videoRef}
          className={styles.video}
          poster={descriptor.thumbnailUrl ?? undefined}
          preload="metadata"
          playsInline
          controls={false}
          onLoadedMetadata={(event) => {
            const video = event.currentTarget;
            const total = Number.isFinite(video.duration) ? video.duration : 0;
            durationRef.current = total;
            setDuration(total);
            readyRef.current = true;
            setReady(true);
            setLoading(false);
            if (!resumedRef.current) {
              resumedRef.current = true;
              const resume = resumePosition(initialPosition, total);
              if (resume > 0) {
                video.currentTime = resume;
                timeRef.current = resume;
                setCurrent(resume);
              }
            }
            video.volume = volume;
            video.muted = muted;
            video.playbackRate = rate;
            callbacks.current.onReady?.(total);
          }}
          onTimeUpdate={(event) => {
            const video = event.currentTarget;
            publishTime(video.currentTime, video.duration || 0, !video.paused);
            if (video.duration && !readyRef.current) {
              readyRef.current = true;
              setReady(true);
            }
          }}
          onPlay={() => setPlayingState(true)}
          onPause={() => setPlayingState(false)}
          onWaiting={() => setLoading(true)}
          onPlaying={() => setLoading(false)}
          onCanPlay={() => setLoading(false)}
          onEnded={() => {
            setPlayingState(false);
            callbacks.current.onEnded?.();
          }}
          onError={() => {
            setLoading(false);
            setError(
              "This video could not be played. The file may be private, deleted or in an unsupported format.",
            );
          }}
        >
          {descriptor.captions.map((track, index) => (
            <track
              key={`${track.srclang}-${track.src}`}
              kind="captions"
              src={track.src}
              label={track.label}
              srcLang={track.srclang}
              default={index === captionIndex}
            />
          ))}
        </video>
      )}

      {playback.kind !== "youtube" && (
        <div className={styles.controls}>
          <CheckpointRail
            current={current}
            duration={duration}
            checkpoints={checkpoints}
            onSeek={(seconds) => {
              if (videoRef.current) videoRef.current.currentTime = seconds;
              setCurrent(seconds);
              timeRef.current = seconds;
              callbacks.current.onCheckpointClick?.(
                checkpoints?.find((checkpoint) => checkpoint.timestampSeconds === seconds)?.id ?? "",
              );
            }}
          />
          <div className={styles.timelineRow}>
            <span className={styles.time}>{formatVideoTime(current)}</span>
            <input
              className={styles.timeline}
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={0.1}
              value={Math.min(current, Math.max(1, duration))}
              aria-label="Seek video"
              onChange={(event) => {
                const value = Number(event.target.value);
                if (videoRef.current) videoRef.current.currentTime = value;
                setCurrent(value);
                timeRef.current = value;
              }}
            />
            <span className={styles.time}>{formatVideoTime(duration)}</span>
          </div>
          <div className={styles.controlRow}>
            <button type="button" className={styles.iconButton} onClick={togglePlay} aria-label={playing ? "Pause video" : "Play video"}>
              {playing ? <Pause size={19} /> : <Play size={19} />}
            </button>
            <button type="button" className={styles.iconButton} onClick={() => seekBy(-10)} aria-label="Seek back 10 seconds">
              <RotateCcw size={18} />
            </button>
            <button type="button" className={styles.iconButton} onClick={() => seekBy(10)} aria-label="Seek forward 10 seconds">
              <RotateCw size={18} />
            </button>
            <div className={styles.volume}>
              <button
                type="button"
                className={styles.iconButton}
                onClick={() => setMuted((value) => !value)}
                aria-label={muted ? "Unmute video" : "Mute video"}
              >
                {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                aria-label="Video volume"
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setVolume(value);
                  setMuted(value === 0);
                }}
              />
            </div>
            <span className={styles.spacer} />
            <label className={styles.selectLabel}>
              <span className={styles.srOnly}>Playback speed</span>
              <select value={rate} onChange={(event) => setRate(Number(event.target.value))} aria-label="Playback speed">
                {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((value) => (
                  <option key={value} value={value}>
                    {value}×
                  </option>
                ))}
              </select>
            </label>
            {descriptor.captions.length > 0 ? (
              <label className={styles.selectLabel}>
                <Captions size={17} aria-hidden="true" />
                <span className={styles.srOnly}>Captions</span>
                <select
                  value={captionIndex}
                  onChange={(event) => setCaptionIndex(Number(event.target.value))}
                  aria-label="Captions"
                >
                  <option value={-1}>CC off</option>
                  {descriptor.captions.map((track, index) => (
                    <option key={track.srclang} value={index}>
                      {track.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <button
              type="button"
              className={styles.iconButton}
              onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>
          </div>
        </div>
      )}

      {loading && !error && (
        <div className={styles.loading} aria-label="Loading video">
          <Loader2 size={28} className={styles.spin} />
        </div>
      )}
      {error && (
        <div className={styles.error} role="alert">
          <strong>Video unavailable</strong>
          <p>{error}</p>
          <button
            type="button"
            className={styles.retry}
            onClick={onRetry}
          >
            Try again
          </button>
        </div>
      )}
      </div>

      {playback.kind === "youtube" && (
        <div className={styles.youtubeFooter}>
          <CheckpointRail
            current={current}
            duration={duration}
            checkpoints={checkpoints}
            onSeek={(seconds) => {
              youtubePlayer()?.seekTo(seconds, true);
              callbacks.current.onCheckpointClick?.(
                checkpoints?.find((checkpoint) => checkpoint.timestampSeconds === seconds)?.id ?? "",
              );
            }}
          />
          <span className={styles.youtubeHint}>
            YouTube controls · {formatVideoTime(current)} / {formatVideoTime(duration)}
          </span>
        </div>
      )}
    </div>
  );
  },
);

export const VideoPlayer = forwardRef<VideoPlayerHandle, VideoPlayerProps>(
  function VideoPlayer(props, ref) {
    const [retryKey, setRetryKey] = useState(0);
    const playback = props.descriptor.playback;
    const playbackKey = playback
      ? playback.kind === "youtube"
        ? `youtube:${playback.videoId}`
        : `${playback.kind}:${playback.src}`
      : `unavailable:${props.descriptor.provider}`;
    return (
      <VideoPlayerInner
        key={`${playbackKey}:${retryKey}`}
        {...props}
        ref={ref}
        onRetry={() => setRetryKey((value) => value + 1)}
      />
    );
  },
);
