"use client";

interface ActionDockProps {
  showBackToTop: boolean;
  showBackToWorkout: boolean;
  onBackToTop: () => void;
  onBackToWorkout: () => void;
}

export default function ActionDock({
  showBackToTop,
  showBackToWorkout,
  onBackToTop,
  onBackToWorkout,
}: ActionDockProps) {
  return (
    <div className="action-dock" aria-label="快捷操作">
      <button
        id="backToTopButton"
        className={`dock-button rocket-button${showBackToTop ? " is-visible" : ""}`}
        type="button"
        aria-label="返回顶部"
        onClick={onBackToTop}
      >
        <span aria-hidden="true">↑</span>
      </button>
      <button
        id="backToWorkoutButton"
        className={`dock-button dock-button-quiet${showBackToWorkout ? " is-visible" : ""}`}
        type="button"
        onClick={onBackToWorkout}
      >
        返回动作
      </button>
    </div>
  );
}
