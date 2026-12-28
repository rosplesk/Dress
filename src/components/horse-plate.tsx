import { ArrowUp } from "lucide-react";
import horseUrl from "@/assets/horse.jpg";
import {
  VOICE_LABEL,
  roleName,
  type Focus,
  type Movement,
  type Resolved,
  type Side,
  type Voice,
} from "@/data/movements";

const POS = {
  rein: {
    left: { x: 40, y: 42 },
    right: { x: 59, y: 42 },
  },
  leg: {
    left: { girth: { x: 43, y: 56 }, behind: { x: 43, y: 64 } },
    right: { girth: { x: 57, y: 56 }, behind: { x: 57, y: 64 } },
  },
  seat: {
    center: { x: 50, y: 51.5 },
    left: { x: 49, y: 51.5 },
    right: { x: 51, y: 51.5 },
  },
} as const;

const VOICE_CLASS: Record<Voice, string> = {
  ask: "border-brass-hot bg-brass-soft text-ink ring-4 ring-brass-hot/40",
  hold: "border-green bg-green-soft text-green ring-4 ring-green/30",
  yield: "border-brass bg-surface text-brass",
  support: "border-line bg-surface text-muted",
};

type Point = { x: number; y: number };

export function HorsePlate({
  movement,
  view,
  focus,
  onFocus,
  showAids,
}: {
  movement: Movement;
  view: Resolved;
  focus: Focus;
  onFocus: (next: Focus) => void;
  showAids: boolean;
}) {
  const seat = seatPoint(view.seatSide);
  const bendLabel =
    view.bendSide === null ? "без сгибания" : view.bendSide === "left" ? "сгиб налево" : "сгиб направо";

  return (
    <figure className="mx-auto w-full max-w-sm">
      <div className="relative overflow-visible rounded-3xl border border-line bg-bg">
        <img
          src={horseUrl}
          alt="Лошадь и всадник сверху: голова к верхнему краю"
          className="block w-full rounded-3xl"
          draggable={false}
        />
        <Compass view={view} showWall={movement.compass === "arena"} />
        <ForwardMark />
        {showAids ? (
          <>
        <Marker
          point={POS.rein.left}
          side="left"
          channel="rein"
          voice={view.rein.left.voice}
          label={`Л · ${VOICE_LABEL[view.rein.left.voice]}`}
          detail={roleName("left", view.bendSide) ?? "повод"}
          focused={focus === "rein"}
          dimmed={focus !== null && focus !== "rein"}
          pulse={pulseClass(view.rein.left.voice, false)}
          onClick={() => onFocus(focus === "rein" ? null : "rein")}
        />
        <Marker
          point={POS.rein.right}
          side="right"
          channel="rein"
          voice={view.rein.right.voice}
          label={`П · ${VOICE_LABEL[view.rein.right.voice]}`}
          detail={roleName("right", view.bendSide) ?? "повод"}
          focused={focus === "rein"}
          dimmed={focus !== null && focus !== "rein"}
          pulse={pulseClass(view.rein.right.voice, false)}
          onClick={() => onFocus(focus === "rein" ? null : "rein")}
        />
        <Marker
          point={POS.leg.left[view.leg.left.at]}
          side="left"
          channel="leg"
          voice={view.leg.left.voice}
          label={view.leg.left.at === "girth" ? "Л · подпруга" : "Л · за подпругой"}
          detail={VOICE_LABEL[view.leg.left.voice]}
          focused={focus === "leg"}
          dimmed={focus !== null && focus !== "leg"}
          pulse={pulseClass(view.leg.left.voice, movement.pattern === "alternate")}
          onClick={() => onFocus(focus === "leg" ? null : "leg")}
        />
        <Marker
          point={POS.leg.right[view.leg.right.at]}
          side="right"
          channel="leg"
          voice={view.leg.right.voice}
          label={view.leg.right.at === "girth" ? "П · подпруга" : "П · за подпругой"}
          detail={VOICE_LABEL[view.leg.right.voice]}
          focused={focus === "leg"}
          dimmed={focus !== null && focus !== "leg"}
          pulse={pulseClass(
            view.leg.right.voice,
            movement.pattern === "alternate" ? "late" : false,
          )}
          onClick={() => onFocus(focus === "leg" ? null : "leg")}
        />
        <Marker
          point={seat}
          side="seat"
          channel="seat"
          voice={movement.seat.voice}
          label="Корпус"
          detail={VOICE_LABEL[movement.seat.voice]}
          focused={focus === "seat"}
          dimmed={focus !== null && focus !== "seat"}
          pulse={pulseClass(movement.seat.voice, false)}
          onClick={() => onFocus(focus === "seat" ? null : "seat")}
        />
          </>
        ) : null}
      </div>
      <figcaption className="mt-3 space-y-1 text-center">
        <p className="text-xs tracking-wide text-muted uppercase">
          Вид сверху · верх — вперёд{showAids ? ` · ${bendLabel}` : ""}
        </p>
        <p className="text-sm text-pretty text-ink">{movement.picture}</p>
        {showAids && movement.pattern === "alternate" ? (
          <p className="text-xs text-muted">Шенкеля просят по очереди, в ритме лошади.</p>
        ) : null}
      </figcaption>
    </figure>
  );
}

