import { describe, expect, it } from "vitest";
import { canTransition, checkPickupDate, earliestDate, nextStatus, quoteCents, requiredLeadDays, validInscription } from "./rules";

describe("quote", () => {
  it("adds size, flavour, filling and decorations", () => {
    expect(quoteCents({ basePriceCents: 4500, flavorDeltaCents: 300, fillingDeltaCents: 200, decorationPricesCents: [1500, 800] })).toBe(7300);
    expect(quoteCents({ basePriceCents: 4500, flavorDeltaCents: 0, fillingDeltaCents: 0, decorationPricesCents: [] })).toBe(4500);
  });
});

describe("lead time", () => {
  it("is the size lead time plus the most complex decoration, not the sum", () => {
    expect(requiredLeadDays(3, [])).toBe(3);
    expect(requiredLeadDays(3, [1, 4, 2])).toBe(7);
  });
});

describe("collection date validation", () => {
  const rules = { leadDays: 3, closedWeekdays: "0,1", blackouts: ["2030-01-16"], maxAdvanceDays: 60 };
  const today = "2030-01-08"; // Tuesday
  it("rejects past dates and dates inside the lead time", () => {
    expect(checkPickupDate("2030-01-07", rules, today)).toBe("PAST");
    expect(checkPickupDate("2030-01-10", rules, today)).toBe("TOO_SOON"); // needs 3 days: 2030-01-11 is the earliest
    expect(checkPickupDate("2030-01-11", rules, today)).toBe("OK"); // Friday
  });
  it("rejects closed weekdays, blackout dates and dates too far ahead", () => {
    expect(checkPickupDate("2030-01-13", rules, today)).toBe("CLOSED"); // Sunday
    expect(checkPickupDate("2030-01-14", rules, today)).toBe("CLOSED"); // Monday
    expect(checkPickupDate("2030-01-16", rules, today)).toBe("BLACKOUT"); // Wednesday, holiday
    expect(checkPickupDate("2030-04-01", rules, today)).toBe("TOO_FAR");
    expect(checkPickupDate("tomorrow", rules, today)).toBe("BAD_DATE");
  });
  it("finds the earliest valid date, skipping closed days and blackouts", () => {
    expect(earliestDate(rules, today)).toBe("2030-01-11");
    expect(earliestDate({ ...rules, leadDays: 5 }, today)).toBe("2030-01-15"); // 13th/14th closed -> Tuesday 15th
    expect(earliestDate({ ...rules, leadDays: 7, blackouts: ["2030-01-15", "2030-01-16"] }, today)).toBe("2030-01-17");
  });
});

describe("inscription", () => {
  it("allows normal text up to 40 characters", () => {
    expect(validInscription("Happy Birthday Léa!")).toBe(true);
    expect(validInscription("")).toBe(true);
    expect(validInscription("x".repeat(41))).toBe(false);
  });
  it("rejects markup and symbols that cannot be piped on a cake", () => {
    expect(validInscription("<script>")).toBe(false);
    expect(validInscription("50% off \u0000")).toBe(false);
  });
});

describe("production workflow", () => {
  it("inquiry -> quote sent -> confirmed -> in production -> ready -> collected", () => {
    expect(nextStatus("INQUIRY")).toBe("QUOTE_SENT");
    expect(nextStatus("QUOTE_SENT")).toBe("CONFIRMED");
    expect(nextStatus("CONFIRMED")).toBe("IN_PRODUCTION");
    expect(nextStatus("IN_PRODUCTION")).toBe("READY");
    expect(nextStatus("READY")).toBe("COLLECTED");
    expect(nextStatus("COLLECTED")).toBeNull();
  });
  it("cannot skip stages; cancelling is blocked once production has started", () => {
    expect(canTransition("INQUIRY", "CONFIRMED")).toBe(false);
    expect(canTransition("CONFIRMED", "READY")).toBe(false);
    expect(canTransition("INQUIRY", "CANCELLED")).toBe(true);
    expect(canTransition("CONFIRMED", "CANCELLED")).toBe(true);
    expect(canTransition("IN_PRODUCTION", "CANCELLED")).toBe(false);
    expect(canTransition("COLLECTED", "INQUIRY")).toBe(false);
  });
});
