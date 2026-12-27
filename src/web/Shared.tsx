import {
  createContext,
  useContext,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import { format } from "date-fns";
import type { Task } from "../types";
export const todayKey = (d: Date | number) => format(d, "yyyy-MM-dd");
export const sections = [
  "Overview",
  "Tasks",
  "Focus",
  "Gym",
  "Cycle",
  "Settings",
] as const;
export type Section = (typeof sections)[number];
export const UI = createContext({
  day: "",
  pickDay: (date: string) => {},
  nav: (section: Section) => {},
  edit: (task?: Task) => {},
  run: async (action: () => Promise<unknown>, success?: string) => false,
  toast: (text: string) => {},
});
export const useUI = () => useContext(UI);
const paths = {
  Overview: "M3 3h7v9H3z M14 3h7v5h-7z M3 16h7v5H3z M14 12h7v9h-7z",
  Tasks: "M4 6l2 2 3-4m3 2h9M4 13l2 2 3-4m3 2h9M4 20h4m4 0h9",
  Focus:
    "M19.5 14a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M12 14l3-4M9 2h6m-3 0v4m5 2 3-3",
  Gym: "M2 10v4m3-8v12m3-9v6m8-6v6m3-9v12m3-8v4M8 12h8",
  Cycle: "M19 14a7 7 0 1 1-14 0c0-4 7-12 7-12s7 8 7 12ZM9 15q0 2 2 2",
  Settings:
    "M4 6h7m5 0h4M4 12h2m5 0h9M4 18h8m5 0h3M16 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M11 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  Edit: "M4 16l12-12 4 4L8 20l-5 1zM14 6l4 4",
  Delete: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  Copy: "M8 8h13v13H8zM16 4H4v12",
  Expand: "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5",
  Collapse: "M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Card({
  title,
  children,
  extra,
  style = "",
}: {
  title?: string;
  children: ReactNode;
  extra?: ReactNode;
  style?: string;
}) {
  return (
    <section className={"panel " + style}>
      {title && (
        <div className="between">
          <h2>{title}</h2>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}
export function Modal({
  close,
  children,
  title,
}: {
  close: () => void;
  children: ReactNode;
  title: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="between">
        <h2>{title}</h2>
        <button
          type="button"
          className="plain"
          onClick={close}
          aria-label="Close"
        >
          ✕
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Toggle({
  label,
  value,
  change,
}: {
  label: string;
  value: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <label className="between switch">
      {label}
      <input
        role="switch"
        type="checkbox"
        checked={value}
        onChange={(e) => change(e.target.checked)}
      />
    </label>
  );
}
export function Select<T extends string>({
  label,
  value,
  choices,
  change,
}: {
  label: string;
  value: T;
  choices: readonly T[];
  change: (v: T) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value as T)}>
        {choices.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
