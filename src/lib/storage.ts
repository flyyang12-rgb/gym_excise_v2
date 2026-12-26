import type { ProgressStore, TrainingNote } from "@/types/fitness";

export const STORAGE_KEY = "fitness_helper_progress_v2";
export const TRAINING_NOTES_KEY = "fitness_helper_training_notes_v1";

/**
 * 持久化适配接口：一期默认使用浏览器 localStorage，
 * 二期接入 Supabase 后可直接替换为云端同步实现，组件层无需改动。
 */
export interface FitnessStorageAdapter {
  loadProgress(): ProgressStore;
  saveProgress(store: ProgressStore): void;
  loadNotes(): TrainingNote[];
  saveNotes(notes: TrainingNote[]): void;
}

export const localFitnessStorage: FitnessStorageAdapter = {
  loadProgress(): ProgressStore {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ProgressStore) : {};
    } catch {
      return {};
    }
  },

  saveProgress(store: ProgressStore): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // 存储空间不足或被禁用时保持内存态可用
    }
  },

  loadNotes(): TrainingNote[] {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(TRAINING_NOTES_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? (parsed as TrainingNote[]) : [];
    } catch {
      return [];
    }
  },

  saveNotes(notes: TrainingNote[]): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(TRAINING_NOTES_KEY, JSON.stringify(notes));
    } catch {
      // 存储空间不足或被禁用时保持内存态可用
    }
  },
};
