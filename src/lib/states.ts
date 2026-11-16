/**
 * The eleven states of design/tenderly/states.json: enum, Mongolian label,
 * Lucide icon, border style and Tailwind classes bound to the state tokens.
 * Badge, StepCard, SignalCard and the money-trail stepper all read this map;
 * no component repeats a label. tests/states.test.ts checks it against the
 * JSON. CircleHelp and FileQuestion are CircleQuestionMark and
 * FileQuestionMark in the installed lucide-react (same glyphs, renamed).
 */
import {
  Circle,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleQuestionMark,
  CircleX,
  FileQuestionMark,
  Info,
  type LucideIcon,
  SearchCheck,
  SearchSlash,
  SearchX,
} from "lucide-react";
import type { SearchStatus, SignalCategory, SignalStatus, VerificationStatus } from "@/generated/prisma/enums";

export type StateKey = VerificationStatus | SignalStatus | SignalCategory | SearchStatus;
export type StateGroup = "verification" | "signalStatus" | "signalCategory" | "searchStatus";
export type BorderStyle = "solid" | "dashed" | "dotted";

export type StateDef = {
  group: StateGroup;
  /** Token name: --{token}-bg, --{token}-border, --{token}-text. */
  token: string;
  label: string;
  /** Lucide name as listed in states.json. */
  icon: string;
  Icon: LucideIcon;
  borderStyle: BorderStyle;
  /** Fill, border colour, border style and text colour, as Tailwind classes. */
  className: string;
};

export const STATES: Record<StateKey, StateDef> = {
  VERIFIED: {
    group: "verification",
    token: "verified",
    label: "Баталгаажсан",
    icon: "circle-check",
    Icon: CircleCheck,
    borderStyle: "solid",
    className: "bg-verified-bg border-verified-border border-solid text-verified-text",
  },
  UNVERIFIED: {
    group: "verification",
    token: "unverified",
    label: "Баталгаажаагүй",
    icon: "circle-dashed",
    Icon: CircleDashed,
    borderStyle: "solid",
    className: "bg-unverified-bg border-unverified-border border-solid text-unverified-text",
  },
  REJECTED: {
    group: "verification",
    token: "rejected",
    label: "Няцаагдсан",
    icon: "circle-x",
    Icon: CircleX,
    borderStyle: "solid",
    className: "bg-rejected-bg border-rejected-border border-solid text-rejected-text",
  },
  FIRED: {
    group: "signalStatus",
    token: "fired",
    label: "Илэрсэн",
    icon: "circle-dot",
    Icon: CircleDot,
    borderStyle: "solid",
    className: "bg-fired-bg border-fired-border border-solid text-fired-text",
  },
  NOT_FIRED: {
    group: "signalStatus",
    token: "not-fired",
    label: "Илрээгүй",
    icon: "circle",
    Icon: Circle,
    borderStyle: "solid",
    className: "bg-not-fired-bg border-not-fired-border border-solid text-not-fired-text",
  },
  NOT_COMPUTABLE: {
    group: "signalStatus",
    token: "not-computable",
    label: "Тооцох боломжгүй",
    icon: "circle-help",
    Icon: CircleQuestionMark,
    borderStyle: "dashed",
    className: "bg-not-computable-bg border-not-computable-border border-dashed text-not-computable-text",
  },
  ATTENTION: {
    group: "signalCategory",
    token: "attention",
    label: "Анхаарах",
    icon: "info",
    Icon: Info,
    borderStyle: "solid",
    className: "bg-attention-bg border-attention-border border-solid text-attention-text",
  },
  DATA_GAP: {
    group: "signalCategory",
    token: "data-gap",
    label: "Мэдээлэл дутуу",
    icon: "file-question",
    Icon: FileQuestionMark,
    borderStyle: "dashed",
    className: "bg-data-gap-bg border-data-gap-border border-dashed text-data-gap-text",
  },
  FOUND: {
    group: "searchStatus",
    token: "found",
    label: "Олдсон",
    icon: "search-check",
    Icon: SearchCheck,
    borderStyle: "solid",
    className: "bg-found-bg border-found-border border-solid text-found-text",
  },
  SEARCHED_NOT_FOUND: {
    group: "searchStatus",
    token: "searched-not-found",
    label: "Хайсан, олдоогүй",
    icon: "search-x",
    Icon: SearchX,
    borderStyle: "dashed",
    className: "bg-searched-not-found-bg border-searched-not-found-border border-dashed text-searched-not-found-text",
  },
  NOT_SEARCHED: {
    group: "searchStatus",
    token: "not-searched",
    label: "Хайгаагүй",
    icon: "search-slash",
    Icon: SearchSlash,
    borderStyle: "dotted",
    className: "bg-not-searched-bg border-not-searched-border border-dotted text-not-searched-text",
  },
};

/** Signal categories in display order (category badges lead a signal). */
export const SIGNAL_CATEGORIES: SignalCategory[] = ["ATTENTION", "DATA_GAP"];
/** Search states in display order, as the project-list filter offers them. */
export const SEARCH_STATES: SearchStatus[] = ["FOUND", "SEARCHED_NOT_FOUND", "NOT_SEARCHED"];
