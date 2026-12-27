"use client";

import type { ReactNode } from "react";
import type { TabKey } from "@/types/fitness";

interface TabBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
}

const tabs: { id: TabKey; name: string; icon: ReactNode }[] = [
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
    id: "journal",
    name: "记录",
    icon: (
      <>
        <path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21V3Z" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </>
    ),
  },
];

export default function TabBar({ activeTab, onSelectTab }: TabBarProps) {
  return (
    <nav className="app-tabbar" aria-label="模块导航">
      {tabs.map(({ id, name, icon }) => (
        <button
          key={id}
          type="button"
          className={activeTab === id ? "is-active" : undefined}
          data-module-target={id}
          aria-current={activeTab === id ? "page" : undefined}
          onClick={() => onSelectTab(id)}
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
