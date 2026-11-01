"use client";

import { KageLandingPage } from "@designcodeio/threeui";
import "@designcodeio/threeui/style.css";
import styles from "./scene.module.css";

export function KagePreview() {
  return (
    <main id="main" className={`shader-frame ${styles.frame}`} aria-label="Kage temple experience">
      <KageLandingPage
        headingFont="onest"
        bodyFont="onest"
        headingWeight="400"
        bodyWeight="300"
        primaryColor="#e0231c"
        headingSize={46}
        bodySize={17}
        headingLetterSpacing={-0.012}
      />
    </main>
  );
}
