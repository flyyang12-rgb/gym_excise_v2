"use client";

import { useEffect, useRef, useState } from "react";
import { getBmiInfo } from "@/lib/workout-utils";

interface BmiModalProps {
  open: boolean;
  heightCm: number | null;
  weightKg: number | null;
  onApply: (heightCm: number | null, weightKg: number | null) => void;
  onClose: () => void;
}

export default function BmiModal({
  open,
  heightCm,
  weightKg,
  onApply,
  onClose,
}: BmiModalProps) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [heightInput, setHeightInput] = useState("");
  const [weightInput, setWeightInput] = useState("");
  const heightRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setHeightInput(heightCm != null ? String(heightCm) : "");
      setWeightInput(weightKg != null ? String(weightKg) : "");
      setRendered(true);
      setClosing(false);
      const timer = window.setTimeout(() => heightRef.current?.focus(), 80);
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
  }, [open, rendered, heightCm, weightKg]);

  if (!rendered) return null;

  const preview = getBmiInfo(Number(heightInput || 0), Number(weightInput || 0));

  const handleApply = () => {
    const invalid = document.querySelector<HTMLInputElement>(".bmi-modal-grid input:invalid");
    if(invalid){invalid.reportValidity();return}
    onApply(heightInput ? Number(heightInput) : null, weightInput ? Number(weightInput) : null);
    onClose();
  };

  return (
    <div id="bmiModal" className={`bmi-modal${closing ? " is-closing" : ""}`} aria-hidden={!open}>
      <div id="bmiModalBackdrop" className="bmi-modal-backdrop" onClick={onClose} />
      <section className="bmi-modal-panel" role="dialog" aria-modal="true" aria-labelledby="bmiModalTitle">
        <div className="bmi-modal-head">
          <div>
            <p className="panel-tag">身体数据</p>
            <h2 id="bmiModalTitle">先算一下 BMI</h2>
          </div>
          <button
            id="bmiModalClose"
            className="bmi-modal-close"
            type="button"
            aria-label="关闭"
            onClick={onClose}
          >
            关闭
          </button>
        </div>

        <div className="bmi-modal-grid">
          <label>
            <span>身高（cm）</span>
            <input
              ref={heightRef}
              id="bmiHeightInput"
              type="number"
              min={100}
              max={250}
              step={1}
              value={heightInput}
              onChange={(event) => setHeightInput(event.target.value)}
            />
          </label>
          <label>
            <span>体重（kg）</span>
            <input
              id="bmiWeightInput"
              type="number"
              min={30}
              max={200}
              step={0.1}
              value={weightInput}
              onChange={(event) => setWeightInput(event.target.value)}
            />
          </label>
        </div>

        <div className="bmi-result-card">
          <span>BMI</span>
          <strong id="bmiModalValue">{preview.bmi}</strong>
          <small id="bmiModalLabel">{preview.label}</small>
        </div>

        <div className="bmi-modal-actions">
          <button id="bmiModalApply" className="primary-button" type="button" onClick={handleApply}>
            应用到当前页面
          </button>
        </div>
      </section>
    </div>
  );
}
