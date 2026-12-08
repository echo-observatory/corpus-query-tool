import { describe, expect, it } from "vitest";

import { cameraToViewport, viewportToCamera } from "../camera";

describe("viewportToCamera", () => {
  it("converts a viewport to a camera position", () => {
    expect(viewportToCamera("50,50,100")).toEqual({ x: 0.5, y: 0.5, ratio: 1 });
    expect(viewportToCamera("12.5,50,25")).toEqual({ x: 0.125, y: 0.5, ratio: 0.25 });
  });
});

describe("cameraToViewport", () => {
  it("gives the same viewport back", () => {
    for (const viewport of ["50,50,100", "14.3,57.9,28.1", "0,100,0.1"]) {
      expect(cameraToViewport(viewportToCamera(viewport))).toBe(viewport);
    }
  });

  it("stays in the map when the camera leaves it", () => {
    expect(cameraToViewport({ x: -0.2, y: 1.3, ratio: 1.5 })).toBe("0,100,100");
    expect(cameraToViewport({ x: 0.5, y: 0.5, ratio: 0.0001 })).toBe("50,50,0.1");
  });
});
