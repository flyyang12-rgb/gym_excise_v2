"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getWorkoutStretches } from "@/data/stretch-guide";
import { getStretchSummary } from "@/lib/workout-utils";
import type { PlanWorkout } from "@/types/fitness";
import s from "./StretchModal.module.css";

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
        className={`bmi-modal-panel ${s.panel}${isRecovery ? " " + s.panelCompact : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="stretchTitle"
        aria-describedby={isRecovery ? "stretchList" : "stretchSafety"}
      >
        <header className={s.head}>
          <div className={s.headTop}>
            <div className={s.heading}>
              <div className={s.metaRow}>
                <p className={s.context} id="stretchContext">
                  {`${workout.day} · ${workout.title}`}
                </p>
                <p id="stretchSummary" className={s.summary} hidden={isRecovery}>
                  {isRecovery ? "" : getStretchSummary(items)}
                </p>
              </div>
              <h2 id="stretchTitle" className={s.title}>
                {modalTitle}
              </h2>
            </div>
            <button
              ref={closeButtonRef}
              id="stretchModalClose"
              className={s.closeBtn}
              type="button"
              aria-label="关闭拉伸安排"
              onClick={onClose}
            >
              关闭
            </button>
          </div>
          <p id="stretchSafety" className={s.safety} hidden={isRecovery}>
            每项稳住约 30 秒，站稳或坐稳，疼就停。
          </p>
        </header>

        <div ref={scrollContainerRef} className={s.scroll}>
          <div
            id="stretchList"
            ref={listRef}
            className={s.carousel}
            role="region"
            aria-label="拉伸动作，可左右切换"
            aria-roledescription="轮播"
            tabIndex={0}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
          >
            {isRecovery ? (
              <p className={s.restMessage}>休息是为了更好的下一次全神贯注</p>
            ) : (
              items.map((item, index) => {
                const isActive = index === slideIndex;
                const mediaFailed = Boolean(failedMediaIds[item.id]);
                return (
                  <article
                    key={item.id}
                    className={s.slide}
                    data-stretch-slide={index}
                    data-carousel-slide=""
                    role="group"
                    aria-roledescription="幻灯片"
                    aria-label={`${index + 1} / ${items.length} · ${item.title}`}
                    aria-hidden={!isActive}
                    inert={!isActive ? true : undefined}
                  >
                    <header className={s.slideHead}>
                      <span className={s.slideNum} aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className={s.slideTitle}>
                        <h3>{item.title}</h3>
                        <small>{item.area}</small>
                      </div>
                      <span className={s.hold}>
                        {`${item.sides === 2 ? "每侧 " : ""}${item.seconds} 秒`}
                      </span>
                    </header>

                    {item.media ? (
                      <figure className={s.media} data-stretch-figure="">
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
                        <div className={s.mediaFallback} hidden={!mediaFailed}>
                          示范图暂时没加载出来，按下面的文字做就行。
                        </div>
                      </figure>
                    ) : null}

                    <div className={s.cueBox}>
                      <span>口诀</span>
                      <strong>{item.memoryCue || item.cue}</strong>
                    </div>

                    <p className={s.note}>{item.safetyNote || item.avoid}</p>

                    <details className={s.details}>
                      <summary>动作细节</summary>
                      <div className={s.detailsBody}>
                        <ol>
                          {item.steps.map((step, stepIndex) => (
                            <li key={stepIndex}>{step}</li>
                          ))}
                        </ol>
                        <p className={s.detailsAvoid}>{item.avoid}</p>
                        {item.media && (
                          <p className={s.credit}>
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
                      </div>
                    </details>
                  </article>
                );
              })
            )}
          </div>
        </div>

        {(!hasSlides || isLast) && (
          <div className={s.nutritionBar}>
            <button
              type="button"
              className={s.nutritionBtn}
              onClick={() => {
                onClose();
                onNutrition();
              }}
            >
              记录吃了什么 →
            </button>
          </div>
        )}

        <footer className={s.footer}>
          <div
            id="stretchNavigation"
            className={s.navMeta}
            hidden={!hasSlides}
          >
            <div
              id="stretchDots"
              className={s.dots}
              aria-label="选择拉伸动作"
            >
              {items.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className={s.dot}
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
              className={s.position}
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {hasSlides ? `${slideIndex + 1} / ${items.length}` : ""}
            </span>
          </div>
          <button
            id="stretchPrevious"
            className={s.prevBtn}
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
            className={s.nextBtn}
            type="button"
            aria-controls="stretchList"
            hidden={!hasSlides || isLast}
            onClick={() => goToSlide(slideIndex + 1)}
          >
            下一项
          </button>
          <button
            id="stretchModalDone"
            className={s.nextBtn}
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
