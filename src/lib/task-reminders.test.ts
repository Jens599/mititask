import { describe, expect, test } from "bun:test";
import {
  reminderLabelFromMinutes,
  reminderMinutesFromSetting,
  reminderSettingFromMinutes,
} from "./task-reminders";

describe("task reminder settings", () => {
  test("uses the Google Calendar default when no override is stored", () => {
    expect(reminderSettingFromMinutes()).toBe("default");
    expect(reminderMinutesFromSetting("default")).toBeUndefined();
    expect(reminderLabelFromMinutes()).toBe("Use Google Calendar default");
  });

  test("maps no notification to an explicit empty override", () => {
    expect(reminderSettingFromMinutes(-1)).toBe("none");
    expect(reminderMinutesFromSetting("none")).toBe(-1);
  });

  test("supports the offered popup reminder intervals", () => {
    for (const minutes of [0, 10, 30, 60, 1440]) {
      expect(reminderMinutesFromSetting(String(minutes))).toBe(minutes);
    }
    expect(reminderLabelFromMinutes(1440)).toBe("1 day before");
    expect(reminderMinutesFromSetting("15")).toBeUndefined();
  });
});
