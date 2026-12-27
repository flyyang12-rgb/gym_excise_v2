"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { StretchItem, WarmupItem } from "@/types/fitness";
import sub from "./SubView.module.css";

type CarouselCardItem = StretchItem | WarmupItem;

interface StretchCardCarouselProps {
  id: string;
  items: CarouselCardItem[];
  warmup?: boolean;
  ariaLabel: string;
  prevLabel: string;
  nextLabel: string;
  resetKey: string;
  visible?: boolean;
}

function isWarmupItem(item: CarouselCardItem): item is WarmupItem {
  return "repetitions" in item;
}

export default function StretchCardCarousel({
  id,
  items,
  warmup = false,
  ariaLabel,
  prevLabel,
  nextLabel,
  resetKey,
  visible = true,
}: StretchCardCarouselProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedMediaIds, setFailedMediaIds] = useState<Record<string, boolean>>({});
  const [listHeight, setListHeight] = useState<number | undefined>(undefined);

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
      if (!list || !items.length) return;
      const slides = Array.from(list.querySelectorAll<HTMLElement>("[data-carousel-slide]"));
      if (!slides.length) return;
      const nextIndex = Math.max(0, Math.min(slides.length - 1, index));
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      setActiveIndex(nextIndex);
      list.scrollTo({
        left: slides[nextIndex].offsetLeft - slides[0].offsetLeft,
        behavior: instant || reduceMotion ? "instant" : "smooth",
      });
      requestAnimationFrame(() => syncHeight(nextIndex));
    },
    [items.length, syncHeight],
  );

  useEffect(() => {
    setActiveIndex(0);
    setFailedMediaIds({});
    setListHeight(undefined);
    const list = listRef.current;
    if (list) {
      list.scrollLeft = 0;
      list.querySelectorAll<HTMLDetailsElement>("details").forEach((details) => {
        details.open = false;
      });
    }
    requestAnimationFrame(() => syncHeight(0));
  }, [resetKey, items.length, syncHeight]);

  useEffect(() => {
    if (!visible) return;
    const handleResize = () => {
      const list = listRef.current;
      if (!list || !list.clientWidth) return;
      goToSlide(activeIndex, true);
    };
    const rafId = requestAnimationFrame(handleResize);
    window.addEventListener("resize", handleResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, [visible, activeIndex, goToSlide]);

  const handleScroll = () => {
    const list = listRef.current;
    if (!list) return;
    const slides = Array.from(list.querySelectorAll<HTMLElement>("[data-carousel-slide]"));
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
          slide.querySelectorAll<HTMLDetailsElement>("details").forEach((details) => {
            details.open = false;
          });
        }
      });
      setActiveIndex(nearest);
      syncHeight(nearest);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !items.length) return;
    const nextMap: Record<string, number> = {
      ArrowLeft: activeIndex - 1,
      ArrowRight: activeIndex + 1,
      Home: 0,
      End: items.length - 1,
    };
    const target = nextMap[event.key];
    if (target === undefined) return;
    event.preventDefault();
    goToSlide(target);
  };

  return (
    <>
      {items.length > 1 && (
        <div className={sub.stepBar}>
          <div
            className={sub.stepDots}
            aria-label="选择动作"
            style={{ "--step-count": items.length } as React.CSSProperties}
          >
            {items.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={`第 ${index + 1} 项：${item.title}`}
                aria-current={index === activeIndex ? "step" : undefined}
                onClick={() => goToSlide(index)}
              >
                {index + 1}
              </button>
            ))}
          </div>
          <span
            className={sub.stepCount}
            data-carousel-position=""
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {`${activeIndex + 1} / ${items.length}`}
          </span>
        </div>
      )}

      <div
        id={id}
        ref={listRef}
        className="stretch-list guide-carousel"
        role="region"
        aria-roledescription="轮播"
        aria-label={ariaLabel}
        tabIndex={0}
        style={listHeight ? { height: `${listHeight}px` } : undefined}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
      >
        {items.map((item, index) => {
          const isActive = index === activeIndex;
          const mediaFailed = Boolean(failedMediaIds[item.id]);
          const warmupItem = warmup && isWarmupItem(item) ? item : null;
          const stretchItem = !warmup && !isWarmupItem(item) ? item : null;

          return (
            <article
              key={item.id}
              className={`stretch-slide${warmup ? " is-warmup" : ""}`}
              data-stretch-slide={index}
              data-carousel-slide=""
              role="group"
              aria-roledescription="幻灯片"
              aria-label={`${index + 1} / ${items.length} · ${item.title}`}
              aria-hidden={!isActive}
              inert={!isActive ? true : undefined}
            >
              <header className="stretch-slide-head">
                <span className="stretch-number" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="stretch-item-heading">
                  <h3>{item.title}</h3>
                  <small>{item.area}</small>
                </div>
                <span className="stretch-hold">
                  {warmupItem
                    ? warmupItem.repetitions
                    : stretchItem
                      ? `${stretchItem.sides === 2 ? "每侧 " : ""}${stretchItem.seconds} 秒`
                      : ""}
                </span>
              </header>

              {item.media && (
                <figure className="stretch-media" data-stretch-figure="">
                  {!mediaFailed ? (
                    <picture>
                      <source media="(prefers-reduced-motion: reduce)" srcSet={item.media.poster} />
                      <img
                        src={item.media.src}
                        alt={item.media.alt}
                        width={180}
                        height={180}
                        loading="lazy"
                        decoding="async"
                        onLoad={() => {
                          if (isActive) syncHeight(index);
                        }}
                        onError={() =>
                          setFailedMediaIds((prev) => ({
                            ...prev,
                            [item.id]: true,
                          }))
                        }
                      />
                    </picture>
                  ) : null}
                  <div className="stretch-media-fallback" hidden={!mediaFailed}>
                    示范暂时无法加载，请按文字步骤做。
                  </div>
                </figure>
              )}

              <div className="stretch-memory-cue">
                <span>口诀</span>
                <strong>{item.memoryCue || item.cue}</strong>
              </div>

              {warmupItem && (warmupItem.tempo || warmupItem.breathing) ? (
                <div className="stretch-quick-facts" role="group" aria-label="热身节奏与呼吸">
                  {warmupItem.tempo ? (
                    <div className="stretch-quick-fact">
                      <span>节奏</span>
                      <strong>{warmupItem.tempo}</strong>
                    </div>
                  ) : null}
                  {warmupItem.breathing ? (
                    <div className="stretch-quick-fact">
                      <span>呼吸</span>
                      <strong>{warmupItem.breathing}</strong>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <p className="stretch-slide-note">{item.safetyNote || item.avoid}</p>

              <details
                className="stretch-slide-details"
                onToggle={() => requestAnimationFrame(() => syncHeight(activeIndex))}
              >
                <summary>动作细节</summary>
                <p className="stretch-cue">{item.cue}</p>
                <ol>
                  {item.steps.map((step, stepIndex) => (
                    <li key={stepIndex}>{step}</li>
                  ))}
                </ol>
                <p className="stretch-avoid">{item.avoid}</p>
                {item.media && (
                  <p className="stretch-avoid">
                    示范来源：
                    <a
                      href={item.media.attributionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {item.media.attribution}
                    </a>
                    {item.media.approximate && item.media.note
                      ? ` · 近似示范：${item.media.note}`
                      : ""}
                  </p>
                )}
              </details>
            </article>
          );
        })}
      </div>

      <div className={sub.navBar} hidden={items.length <= 1}>
        <button
          type="button"
          className={sub.navPrev}
          data-carousel-previous=""
          aria-label={prevLabel}
          aria-controls={id}
          disabled={activeIndex === 0}
          onClick={() => goToSlide(activeIndex - 1)}
        >
          上一项
        </button>
        <button
          type="button"
          className={sub.navNext}
          data-carousel-next=""
          aria-label={nextLabel}
          aria-controls={id}
          disabled={activeIndex >= items.length - 1}
          onClick={() => goToSlide(activeIndex + 1)}
        >
          下一项
        </button>
      </div>
    </>
  );
}
