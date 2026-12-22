import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPageRef(pageNumber: number, hasPageNumbers: boolean): string {
  return hasPageNumbers ? `Page ${pageNumber}` : `Section ${pageNumber}`;
}
