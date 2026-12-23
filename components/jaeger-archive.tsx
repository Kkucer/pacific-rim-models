"use client";

import { useEffect, useState } from "react";
import { CrimsonTyphoon } from "./crimson-typhoon/crimson-typhoon";
import { GipsyDangerViewer } from "./gipsy-danger-viewer";

export function JaegerArchive() {
  const [selection, setSelection] = useState<"crimson" | "gipsy" | "conn-pod" | "previous" | null>(null);

  useEffect(() => {
    const selectFromUrl = () => setSelection(location.hash === "#gipsy-previous" ? "previous" : location.hash === "#conn-pod" ? "conn-pod" : location.hash === "#gipsy" ? "gipsy" : "crimson");
    selectFromUrl();
    window.addEventListener("hashchange", selectFromUrl);
    return () => window.removeEventListener("hashchange", selectFromUrl);
  }, []);

  function select(next: boolean) {
    history.replaceState(history.state, "", next ? "#gipsy" : location.pathname + location.search);
    setSelection(next ? "gipsy" : "crimson");
  }

  return <>
    <nav className="jaeger-switch" aria-label="选择机甲">
      <span>PPDC / 机体档案</span>
      <button type="button" onClick={() => select(false)} aria-pressed={selection === "crimson"}>暴风赤红</button>
      <button type="button" onClick={() => select(true)} aria-pressed={selection !== "crimson"}>危险流浪者</button>
    </nav>
    {selection && (selection === "crimson" ? <CrimsonTyphoon/> : <GipsyDangerViewer key={selection} connPod={selection === "conn-pod"} legacy={selection === "previous"}/>)}
  </>;
}
