"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { equipmentLibrary } from "@/data/plan-data";
import { formatNoteDate } from "@/lib/workout-utils";
import type { EquipmentKey, GoalKey, TrainingNote } from "@/types/fitness";

interface EquipmentModuleProps {
  overview: React.ReactNode;
  tools: React.ReactNode;
  active: boolean;
  goal: GoalKey;
  notes: TrainingNote[];
  jumpRequest: { key: EquipmentKey; nonce: number } | null;
  onAddNote: (text: string) => void;
  onOpenAi: () => void;
  onOpenBmi: () => void;
}

export default function EquipmentModule({
  overview,
  tools,
  active,
  goal,
  notes,
  jumpRequest,
  onAddNote,
  onOpenAi,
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
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [listHeight, setListHeight] = useState<number | undefined>(undefined);
  const [highlightedKey, setHighlightedKey] = useState<EquipmentKey | null>(
    null,
  );
  const [noteFormOpen, setNoteFormOpen] = useState(false);
  const [noteText, setNoteText] = useState("");

  const syncHeight = useCallback((index: number) => {
    const list = listRef.current;
    if (!list) return;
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
    if (!active) return;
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
  }, [active, activeIndex, goToSlide]);

  // 从动作卡“看XX器械”跳转并高亮对应器械卡
  useEffect(() => {
    if (!jumpRequest) return;
    const index = order.indexOf(jumpRequest.key);
    if (index < 0) return;

    const rafId = requestAnimationFrame(() => {
      goToSlide(index, true);
      setHighlightedKey(jumpRequest.key);
      window.setTimeout(() => {
        document
          .querySelector(`#equipment-${jumpRequest.key}`)
          ?.scrollIntoView({
            behavior: "smooth",
            block: "center",
            inline: "nearest",
          });
      }, 80);
    });

    const clearHighlight = window.setTimeout(
      () => setHighlightedKey(null),
      2200,
    );
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(clearHighlight);
    };
  }, [jumpRequest, order, goToSlide]);

  const handleScroll = () => {
    const list = listRef.current;
    if (!list) return;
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
      <section className="equipment-panel secondary-section">
        <div className="section-head module-page-head">
          <div>
            <h2>训练器械</h2>
          </div>
          <button
            id="aiObserveButton"
            className="module-action-button"
            type="button"
            onClick={onOpenAi}
          >
            AI 问答
          </button>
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
                    if (isSlideActive) syncHeight(index);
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

      <aside className="training-reminder" aria-label="训练提示">
        <span>训练提示</span>
        <p>每组做稳，组间按需休息。</p>
      </aside>

      <section
        className="training-notes-panel training-notes-merged"
        aria-labelledby="trainingNotesTitle"
      >
        {overview}
        <div className="training-notes-head">
          <div>
            <p className="panel-tag">训练记录</p>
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
            rows={3}
            maxLength={120}
            placeholder="比如：深蹲用了多少重量，完成了几组。"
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
            <p className="note-empty">
              还没有小记，记一下今天的重量、组数或感受。
            </p>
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
