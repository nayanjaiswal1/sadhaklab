import { expect, it } from "vite-plus/test";
import { localToday } from "@/lib/local-datetime";

it("gives the viewer's own calendar day, not the UTC one", () => {
  expect(localToday(new Date(2027, 0, 1, 0, 5))).toBe("2027-01-01");
  expect(localToday(new Date(2027, 0, 1, 23, 55))).toBe("2027-01-01");
});