function seatPoint(side: Resolved["seatSide"]): Point {
  return side === "center" ? POS.seat.center : POS.seat[side];
}

function pulseClass(voice: Voice, late: boolean | "late"): string {
  if (voice === "ask") return late === "late" ? "aid-ask-late" : late ? "aid-ask" : "aid-ask";
  if (voice === "yield") return "aid-yield";
  return "";
}

function Marker({
  point,
  side,
  channel,
  voice,
  label,
  detail,
  focused,
  dimmed,
  pulse,
  onClick,
}: {
  point: Point;
  side: Side | "seat";
  channel: Exclude<Focus, null>;
  voice: Voice;
  label: string;
  detail: string;
  focused: boolean;
  dimmed: boolean;
  pulse: string;
  onClick: () => void;
}) {
  const labelStyle =
    side === "seat"
      ? { bottom: "calc(100% + 0.2rem)", left: "50%", transform: "translateX(-50%)" }
      : side === "left"
        ? { right: "calc(100% + 0.25rem)", top: "50%", transform: "translateY(-50%)" }
        : { left: "calc(100% + 0.25rem)", top: "50%", transform: "translateY(-50%)" };

  return (
    <button
      type="button"
      className={
        "absolute z-10 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-200 " +
        (dimmed ? "opacity-35" : "opacity-100")
      }
      style={{ left: `${point.x}%`, top: `${point.y}%` }}
      onClick={onClick}
      aria-pressed={focused}
      aria-label={`${channel === "rein" ? "Рука" : channel === "leg" ? "Шенкель" : "Корпус"}: ${label}, ${detail}`}
    >
      <span
        className={
          "grid size-7 place-items-center rounded-full border-2 " +
          VOICE_CLASS[voice] +
          " " +
          pulse +
          (focused ? " outline-2 outline-offset-2 outline-ink" : "")
        }
      >
        <span className="size-1.5 rounded-full bg-current" />
      </span>
      <span
        className="pointer-events-none absolute rounded-full border border-line bg-surface px-1.5 py-0.5 text-[11px] leading-none whitespace-nowrap text-ink"
        style={labelStyle}
      >
        <span className="font-medium">{label}</span>
      </span>
    </button>
  );
}

function ForwardMark() {
  return (
    <div
      className="pointer-events-none absolute z-0 flex -translate-x-1/2 flex-col items-center text-green"
      style={{ left: "50%", top: "1.5%" }}
    >
      <ArrowUp className="size-4" aria-hidden="true" />
      <span className="text-xs tracking-wide uppercase">вперёд</span>
    </div>
  );
}

function Compass({ view, showWall }: { view: Resolved; showWall: boolean }) {
  if (!showWall) return null;
  const wallLeft = view.wallSide === "left";
  return (
    <>
      <span
        className="pointer-events-none absolute z-0 text-xs tracking-widest text-green uppercase"
        style={{
          writingMode: "vertical-rl",
          top: "16%",
          ...(wallLeft ? { left: "1.5%" } : { right: "1.5%" }),
        }}
      >
        стенка
      </span>
      <span
        className="pointer-events-none absolute z-0 text-xs tracking-widest text-muted uppercase"
        style={{
          writingMode: "vertical-rl",
          top: "16%",
          ...(wallLeft ? { right: "1.5%" } : { left: "1.5%" }),
        }}
      >
        центр
      </span>
    </>
  );
}
