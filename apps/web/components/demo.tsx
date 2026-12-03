"use client";

import { createContext, useContext, type ReactNode } from "react";
import { practiceApps } from "@/lib/demo";

const DemoContext = createContext(false);

export function DemoProvider({ demo, children }: { demo: boolean; children: ReactNode }) {
  return <DemoContext.Provider value={demo}>{children}</DemoContext.Provider>;
}

export const useDemo = () => useContext(DemoContext);

const steps = ["Add a practice domain", "Verify you own it", "Start a scan", "Read the report"];

export function DemoSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  const demo = useDemo();
  if (!demo) return null;
  return (
    <section aria-label="Demo progress" className="flex flex-col gap-3.5 rounded-[12px] bg-brand-soft px-5 py-[18px]">
      <p className="m-0 text-[15px] leading-normal">
        <strong>Demo:</strong> scan one of the practice apps. They were built with known weaknesses on purpose, so you can see what Oluso finds.
      </p>
      <ol className="m-0 grid list-none grid-cols-2 gap-2.5 p-0 md:grid-cols-4">
        {steps.map((step, index) => {
          const number = index + 1;
          const state = number < current ? "done" : number === current ? "now" : "later";
          return (
            <li
              key={step}
              aria-current={state === "now" ? "step" : undefined}
              className={`rounded-[10px] border bg-surface p-3 text-sm leading-snug ${state === "now" ? "border-brand" : "border-field"} ${state === "done" ? "text-soft" : ""}`}
            >
              <span className={`block text-xs font-semibold uppercase tracking-[0.06em] ${state === "later" ? "text-soft" : "text-brand"}`}>
                Step {number}
                {state === "now" ? " · now" : state === "done" ? " · done" : ""}
              </span>
              {step}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function DemoNote({ children }: { children: ReactNode }) {
  const demo = useDemo();
  if (!demo) return null;
  return (
    <p className="m-0 rounded-[10px] bg-brand-soft px-3.5 py-3 text-sm leading-normal">
      <strong>Demo tip:</strong> {children}
    </p>
  );
}

export function DemoGuide() {
  return (
    <div className="flex flex-col gap-[18px]">
      <p className="m-0 text-[13px] font-medium uppercase tracking-[0.08em] text-soft">How this demo works</p>
      <h2 className="m-0 font-serif text-[28px] leading-[1.15] font-semibold">Four steps, about two minutes</h2>
      <ol className="m-0 flex list-decimal flex-col gap-3 pl-5 text-[15px] leading-relaxed">
        <li><strong>Create an account</strong> with any email. It stays on this demo server.</li>
        <li>
          <strong>Add a domain.</strong> Use a practice app such as <span className="font-mono text-[13px]">{practiceApps[0]}</span>.
        </li>
        <li><strong>Prove you own it.</strong> Practice apps already serve the proof file, so one click verifies them.</li>
        <li><strong>Run a scan</strong> and read the report: what was found, why it matters and how to fix it.</li>
      </ol>
      <p className="m-0 border-t border-line pt-4 text-sm leading-relaxed text-soft">
        The practice apps were built with known weaknesses on purpose. Oluso never scans a site until its owner has proved they control it.
      </p>
    </div>
  );
}
