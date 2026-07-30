import { describe, expect, spyOn, test } from "bun:test";
import { XArray } from "./";

describe("array", () => {
  test("shuffle", () => {
    const items = [1, 2, 3, 4, 5];
    const shuffled = XArray.shuffle(items);
    expect(items).toEqual([1, 2, 3, 4, 5])
    expect(shuffled).toBeArray()
    expect(shuffled.length).toBe(items.length)
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items)
  })

  test("shuffle can leave an item where it was", () => {
    // Always drawing the top of the range turns every swap into a no-op, so
    // the identity permutation falls out — which is only reachable while the
    // range includes the current index. Sattolo's variant (`* i`) moves every
    // item without exception, so it could never produce this.
    const random = spyOn(Math, "random").mockReturnValue(0.999999);
    try {
      expect(XArray.shuffle([1, 2, 3, 4, 5])).toEqual([1, 2, 3, 4, 5])
    } finally {
      random.mockRestore();
    }
  })
})
