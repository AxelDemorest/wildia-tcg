import { describe, expect, it } from "vitest";
import { glideTransform } from "@/lib/boosters/glide";

describe("glideTransform(from, to)", () => {
  it("leaves a card that does not move where it is", () => {
    const place = { x: 100, y: 200, width: 160, rotate: 0 };
    expect(glideTransform(place, place)).toBe("translate(0px, 0px) rotate(0deg) scale(1)");
  });

  it("shifts, scales and turns a card back to where it showed", () => {
    expect(
      glideTransform(
        { x: 300, y: 250, width: 240, rotate: 0 },
        { x: 100, y: 200, width: 200, rotate: 0 },
      ),
    ).toBe("translate(200px, 50px) rotate(0deg) scale(1.2)");
  });

  it("shifts along the axes of a turned parent and cancels its turn", () => {
    // A parent turned a quarter clockwise: its x axis points down the screen, its y axis to the left.
    expect(
      glideTransform(
        { x: 110, y: 0, width: 100, rotate: 0 },
        { x: 100, y: 0, width: 100, rotate: 90 },
      ),
    ).toBe("translate(0px, -10px) rotate(-90deg) scale(1)");
  });
});
