import { Fragment } from "react";

/** Digits of one width, so a running clock stands still. The colon keeps its own, narrow width. */
export function Digits({ children }: { children: string }) {
  return children.split(":").map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <span className="proportional-nums">:</span>}
      <span className="tabular-nums">{part}</span>
    </Fragment>
  ));
}
