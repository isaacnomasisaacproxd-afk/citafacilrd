"use client";

import { useEffect } from "react";
import { recordStep, type Step } from "./track";

export function TrackStep({ step, slug }: { step: Step; slug?: string }) {
  useEffect(() => recordStep(step, slug), [step, slug]);
  return null;
}
