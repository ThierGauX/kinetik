import { useState } from "react";
import { preference, remember } from "./preferences";
import type { KinetikDocument } from "@kinetik/shared";

export function day(offset = 0, from = new Date()) {
  const d = new Date(from);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export const dateOf = (s: string) => new Date(s + "T12:00:00");
export type Task = {
  id: string;
  title: string;
  date: string;
  minutes: number;
  priority: boolean;
  done: boolean;
  doc: string;
  stage?: number;
  completed?: string;
};
export function readTasks(): Task[] {
  const data: unknown = JSON.parse(preference("planner") ?? "[]");
  if (
    !Array.isArray(data) ||
    !data.every(
      (t) =>
        t &&
        ["id", "title", "date", "doc"].every((k) => typeof t[k] === "string") &&
        typeof t.minutes === "number" &&
        typeof t.done === "boolean" &&
        typeof t.priority === "boolean",
    )
  )
    throw Error("Planning illisible");
  return data;
}
export function status(t: Task) {
  return t.done ? 3 : t.stage === 1 || t.stage === 2 ? t.stage : 0;
}
export function move(t: Task, n: number): Task {
  return {
    ...t,
    stage: n,
    done: n === 3,
    completed: n === 3 ? (t.completed ?? day()) : undefined,
  };
}
export function task(title: string, date = day(), minutes = 25): Task {
  return {
    title,
    date,
    minutes,
    done: false,
    doc: "",
    priority: false,
    id: crypto.randomUUID(),
  };
}
export function load<T>(key: string, fallback: T): T {
  try {
    const value = JSON.parse(preference(key) ?? "null");
    return value &&
      typeof value === "object" &&
      Array.isArray(value) === Array.isArray(fallback)
      ? value
      : fallback;
  } catch {
    return fallback;
  }
}
export function useSaved<T>(key: string, initial: T) {
  const [state, set] = useState(() => load(key, initial));
  function save(next: T) {
    const raw = preference(key);
    if (raw !== null && raw !== JSON.stringify(state)) {
      alert("Données modifiées ou illisibles. Rouvrez ce panneau.");
      return false;
    }
    if (!remember(key, JSON.stringify(next))) {
      alert("Stockage indisponible");
      return false;
    }
    set(next);
    return true;
  }
  return [state, save] as const;
}
export type Activity = {
  words: number;
  seconds: number;
  cards: number;
  cycles: number;
  subjects: string[];
};
export const zero: Activity = {
  words: 0,
  seconds: 0,
  cards: 0,
  cycles: 0,
  subjects: [],
};
export type History = Record<string, Activity>;
export function record(
  values: Partial<Omit<Activity, "subjects">>,
  subject?: string,
) {
  const data = load<History>("activity", {}),
    key = day(),
    old = data[key] ?? zero;
  data[key] = {
    words: old.words + (values.words ?? 0),
    seconds: old.seconds + (values.seconds ?? 0),
    cards: old.cards + (values.cards ?? 0),
    cycles: old.cycles + (values.cycles ?? 0),
    subjects: subject ? [...new Set([...old.subjects, subject])] : old.subjects,
  };
  remember("activity", JSON.stringify(data));
}
export function written(doc: KinetikDocument) {
  return doc.blocks.reduce(
    (n, b) =>
      n + ("content" in b ? (b.content.match(/\S+/gu)?.length ?? 0) : 0),
    0,
  );
}
export type Course = {
  id: string;
  title: string;
  weekday: number;
  start: string;
  end: string;
  room: string;
  teacher: string;
};
export type Holiday = { id: string; title: string; start: string; end: string };
export type Schedule = { courses: Course[]; holidays: Holiday[] };
export const emptySchedule: Schedule = { courses: [], holidays: [] };
export function classesOn(schedule: Schedule, date: string) {
  return schedule.holidays.some((h) => date >= h.start && date <= h.end)
    ? []
    : schedule.courses
        .filter((c) => c.weekday === dateOf(date).getDay())
        .sort((a, b) => a.start.localeCompare(b.start));
}
