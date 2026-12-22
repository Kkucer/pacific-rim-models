"use client";

import { useEffect, useState } from "react";
import { CrimsonTyphoon } from "./crimson-typhoon/crimson-typhoon";
import { GipsyDangerViewer } from "./gipsy-danger-viewer";

export function JaegerArchive() {
  const [gipsy, setGipsy] = useState(false);

  useEffect(() => {
    const selectFromUrl = () => setGipsy(location.hash === "#gipsy");
    selectFromUrl();
    window.addEventListener("hashchange", selectFromUrl);
    return () => window.removeEventListener("hashchange", selectFromUrl);
  }, []);

  function select(next: boolean) {
    history.replaceState(history.state, "", next ? "#gipsy" : location.pathname + location.search);
    setGipsy(next);
  }

  return <>
    <nav className="jaeger-switch" aria-label="选择机甲">
      <span>PPDC / 机体档案</span>
      <button type="button" onClick={() => select(false)} aria-pressed={!gipsy}>暴风赤红</button>
      <button type="button" onClick={() => select(true)} aria-pressed={gipsy}>危险流浪者</button>
    </nav>
    {gipsy ? <GipsyDangerViewer/> : <CrimsonTyphoon/>}
  </>;
}
