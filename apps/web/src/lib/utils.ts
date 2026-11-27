import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getScoreLabel(score: number): string {
  if (score >= 85) return "Hot Match";
  if (score >= 70) return "Good Match";
  if (score >= 50) return "Fair Match";
  return "Low Match";
}
