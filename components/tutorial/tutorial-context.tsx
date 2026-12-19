"use client";

import { createContext, useContext } from "react";

export type TutorialLabels = {
  launch: string;
  skip: string;
  next: string;
  done: string;
  progress: string;
  steps: Record<
    string,
    { title: string; body: string; guestTitle?: string; guestBody?: string }
  >;
};

type TutorialContextValue = {
  start: () => void;
};

export const TutorialContext = createContext<TutorialContextValue | null>(null);

export function useTutorial(): TutorialContextValue {
  const value = useContext(TutorialContext);
  if (!value) throw new Error("useTutorial must be used within TutorialProvider");
  return value;
}
