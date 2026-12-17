import { describe, expect, it } from "vitest";
import {
  VideoReferenceError,
  normalizeVideoReference,
  parseCaptionTracks,
  parseCloudflareStreamUid,
  parseHostedUrl,
  parseYouTubeId,
} from "../lib/video/providers";

const allowlist = ["https://media.example.com"];

describe("video provider references", () => {
  it("accepts the common YouTube URL shapes and bare IDs", () => {
    for (const value of [
      "dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
      "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
    ])
      expect(parseYouTubeId(value)).toBe("dQw4w9WgXcQ");
    expect(normalizeVideoReference("YOUTUBE", "https://youtu.be/dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    );
  });

  it("rejects non-YouTube hosts and malformed IDs", () => {
    for (const value of [
      "https://vimeo.com/123",
      "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=short",
      "dQw4w9WgXc",
    ])
      expect(parseYouTubeId(value)).toBeNull();
    expect(() => normalizeVideoReference("YOUTUBE", "https://vimeo.com/123")).toThrow(
      VideoReferenceError,
    );
  });

  it("normalizes Cloudflare Stream UIDs and customer URLs", () => {
    const uid = "0123456789abcdef0123456789abcdef";
    expect(parseCloudflareStreamUid(uid)).toBe(uid);
    expect(
      parseCloudflareStreamUid(`https://customer-demo.cloudflarestream.com/${uid}/watch`),
    ).toBe(uid);
    expect(parseCloudflareStreamUid("not-a-uid")).toBeNull();
    expect(normalizeVideoReference("CLOUDFLARE_STREAM", uid.toUpperCase())).toBe(uid);
  });

  it("enforces the hosted media allowlist and rejects unsafe URL forms", () => {
    expect(
      parseHostedUrl("https://media.example.com/lesson.mp4", { allowlist }),
    ).toBe("https://media.example.com/lesson.mp4");
    expect(() =>
      parseHostedUrl("https://media.example.com.evil.test/lesson.mp4", { allowlist }),
    ).toThrow(/not allowlisted/);
    expect(() => parseHostedUrl("javascript:alert(1)", { allowlist })).toThrow(/Unsafe/);
    expect(() => parseHostedUrl("data:video/mp4;base64,AAAA", { allowlist })).toThrow(/Unsafe/);
    expect(() =>
      parseHostedUrl("https://user:pass@media.example.com/lesson.mp4", { allowlist }),
    ).toThrow(/credentials/);
    expect(() =>
      parseHostedUrl("https://media.example.com/lesson.mp4#t=10", { allowlist }),
    ).toThrow(/fragment/);
  });

  it("permits local HTTP media only in development", () => {
    const options = {
      allowlist: ["http://localhost:3001"],
      appOrigin: "http://localhost:3000",
      allowLocalHttp: true,
    };
    expect(parseHostedUrl("/media/lesson.mp4", options)).toBe(
      "http://localhost:3000/media/lesson.mp4",
    );
    expect(parseHostedUrl("http://localhost:3001/lesson.mp4", options)).toBe(
      "http://localhost:3001/lesson.mp4",
    );
    expect(() =>
      parseHostedUrl("https://localhost:3001/lesson.mp4", { ...options, allowLocalHttp: false }),
    ).toThrow(/not allowlisted/);
    expect(() =>
      parseHostedUrl("http://media.example.com/lesson.mp4", {
        allowlist,
        allowLocalHttp: true,
      }),
    ).toThrow(/not allowlisted/);
  });

  it("validates caption tracks and requires unique languages", () => {
    const tracks = parseCaptionTracks(
      [
        {
          src: "https://media.example.com/captions-en.vtt",
          label: "English",
          srclang: "en",
          default: true,
        },
        {
          src: "https://media.example.com/captions-pt.vtt",
          label: "Português",
          srclang: "pt-BR",
          default: false,
        },
      ],
      { allowlist },
    );
    expect(tracks).toHaveLength(2);
    expect(tracks[0].default).toBe(true);
    expect(() =>
      parseCaptionTracks(
        [
          { src: "https://media.example.com/a.vtt", label: "A", srclang: "en" },
          { src: "https://media.example.com/b.vtt", label: "B", srclang: "en" },
        ],
        { allowlist },
      ),
    ).toThrow(/only once/);
    expect(() =>
      parseCaptionTracks([{ src: "javascript:alert(1)", label: "A", srclang: "en" }], {
        allowlist,
      }),
    ).toThrow(/Unsafe/);
  });
});
