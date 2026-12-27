"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { equipmentLibrary } from "@/data/plan-data";
import { formatNoteDate } from "@/lib/workout-utils";
import type {
  EquipmentKey,
  EquipmentView,
  GoalKey,
  TrainingNote,
} from "@/types/fitness";
import sub from "./SubView.module.css";

interface EquipmentModuleProps {
  overview: React.ReactNode;
  tools: React.ReactNode;
  active: boolean;
  view: EquipmentView;
  onViewChange: (view: EquipmentView) => void;
  goal: GoalKey;
  notes: TrainingNote[];
  jumpRequest: { key: EquipmentKey; nonce: number } | null;
  onAddNote: (text: string) => void;
  onOpenBmi: () => void;
}

export default function EquipmentModule({
  overview,
  tools,
  active,
  view,
  onViewChange,
  goal,
  notes,
  jumpRequest,
  onAddNote,
  onOpenBmi,
}: EquipmentModuleProps) {
  const order = useMemo<EquipmentKey[]>(
    () =>
      goal === "fatLoss"
        ? ["treadmill", "bike", "cable", "dumbbell"]
        : [
            "treadmill",
            "elliptical",
            "bike",
            "cable",
            "smith",
            "bench",
            "dumbbell",
          ],
    [goal],
  );

  const listRef = useRef<HTMLDivElement | null>(null);
  const chipStripRef = useRef<HTMLDivElement | null>(null);
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);
  const handledJumpRef = useRef<number | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [listHeight, setListHeight] = useState<number | undefined>(undefined);
  const [highlightedKey, setHighlightedKey] = useState<EquipmentKey | null>(
    null,
  );
  const [noteFormOpen, setNoteFormOpen] = useState(false);
  const [noteText, setNoteText] = useState("");

  const visible = active && view === "guide";

  const syncHeight = useCallback((index: number) => {
    const list = listRef.current;
    if (!list || !list.clientWidth) return;
    const slides = list.querySelectorAll<HTMLElement>("[data-carousel-slide]");
    const height = slides[index]?.offsetHeight;
    if (height) setListHeight(height);
  }, []);

  const goToSlide = useCallback(
    (index: number, instant = false) => {
      const list = listRef.current;
      if (!list || !order.length) return;
      const slides = Array.from(
        list.querySelectorAll<HTMLElement>("[data-carousel-slide]"),
      );
      if (!slides.length) return;
      const nextIndex = Math.max(0, Math.min(slides.length - 1, index));
      const reduceMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      )?.matches;
      setActiveIndex(nextIndex);
      list.scrollTo({
        left: slides[nextIndex].offsetLeft - slides[0].offsetLeft,
        behavior: instant || reduceMotion ? "instant" : "smooth",
      });
      requestAnimationFrame(() => syncHeight(nextIndex));
    },
    [order.length, syncHeight],
  );

  // 目标切换时回到第一项
  useEffect(() => {
    setActiveIndex(0);
    setListHeight(undefined);
    const list = listRef.current;
    if (list) {
      list.scrollLeft = 0;
      list
        .querySelectorAll<HTMLDetailsElement>("details")
        .forEach((details) => {
          details.open = false;
        });
    }
    requestAnimationFrame(() => syncHeight(0));
  }, [goal, syncHeight]);

  // 页面显示 / 窗口尺寸变化时同步轮播定位与高度
  useEffect(() => {
    if (!visible) return;
    const syncLayout = () => {
      const list = listRef.current;
      if (!list || !list.clientWidth) return;
      goToSlide(activeIndex, true);
    };
    const rafId = requestAnimationFrame(syncLayout);
    window.addEventListener("resize", syncLayout);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncLayout);
    };
  }, [visible, activeIndex, goToSlide]);

  // 从动作卡“看XX器械”跳转并高亮对应器械卡；实际定位完成后再消费 nonce，不重放也不丢跳转。
  useEffect(() => {
    if (!visible || !jumpRequest) return;
    if (handledJumpRef.current === jumpRequest.nonce) return;
    const index = order.indexOf(jumpRequest.key);
    if (index < 0) return;

    const rafId = requestAnimationFrame(() => {
      handledJumpRef.current = jumpRequest.nonce;
      goToSlide(index, true);
      setHighlightedKey(jumpRequest.key);
    });

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [visible, jumpRequest, order, goToSlide]);

  // 切换器械时横向把当前选中芯片滚到可见居中位置，不动页面纵向滚动
  useEffect(() => {
    if (!visible) return;
    const strip = chipStripRef.current;
    if (!strip || !strip.clientWidth) return;
    const btn = strip.children[activeIndex] as HTMLElement | undefined;
    if (!btn) return;
    const targetLeft = Math.max(
      0,
      btn.offsetLeft - (strip.clientWidth - btn.offsetWidth) / 2,
    );
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    )?.matches;
    strip.scrollTo({
      left: targetLeft,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [visible, activeIndex]);

  // 高亮生命周期独立管理，离开页面或超时后可靠清除。
  useEffect(() => {
    if (!highlightedKey) return;
    const timer = window.setTimeout(() => setHighlightedKey(null), 2200);
    return () => window.clearTimeout(timer);
  }, [highlightedKey]);

  const handleScroll = () => {
    if (!visible) return;
    const list = listRef.current;
    if (!list || !list.clientWidth) return;
    const slides = Array.from(
      list.querySelectorAll<HTMLElement>("[data-carousel-slide]"),
    );
    if (!slides.length) return;
    const origin = slides[0].offsetLeft;
    const nearest = slides.reduce(
      (best, slide, idx) =>
        Math.abs(slide.offsetLeft - origin - list.scrollLeft) <
        Math.abs(slides[best].offsetLeft - origin - list.scrollLeft)
          ? idx
          : best,
      0,
    );
    if (nearest !== activeIndex) {
      slides.forEach((slide, idx) => {
        if (idx !== nearest) {
          slide
            .querySelectorAll<HTMLDetailsElement>("details")
            .forEach((details) => {
              details.open = false;
            });
        }
      });
      setActiveIndex(nearest);
      syncHeight(nearest);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !order.length) return;
    const target = {
      ArrowLeft: activeIndex - 1,
      ArrowRight: activeIndex + 1,
      Home: 0,
      End: order.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    goToSlide(target);
  };

  const recentNotes = useMemo(() => {
    const fiveDaysAgo = Date.now() - 5 * 24 * 60 * 60 * 1000;
    return notes
      .slice()
      .filter((note) => new Date(note.createdAt).getTime() >= fiveDaysAgo)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 5);
  }, [notes]);

  const handleNoteSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = noteText.replace(/\s+/g, " ").trim();
    if (!cleaned) {
      noteInputRef.current?.focus();
      return;
    }
    onAddNote(cleaned.slice(0, 120));
    setNoteText("");
    setNoteFormOpen(false);
  };

  return (
    <section
      className={`app-module app-module-page${active ? " is-active" : ""}`}
      data-module="equipment"
      aria-label="器械模块"
      hidden={!active}
    >
      <div className={sub.topBar}>
        <div
          className={sub.seg}
          role="group"
          aria-label="器械页切换"
        >
          <button
            type="button"
            data-equipment-view="guide"
            aria-pressed={view === "guide"}
            onClick={() => onViewChange("guide")}
          >
            器械指南
          </button>
          <button
            type="button"
            data-equipment-view="account"
            aria-pressed={view === "account"}
            onClick={() => onViewChange("account")}
          >
            概览与账号
          </button>
        </div>
      </div>

      <section
        className={`equipment-panel ${sub.flatStage}`}
        hidden={view !== "guide"}
      >
        <div
          ref={chipStripRef}
          className={sub.chipStrip}
          role="group"
          aria-label="选择器械"
        >
          {order.map((key, index) => (
            <button
              key={key}
              type="button"
              aria-pressed={index === activeIndex}
              onClick={() => goToSlide(index)}
            >
              {equipmentLibrary[key].name}
            </button>
          ))}
        </div>

        <div
          ref={listRef}
          id="equipmentGrid"
          className="equipment-grid guide-carousel"
          role="region"
          aria-roledescription="轮播"
          aria-label="器械卡片，可左右切换"
          tabIndex={0}
          style={listHeight ? { height: `${listHeight}px` } : undefined}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
        >
          {order.map((key, index) => {
            const item = equipmentLibrary[key];
            const isSlideActive = index === activeIndex;
            const isHighlighted = highlightedKey === key;
            return (
              <article
                key={key}
                className={`equipment-card${isHighlighted ? " is-highlighted" : ""}`}
                id={`equipment-${key}`}
                data-carousel-slide=""
                role="group"
                aria-roledescription="幻灯片"
                aria-label={`${index + 1} / ${order.length} · ${item.name}`}
                aria-hidden={!isSlideActive}
                inert={!isSlideActive ? true : undefined}
              >
                <header className="equipment-head">
                  <h3>{item.name}</h3>
                  <span className="stretch-number" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </header>
                <img
                  className="equipment-image"
                  src={item.image}
                  alt={item.name}
                  loading="lazy"
                  decoding="async"
                  onLoad={() => {
                    if (visible && isSlideActive) syncHeight(index);
                  }}
                />
                <div className="equipment-content">
                  <p className="equipment-purpose">
                    {item.useFor.slice(0, 2).join(" · ")}
                  </p>
                  <div className="stretch-memory-cue">
                    <span>要点</span>
                    <strong>{item.standard}</strong>
                  </div>
                  <details
                    className="stretch-slide-details"
                    onToggle={() =>
                      requestAnimationFrame(() => syncHeight(activeIndex))
                    }
                  >
                    <summary>使用说明</summary>
                    <p>{item.simple}</p>
                    <div className="equipment-tags">
                      {item.useFor.map((entry) => (
                        <span key={entry} className="pill">
                          {entry}
                        </span>
                      ))}
                    </div>
                  </details>
                </div>
              </article>
            );
          })}
        </div>

        <div
          id="equipmentNavigation"
          className="guide-carousel-controls"
          hidden={!order.length}
        >
          <span
            data-carousel-position=""
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {order.length ? `${activeIndex + 1} / ${order.length}` : ""}
          </span>
          <button
            type="button"
            data-carousel-previous=""
            aria-label="上一器械"
            aria-controls="equipmentGrid"
            disabled={activeIndex === 0}
            onClick={() => goToSlide(activeIndex - 1)}
          >
            ←
          </button>
          <button
            type="button"
            data-carousel-next=""
            aria-label="下一器械"
            aria-controls="equipmentGrid"
            disabled={activeIndex >= order.length - 1}
            onClick={() => goToSlide(activeIndex + 1)}
          >
            →
          </button>
        </div>
      </section>

      {/* 持续挂载，仅通过 hidden 控制可见性，确保 DataTools 后台同步不中断。 */}
      <section
        className={`training-notes-panel training-notes-merged ${sub.accountPanel}`}
        aria-labelledby="trainingNotesTitle"
        hidden={view !== "account"}
      >
        {overview}
        <div className="training-notes-head">
          <div>
            <h3 id="trainingNotesTitle">近 5 天小记</h3>
          </div>
          <button
            id="noteAddButton"
            className="note-add-button"
            type="button"
            aria-expanded={noteFormOpen}
            aria-controls="noteForm"
            onClick={() => {
              const nextOpen = !noteFormOpen;
              setNoteFormOpen(nextOpen);
              if (nextOpen) {
                window.setTimeout(() => noteInputRef.current?.focus(), 60);
              }
            }}
          >
            <span aria-hidden="true">+</span> 写小记
          </button>
        </div>

        <form
          id="noteForm"
          className="note-form"
          hidden={!noteFormOpen}
          onSubmit={handleNoteSubmit}
        >
          <label htmlFor="noteInput">今天的训练记录</label>
          <textarea
            ref={noteInputRef}
            id="noteInput"
            rows={2}
            maxLength={120}
            placeholder="记一下重量、组数或感受"
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
          />
          <div className="note-form-actions">
            <button
              id="noteCancelButton"
              className="note-ghost-button"
              type="button"
              onClick={() => {
                setNoteText("");
                setNoteFormOpen(false);
              }}
            >
              取消
            </button>
            <button className="note-save-button" type="submit">
              保存
            </button>
          </div>
        </form>

        <div id="noteList" className="note-list" aria-live="polite">
          {!recentNotes.length ? (
            <p className="note-empty">还没有小记</p>
          ) : (
            recentNotes.map((note) => (
              <article key={note.id} className="note-item">
                <span className="note-date">
                  {formatNoteDate(note.createdAt)}
                </span>
                <p className="note-text">{note.text}</p>
              </article>
            ))
          )}
        </div>

        <div className="training-tools" aria-label="训练工具">
          <button
            id="bmiOpenButton"
            className="module-action-button module-action-button-light"
            type="button"
            onClick={onOpenBmi}
          >
            BMI 数据
          </button>
          {tools}
        </div>
      </section>
    </section>
  );
}
