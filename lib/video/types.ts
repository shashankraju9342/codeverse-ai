export const VIDEO_PROVIDERS = ["YOUTUBE", "HOSTED", "CLOUDFLARE_STREAM"] as const;

export type VideoProvider = (typeof VIDEO_PROVIDERS)[number];

export type CaptionTrack = {
  src: string;
  label: string;
  srclang: string;
  default: boolean;
};

export type VideoPlayback =
  | { kind: "youtube"; videoId: string; embedUrl: string }
  | { kind: "file"; src: string }
  | { kind: "hls"; src: string };

export type VideoPlaybackDescriptor = {
  provider: VideoProvider;
  playback: VideoPlayback | null;
  thumbnailUrl: string | null;
  captions: CaptionTrack[];
  unavailable: string | null;
};

export const CHECKPOINT_KINDS = [
  "MCQ",
  "TRUE_FALSE",
  "SHORT_ANSWER",
  "CODING",
  "KNOWLEDGE_CHECK",
] as const;

export type CheckpointKind = (typeof CHECKPOINT_KINDS)[number];

export const QUESTION_CHECKPOINT_KINDS: CheckpointKind[] = [
  "MCQ",
  "TRUE_FALSE",
  "SHORT_ANSWER",
  "KNOWLEDGE_CHECK",
];

export type PublicCheckpoint = {
  id: string;
  timestampSeconds: number;
  kind: CheckpointKind;
  prompt: string;
  options: string[];
  required: boolean;
  passed: boolean;
  attempts: number;
  exerciseId: string | null;
};

export type VideoProgressView = {
  positionSeconds: number;
  durationSeconds: number | null;
  watchedSeconds: number;
  maxPositionSeconds: number;
  percent: number;
  completed: boolean;
  completedAt: string | null;
  lastPlayedAt: string | null;
};

export type VideoGate = {
  ready: boolean;
  required: boolean;
  videoComplete: boolean;
  checkpointsComplete: boolean;
  requiredCheckpoints: number;
  passedRequiredCheckpoints: number;
  threshold: number;
  percent: number;
  message: string | null;
};

export type LessonVideoView = {
  id: string;
  provider: VideoProvider;
  title: string;
  description: string;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  captions: CaptionTrack[];
  playback: VideoPlayback | null;
  unavailable: string | null;
  completionThreshold: number;
  required: boolean;
  checkpoints: PublicCheckpoint[];
};

export type LessonVideoState = {
  lessonId: string;
  video: LessonVideoView | null;
  progress: VideoProgressView | null;
  gate: VideoGate;
};

export const emptyVideoGate: VideoGate = {
  ready: true,
  required: false,
  videoComplete: true,
  checkpointsComplete: true,
  requiredCheckpoints: 0,
  passedRequiredCheckpoints: 0,
  threshold: 90,
  percent: 0,
  message: null,
};
