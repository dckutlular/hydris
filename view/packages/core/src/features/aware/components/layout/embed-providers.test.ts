import { describe, expect, it } from "vitest";

import { canEmbedFullscreen, toEmbedUrl, toYouTubeCameraUrl } from "./embed-providers";

describe("embed providers", () => {
  it("turns video pages into their embed URLs", () => {
    expect(toEmbedUrl("https://www.youtube.com/live/aB1yRz0HhdY?si=x")).toBe(
      "https://www.youtube.com/embed/aB1yRz0HhdY",
    );
    expect(toEmbedUrl("https://www.youtube.com/watch?v=abc&t=3")).toBe(
      "https://www.youtube.com/embed/abc",
    );
    expect(toEmbedUrl("https://youtu.be/xyz")).toBe("https://www.youtube.com/embed/xyz");
    expect(toEmbedUrl("https://vimeo.com/42")).toBe("https://player.vimeo.com/video/42");
  });

  it("leaves other pages as they are", () => {
    expect(toEmbedUrl("https://example.com/cam")).toBe("https://example.com/cam");
  });

  it("allows fullscreen for known providers and our own pages only", () => {
    expect(canEmbedFullscreen("https://youtu.be/xyz", "https://node.local")).toBe(true);
    expect(canEmbedFullscreen("/plugin/x", "https://node.local")).toBe(true);
    expect(canEmbedFullscreen("https://example.com/cam", "https://node.local")).toBe(false);
  });

  it("turns YouTube links and embed codes into a muted autoplay URL", () => {
    const cameraUrl = "https://www.youtube.com/embed/VAS9A0LRGHA?autoplay=1&mute=1";

    for (const input of [
      "https://www.youtube.com/watch?v=VAS9A0LRGHA",
      "https://www.youtube.com/watch?app=desktop&v=VAS9A0LRGHA",
      "https://www.youtube.com/live/VAS9A0LRGHA?si=x",
      "https://youtu.be/VAS9A0LRGHA",
      '<iframe width="560" src="https://www.youtube.com/embed/VAS9A0LRGHA?si=x"></iframe>',
    ]) {
      expect(toYouTubeCameraUrl(input)).toBe(cameraUrl);
    }

    expect(toYouTubeCameraUrl("https://example.com/cam")).toBeNull();
    expect(toEmbedUrl(cameraUrl)).toBe(cameraUrl);
    expect(canEmbedFullscreen(cameraUrl, "https://node.local")).toBe(true);
  });
});
