"use client";

import { Icon } from "@/components/Icon";

export default function Splash({ label = "Welcome back", sub }: { label?: string; sub?: string }) {
  return (
    <div className="splash">
      <div className="splash-inner">
        <div className="splash-logo glow"><Icon name="leaf" /></div>
        <div className="splash-name">Papraz</div>
        <div className="splash-label">{label}</div>
        {sub && <div className="splash-sub">{sub}</div>}
        <div className="splash-bar"><i /></div>
      </div>
    </div>
  );
}
