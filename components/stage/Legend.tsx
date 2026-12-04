import type { LegendItem, LegendMark } from "@/lib/datatheater/playback/legend";

/** One line under the stage that names what each kind of mark means, in the file's column names. */
export default function Legend({ items }: { items: LegendItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="legend" aria-label="What the stage shows">
      {items.map((item) => (
        <li key={item.mark} data-mark={item.mark}>
          <svg className="legend__swatch" viewBox="0 0 32 20" width="32" height="20" aria-hidden="true">
            <Swatch mark={item.mark} />
          </svg>
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Small copies of the stage marks, using the stage's own classes so colors stay in step. */
function Swatch({ mark }: { mark: LegendMark }) {
  switch (mark) {
    case "figure":
      return (
        <g className="legend__figure">
          <circle cx={16} cy={6} r={4.5} />
          <path d="M 9 19 Q 9 11 16 11 Q 23 11 23 19 Z" />
        </g>
      );
    case "area":
      return <rect className="legend__area" x={3} y={4} width={26} height={12} rx={3} />;
    case "connector":
      return <line className="legend__connector" x1={2} y1={10} x2={30} y2={10} />;
    case "spotlight":
      return <ellipse className="stage__beam" cx={16} cy={12} rx={14} ry={5} />;
    case "line":
      return <line className="legend__line" x1={2} y1={10} x2={30} y2={10} />;
    case "arrow":
      return (
        <g>
          <line className="legend__line" x1={2} y1={10} x2={23} y2={10} />
          <path className="link__arrow" d="M 22 5 L 31 10 L 22 15 Z" />
        </g>
      );
    case "weight":
      return (
        <g>
          <line className="legend__line" x1={2} y1={5} x2={30} y2={5} strokeWidth={1.5} />
          <line className="legend__line" x1={2} y1={14} x2={30} y2={14} strokeWidth={6} />
        </g>
      );
    case "trail":
      return (
        <g>
          <line className="legend__trail" x1={2} y1={10} x2={23} y2={10} />
          <path className="link__arrow" d="M 22 5 L 31 10 L 22 15 Z" />
        </g>
      );
    case "parcel":
      return (
        <g>
          <rect className="token__box" x={8} y={3} width={16} height={14} rx={3} />
          <line className="token__tape" x1={8} y1={10} x2={24} y2={10} />
        </g>
      );
  }
}
