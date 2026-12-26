"use client";

import { useEffect, useRef, useState } from "react";
import { getExerciseGuide } from "@/data/exercise-guides";
import { tutorialLinks } from "@/data/plan-data";
import type { ExerciseItem, GoalKey } from "@/types/fitness";

interface TutorialSheetProps {
  open: boolean;
  exercise: ExerciseItem | null;
  goal: GoalKey;
  mediaEnabled: boolean;
  onClose: () => void;
}

export default function TutorialSheet({
  open,
  exercise,
  goal,
  mediaEnabled,
  onClose,
}: TutorialSheetProps) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isSnappingBack, setIsSnappingBack] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragDistanceRef = useRef(0);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      setMediaError(false);
      setDragY(0);
      const timer = window.setTimeout(() => closeButtonRef.current?.focus(), 80);
      return () => window.clearTimeout(timer);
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

  if (!rendered || !exercise) return null;

  const guide = getExerciseGuide(exercise, { mediaEnabled });
  const tutorialUrl = goal === "muscleGain" ? tutorialLinks[exercise.name] || "" : "";
  const hasMedia = Boolean(guide.media) && !mediaError;

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = event.clientY;
    dragDistanceRef.current = 0;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const distance = Math.max(0, event.clientY - dragStartYRef.current);
    dragDistanceRef.current = distance;
    setDragY(distance);
  };

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsDragging(false);
    dragStartYRef.current = null;
    if (dragDistanceRef.current > 84) {
      setDragY(0);
      onClose();
    } else {
      setIsSnappingBack(true);
      requestAnimationFrame(() => setDragY(0));
      window.setTimeout(() => setIsSnappingBack(false), 220);
    }
    dragDistanceRef.current = 0;
  };

  return (
    <div
      id="tutorialSheet"
      className={`bmi-modal tutorial-sheet${closing ? " is-closing" : ""}`}
      aria-hidden={!open}
    >
      <div id="tutorialSheetBackdrop" className="bmi-modal-backdrop" onClick={onClose} />
      <section
        className={`bmi-modal-panel tutorial-sheet-panel${isDragging ? " is-dragging" : ""}${isSnappingBack ? " is-snapping-back" : ""}`}
        style={dragY > 0 ? ({ "--tutorial-drag-y": `${dragY}px` } as React.CSSProperties) : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorialSheetTitle"
        aria-describedby="tutorialSheetSummary"
      >
        <div
          id="tutorialSheetHandle"
          className="tutorial-sheet-handle"
          aria-hidden="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          <span aria-hidden="true" />
        </div>
        <div className="bmi-modal-head tutorial-sheet-head">
          <div>
            <p className="panel-tag">动作教学</p>
            <h2 id="tutorialSheetTitle">{exercise.name}</h2>
            <p id="tutorialSheetSummary">{exercise.note || "先看一遍动作路线，再慢慢跟着做。"}</p>
          </div>
          <button
            ref={closeButtonRef}
            id="tutorialSheetClose"
            className="bmi-modal-close"
            type="button"
            aria-label="关闭动作教学"
            onClick={onClose}
          >
            关闭
          </button>
        </div>

        <div className="tutorial-sheet-scroll">
          <div className="tutorial-sheet-grid">
            <figure id="tutorialSheetFigure" className="tutorial-sheet-figure" hidden={!hasMedia}>
              {guide.media ? (
                <img
                  id="tutorialSheetImage"
                  src={guide.media.src}
                  alt={guide.media.alt}
                  width={320}
                  height={320}
                  onError={() => setMediaError(true)}
                />
              ) : null}
              <figcaption>
                {guide.media?.attributionUrl ? (
                  <a
                    id="tutorialSheetMediaCredit"
                    href={guide.media.attributionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {guide.media.attribution}
                  </a>
                ) : (
                  <a id="tutorialSheetMediaCredit" aria-disabled="true">
                    {guide.media?.attribution || "© Gym visual"}
                  </a>
                )}
                <span id="tutorialSheetMediaKind" hidden={!guide.media?.approximate}>
                  相似动作示范
                </span>
              </figcaption>
            </figure>

            <div id="tutorialSheetMediaFallback" className="tutorial-sheet-media-fallback" hidden={hasMedia}>
              <strong>示范图暂时没加载出来</strong>
              <span>先跟着三步慢慢做，也能练。</span>
            </div>

            <div className="tutorial-sheet-guide">
              <div className="exercise-memory-cue tutorial-sheet-cue">
                <span>一眼记住</span>
                <strong id="tutorialSheetCue">{guide.memoryCue}</strong>
              </div>
              <div className="tutorial-sheet-section">
                <span>照着做</span>
                <ol id="tutorialSheetSteps">
                  {guide.steps.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ol>
              </div>
              <div className="tutorial-sheet-section tutorial-sheet-warning">
                <span>别踩坑</span>
                <ul id="tutorialSheetMistakes">
                  {guide.mistakes.slice(0, 2).map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className={`tutorial-sheet-actions${tutorialUrl ? "" : " is-single-action"}`}>
          <button
            id="tutorialSheetContinue"
            className="primary-button"
            type="button"
            onClick={onClose}
          >
            看懂了，继续练
          </button>
          <a
            id="tutorialSheetExternal"
            className="soft-button"
            href={tutorialUrl || "#"}
            target="_blank"
            rel="noopener noreferrer"
            hidden={!tutorialUrl}
          >
            打开完整视频 ↗
          </a>
        </div>
      </section>
    </div>
  );
}
