"use client";

import ui from "../Records.module.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getWorkoutStretches } from "@/data/stretch-guide";
import { getStretchSummary } from "@/lib/workout-utils";
import type { PlanWorkout } from "@/types/fitness";

interface StretchModalProps {
  open: boolean;
  automatic: boolean;
  workout: PlanWorkout | null;
  mediaEnabled: boolean;
  onNutrition: () => void;
  onClose: () => void;
}

export default function StretchModal({
  open,
  automatic,
  workout,
  mediaEnabled,
  onNutrition,
  onClose,
}: StretchModalProps) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [failedMediaIds, setFailedMediaIds] = useState<Record<string, boolean>>(
    {},
  );

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const isRecovery = workout?.type === "recovery";
  const items = useMemo(
    () => (workout ? getWorkoutStretches(workout, { mediaEnabled }) : []),
    [workout, mediaEnabled],
  );

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      setSlideIndex(0);
      setFailedMediaIds({});
      requestAnimationFrame(() => {
        if (scrollContainerRef.current)
          scrollContainerRef.current.scrollTop = 0;
        if (listRef.current) listRef.current.scrollLeft = 0;
        closeButtonRef.current?.focus({ preventScroll: true });
      });
      return;
    }
    if (rendered) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 180);
      return () => window.clearTimeout(timer);
    }
  }, [open, rendered]);

  const goToSlide = useCallback(
    (index: number) => {
      const list = listRef.current;
      if (!list || !items.length) return;
      const slides = Array.from(
        list.querySelectorAll<HTMLElement>("[data-stretch-slide]"),
      );
      if (!slides.length) return;
      const nextIndex = Math.max(0, Math.min(slides.length - 1, index));
      const reduceMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      )?.matches;
      setSlideIndex(nextIndex);
      list.scrollTo({
        left: slides[nextIndex].offsetLeft - slides[0].offsetLeft,
        behavior: reduceMotion ? "instant" : "smooth",
      });
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    },
    [items.length],
  );

  useEffect(() => {
    if (!rendered || !open) return;
    const handleResize = () => {
      const list = listRef.current;
      if (!list) return;
      const slides = Array.from(
        list.querySelectorAll<HTMLElement>("[data-stretch-slide]"),
      );
      if (slides.length && slides[slideIndex]) {
        list.scrollTo({
          left: slides[slideIndex].offsetLeft - slides[0].offsetLeft,
          behavior: "instant",
        });
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [rendered, open, slideIndex]);

  if (!rendered || !workout) return null;

  const hasSlides = items.length > 0;
  const isLast = slideIndex >= items.length - 1;
  const modalTitle = isRecovery
    ? "恢复日"
    : automatic
      ? "训练完成，拉伸一下"
      : "练后拉伸";

  const handleScroll = () => {
    const list = listRef.current;
    if (!list) return;
    const slides = Array.from(
      list.querySelectorAll<HTMLElement>("[data-stretch-slide]"),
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
    if (nearest !== slideIndex) {
      slides.forEach((slide, idx) => {
        if (idx !== nearest) {
          slide
            .querySelectorAll<HTMLDetailsElement>("details")
            .forEach((details) => {
              details.open = false;
            });
        }
      });
      setSlideIndex(nearest);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !items.length) return;
    const target = {
      ArrowLeft: slideIndex - 1,
      ArrowRight: slideIndex + 1,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    goToSlide(target);
  };

  return (
    <div
      id="stretchModal"
      className={`bmi-modal stretch-modal${closing ? " is-closing" : ""}`}
      aria-hidden={!open}
    >
      <div
        id="stretchModalBackdrop"
        className="bmi-modal-backdrop"
        onClick={onClose}
      />
      <section
        className="bmi-modal-panel stretch-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stretchTitle"
        aria-describedby={isRecovery ? "stretchList" : "stretchSafety"}
      >
        <header className="bmi-modal-head stretch-modal-head">
          <div className="stretch-heading">
            <div className="stretch-heading-meta">
              <p className="panel-tag" id="stretchContext">
                {`${workout.day} · ${workout.title}`}
              </p>
              <p
                id="stretchSummary"
                className="stretch-summary"
                hidden={isRecovery}
              >
                {isRecovery ? "" : getStretchSummary(items)}
              </p>
            </div>
            <h2 id="stretchTitle">{modalTitle}</h2>
          </div>
          <button
            ref={closeButtonRef}
            id="stretchModalClose"
            className="bmi-modal-close"
            type="button"
            aria-label="关闭拉伸安排"
            onClick={onClose}
          >
            关闭
          </button>
        </header>

        <div ref={scrollContainerRef} className="stretch-modal-scroll">
          <p id="stretchSafety" className="stretch-safety" hidden={isRecovery}>
            先慢走或慢踩几分钟，再保持每个拉伸姿势约 30
            秒，不跟着动图反复做。站姿或坐稳凳子即可，无需瑜伽垫；疼痛或麻木就停。有氧训练已含降速段，无需重复。
          </p>
          <div
            id="stretchList"
            ref={listRef}
            className="stretch-list stretch-carousel"
            role="region"
            aria-label="拉伸动作，可左右切换"
            aria-roledescription="轮播"
            tabIndex={0}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
          >
            {isRecovery ? (
              <p className="stretch-rest-message">
                休息是为了更好的下一次全神贯注
              </p>
            ) : (
              items.map((item, index) => {
                const isActive = index === slideIndex;
                const mediaFailed = Boolean(failedMediaIds[item.id]);
                return (
                  <article
                    key={item.id}
                    className="stretch-slide"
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
                        {`${item.sides === 2 ? "每侧 " : ""}${item.seconds} 秒`}
                      </span>
                    </header>

                    {item.media ? (
                      <figure className="stretch-media" data-stretch-figure="">
                        {!mediaFailed ? (
                          <picture>
                            <source
                              media="(prefers-reduced-motion: reduce)"
                              srcSet={item.media.poster}
                            />
                            <img
                              src={item.media.src}
                              alt={item.media.alt}
                              width={180}
                              height={180}
                              loading="lazy"
                              decoding="async"
                              onError={() =>
                                setFailedMediaIds((prev) => ({
                                  ...prev,
                                  [item.id]: true,
                                }))
                              }
                            />
                          </picture>
                        ) : null}
                        <div
                          className="stretch-media-fallback"
                          hidden={!mediaFailed}
                        >
                          示范暂时无法加载，请按文字步骤做。
                        </div>
                        <figcaption>
                          <a
                            href={item.media.attributionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {item.media.attribution}
                          </a>
                          {item.media.approximate && item.media.note ? (
                            <small>近似示范：{item.media.note}</small>
                          ) : null}
                        </figcaption>
                      </figure>
                    ) : null}

                    <div className="stretch-memory-cue">
                      <span>口诀</span>
                      <strong>{item.memoryCue || item.cue}</strong>
                    </div>

                    <p className="stretch-slide-note">
                      {item.safetyNote || item.avoid}
                    </p>

                    <details className="stretch-slide-details">
                      <summary>动作细节</summary>
                      <p className="stretch-cue">{item.cue}</p>
                      <ol>
                        {item.steps.map((step, stepIndex) => (
                          <li key={stepIndex}>{step}</li>
                        ))}
                      </ol>
                      <p className="stretch-avoid">{item.avoid}</p>
                    </details>
                  </article>
                );
              })
            )}
          </div>
        </div>

        {(!hasSlides || isLast) && (
          <button
            type="button"
            className={ui.link}
            onClick={() => {
              onClose();
              onNutrition();
            }}
          >
            记录吃了什么 →
          </button>
        )}
        <footer className="stretch-modal-footer">
          <div
            id="stretchNavigation"
            className="stretch-navigation"
            hidden={!hasSlides}
          >
            <div
              id="stretchDots"
              className="stretch-dots"
              aria-label="选择拉伸动作"
            >
              {items.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className="stretch-dot"
                  data-stretch-dot={index}
                  aria-label={`第 ${index + 1} 项：${item.title}`}
                  aria-controls="stretchList"
                  aria-current={index === slideIndex ? "step" : undefined}
                  onClick={() => goToSlide(index)}
                />
              ))}
            </div>
            <span
              id="stretchPosition"
              className="stretch-position"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {hasSlides ? `${slideIndex + 1} / ${items.length}` : ""}
            </span>
          </div>
          <button
            id="stretchPrevious"
            className="soft-button"
            type="button"
            aria-controls="stretchList"
            hidden={!hasSlides}
            disabled={slideIndex === 0}
            onClick={() => goToSlide(slideIndex - 1)}
          >
            上一项
          </button>
          <button
            id="stretchNext"
            className="primary-button"
            type="button"
            aria-controls="stretchList"
            hidden={!hasSlides || isLast}
            onClick={() => goToSlide(slideIndex + 1)}
          >
            下一项
          </button>
          <button
            id="stretchModalDone"
            className="primary-button"
            type="button"
            hidden={hasSlides && !isLast}
            onClick={onClose}
          >
            知道了
          </button>
        </footer>
      </section>
    </div>
  );
}
