export const TASK_REMINDER_OPTIONS = [
  { value: "default", label: "Use Google Calendar default" },
  { value: "none", label: "No notification" },
  { value: "0", label: "At event time" },
  { value: "10", label: "10 minutes before" },
  { value: "30", label: "30 minutes before" },
  { value: "60", label: "1 hour before" },
  { value: "1440", label: "1 day before" },
] as const;

export function reminderSettingFromMinutes(minutes?: number) {
  if (minutes === undefined) return "default";
  if (minutes === -1) return "none";
  return String(minutes);
}

export function reminderMinutesFromSetting(setting: string) {
  if (setting === "default") return undefined;
  if (setting === "none") return -1;
  const minutes = Number(setting);
  return [0, 10, 30, 60, 1440].includes(minutes) ? minutes : undefined;
}

export function reminderLabelFromMinutes(minutes?: number) {
  const value = reminderSettingFromMinutes(minutes);
  return TASK_REMINDER_OPTIONS.find((option) => option.value === value)?.label ??
    TASK_REMINDER_OPTIONS[0].label;
}
