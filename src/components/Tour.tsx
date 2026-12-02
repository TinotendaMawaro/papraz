"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { completeTour } from "@/lib/account-actions";

const STEPS: { icon: string; title: string; body: string }[] = [
  { icon: "leaf", title: "Welcome to Papraz", body: "Your farm's operating system. Here's a 30-second tour of what you can do. You can replay this anytime from Settings." },
  { icon: "home", title: "Home & alerts", body: "The dashboard shows your herd at a glance and surfaces exactly what needs doing today — breedings, calvings, vaccinations, low feed and more." },
  { icon: "cow", title: "Herd & lifecycle", body: "Every animal with its full breeding cycle. Papraz schedules heat checks, pregnancy diagnoses, dry-off and calving automatically from the AI date." },
  { icon: "milk", title: "Milk & quality", body: "Record AM/PM yields per cow, track somatic cell counts against penalty levels, and log weekly milk composition — all charted for you." },
  { icon: "steth", title: "Health & feed", body: "Vaccinations, deworming and dipping run on auto-reminders with a drug store. Daily feed rations draw down stock and warn you before it runs out." },
  { icon: "user", title: "You're in control", body: "Upload your photo, set up your company, invite your team and manage billing from Settings. That's it — enjoy Papraz!" },
];

export default function Tour({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  function finish() { completeTour().catch(() => {}); onClose(); }

  return (
    <div className="tour-scrim">
      <div className="tour-card pop">
        <button className="tour-skip" onClick={finish}>Skip</button>
        <div className="tour-ic glow"><Icon name={step.icon} /></div>
        <h2>{step.title}</h2>
        <p>{step.body}</p>
        <div className="tour-dots">{STEPS.map((_, k) => <span key={k} className={k === i ? "on" : ""} />)}</div>
        <div className="tour-nav">
          {i > 0 && <button className="btn btn-ghost" onClick={() => setI(i - 1)}>Back</button>}
          <button className="btn btn-pri glow" onClick={() => (last ? finish() : setI(i + 1))}>{last ? <><Icon name="check" /> Get started</> : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
