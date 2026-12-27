"use client";

import type { ReactNode } from "react";
import type { ModuleKey } from "@/types/fitness";

interface TabBarProps {
  activeModule: ModuleKey;
  onSelectModule: (moduleName: ModuleKey) => void;
}

const tabs: { id: ModuleKey; name: string; icon: ReactNode }[] = [
  {
    id: "training",
    name: "训练",
    icon: (
      <>
        <path d="M7 12h10M3 10v4M21 10v4" />
        <rect x="4" y="6" width="3" height="12" rx="1" />
        <rect x="17" y="6" width="3" height="12" rx="1" />
      </>
    ),
  },
  {
    id: "equipment",
    name: "器械",
    icon: <path d="M5 20V4h14v16M8 4v5h8V4M9 13h6M12 13v7M8 20h8" />,
  },
  {
    id: "stretch",
    name: "拉伸",
    icon: (
      <>
        <circle cx="12" cy="4" r="2" />
        <path d="m4 8 8 3 8-3M12 11v5m0 0-5 5m5-5 5 5" />
      </>
    ),
  },
  {
    id: "nutrition",
    name: "饮食",
    icon: (
      <path d="M3 11h18a9 9 0 0 1-18 0ZM8 21h8M8 8c-2-2 2-3 0-5m5 5c-2-2 2-3 0-5m4 8 4-8" />
    ),
  },
  {
    id: "ledger",
    name: "记账",
    icon: (
      <>
        <path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21V3Z" />
        <path d="m9 7 3 3 3-3m-6 4h6m-6 3h6m-3-4v6" />
      </>
    ),
  },
];

export default function TabBar({ activeModule, onSelectModule }: TabBarProps) {
  return (
    <nav className="app-tabbar" aria-label="模块导航">
      {tabs.map(({ id, name, icon }) => (
        <button
          key={id}
          type="button"
          className={activeModule === id ? "is-active" : undefined}
          data-module-target={id}
          aria-current={activeModule === id ? "page" : undefined}
          onClick={() => onSelectModule(id)}
        >
          <span aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {icon}
            </svg>
          </span>
          {name}
        </button>
      ))}
    </nav>
  );
}
