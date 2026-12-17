"use client";
import { useState } from "react";
import type { PublicBlock } from "@/lib/interactive/schema";
import styles from "./interactive.module.css";

type SimulationBlock = Extract<PublicBlock, { type: "VISUAL_SIMULATION" }>;

export function SimulationPlayer({ block }: { block: SimulationBlock }) {
  const [index, setIndex] = useState(0);
  const step = block.steps[index];
  const topIndex = typeof step.pointers.top === "number" ? step.pointers.top : -1;

  return (
    <section className={styles.block} aria-label={block.title}>
      <h3>{block.title}</h3>
      <p>
        Interactive simulation of {block.kind.toLowerCase()} operations. Step through to observe state
        transitions and invariant preservation.
      </p>

      <div className={styles.columns}>
        <div className={styles.simStage} aria-label="Visual data structure container">
          <div className={styles.stackFrame}>
            {step.elements.length === 0 ? (
              <div className={styles.stackEmptyNotice}>(stack is empty · top = -1)</div>
            ) : (
              step.elements.map((item, i) => {
                const isTop = i === topIndex;
                return (
                  <div
                    key={`${i}-${item}`}
                    className={`${styles.stackSlot} ${isTop ? styles.stackSlotTop : ""}`}
                    aria-current={isTop ? "location" : undefined}
                  >
                    <span>
                      Slot {i}: <strong>&apos;{item}&apos;</strong>
                    </span>
                    {isTop && <span className={styles.simBadge}>TOP &larr;</span>}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div aria-live="polite" aria-atomic="true">
          <p className="tiny muted">
            Step {index + 1} / {block.steps.length} · {block.kind}
          </p>
          <div className={styles.simOperation}>{step.operation}</div>
          <p>{step.explanation}</p>
          <dl>
            <div>
              <dt>Elements</dt>
              <dd>[{step.elements.map((e) => `'${e}'`).join(", ")}]</dd>
            </div>
            <div>
              <dt>Size</dt>
              <dd>{step.elements.length} {block.capacity ? `/ ${block.capacity}` : ""}</dd>
            </div>
            {Object.entries(step.pointers).map(([name, val]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{String(val)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className="button secondary"
          disabled={index === 0}
          onClick={() => setIndex((i) => i - 1)}
        >
          Previous step
        </button>
        <button
          type="button"
          className="button"
          disabled={index === block.steps.length - 1}
          onClick={() => setIndex((i) => i + 1)}
        >
          Next step
        </button>
        <button type="button" className="button secondary" onClick={() => setIndex(0)}>
          Reset simulation
        </button>
      </div>
    </section>
  );
}

