"use client";

import type { ModuleKey } from "@/types/fitness";

interface TabBarProps {
  activeModule: ModuleKey;
  onSelectModule: (moduleName: ModuleKey) => void;
}

export default function TabBar({ activeModule, onSelectModule }: TabBarProps) {
  return (
    <nav className="app-tabbar" aria-label="模块导航">
      <button
        type="button"
        className={activeModule === "training" ? "is-active" : undefined}
        data-module-target="training"
        aria-current={activeModule === "training" ? "page" : undefined}
        onClick={() => onSelectModule("training")}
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
            <path d="M7 12h10M3 10v4M21 10v4" />
            <rect x="4" y="6" width="3" height="12" rx="1" />
            <rect x="17" y="6" width="3" height="12" rx="1" />
          </svg>
        </span>
        训练
      </button>
      <button
        type="button"
        className={activeModule === "equipment" ? "is-active" : undefined}
        data-module-target="equipment"
        aria-current={activeModule === "equipment" ? "page" : undefined}
        onClick={() => onSelectModule("equipment")}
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
            <path d="M5 20V4h14v16M8 4v5h8V4M9 13h6M12 13v7M8 20h8" />
          </svg>
        </span>
        器械
      </button>
      <button
        type="button"
        className={activeModule === "stretch" ? "is-active" : undefined}
        data-module-target="stretch"
        aria-current={activeModule === "stretch" ? "page" : undefined}
        onClick={() => onSelectModule("stretch")}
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
            <circle cx="12" cy="4" r="2" />
            <path d="m4 8 8 3 8-3M12 11v5m0 0-5 5m5-5 5 5" />
          </svg>
        </span>
        拉伸
      </button>
      <button
        type="button"
        className={activeModule === "nutrition" ? "is-active" : undefined}
        data-module-target="nutrition"
        aria-current={activeModule === "nutrition" ? "page" : undefined}
        onClick={() => onSelectModule("nutrition")}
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
            <path d="M3 11h18a9 9 0 0 1-18 0ZM8 21h8M8 8c-2-2 2-3 0-5m5 5c-2-2 2-3 0-5m4 8 4-8" />
          </svg>
        </span>
        饮食
      </button>
    </nav>
  );
}
