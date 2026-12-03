"use client";

import type { TheaterModel } from "@/lib/datatheater/model/types";
import { focusEntities } from "@/lib/datatheater/playback/focus";
import { frame as buildFrame } from "@/lib/datatheater/playback/frame";
import Stage from "../stage/Stage";

const noop = () => {};

/** The real stage, showing a sample's last moment. A picture of the product: it takes no focus or input. */
export default function StagePreview({ model }: { model: TheaterModel }) {
  const frame = buildFrame(model, model.moments.length - 1);
  const focus = focusEntities(model, frame, null);
  return (
    <div className="home__preview" inert aria-hidden="true">
      <Stage
        model={model}
        frame={focus.stage}
        drawn={focus.drawn}
        positions={focus.positions}
        selection={null}
        busy={false}
        onSelect={noop}
        onOpenRecords={noop}
      />
    </div>
  );
}
