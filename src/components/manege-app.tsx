import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HorsePlate } from "@/components/horse-plate";
import {
  GROUPS,
  MOVEMENTS,
  VOICE_LABEL,
  getMovement,
  legPlace,
  norm,
  orientation,
  otherSide,
  resolve,
  roleName,
  sideName,
  type Focus,
  type Movement,
  type Resolved,
  type Side,
} from "@/data/movements";

const STORAGE_KEY = "manege-choice";

export function ManegeApp() {
  const [id, setId] = useState("shoulder-in");
  const [rein, setRein] = useState<Side>("left");
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<Focus>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { id?: string; rein?: string };
        if (parsed.id && MOVEMENTS.some((item) => item.id === parsed.id)) setId(parsed.id);
        if (parsed.rein === "left" || parsed.rein === "right") setRein(parsed.rein);
      }
    } catch {
      /* ignore broken storage */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id, rein }));
  }, [id, rein, ready]);

  const movement = getMovement(id);
  const view = useMemo(() => resolve(movement, rein), [movement, rein]);
  const filtered = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return MOVEMENTS;
    return MOVEMENTS.filter((item) =>
      norm(`${item.name} ${item.aka} ${item.keys} ${item.picture}`).includes(q),
    );
  }, [query]);

  function choose(nextId: string) {
    setId(nextId);
    setFocus(null);
  }

  function step(dir: -1 | 1) {
    const list = filtered.length > 0 ? filtered : MOVEMENTS;
    const index = Math.max(
      0,
      list.findIndex((item) => item.id === movement.id),
    );
    const next = list[(index + dir + list.length) % list.length];
    if (next) choose(next.id);
  }

  return (
    <div className="min-h-dvh overflow-x-hidden bg-bg text-ink lg:grid lg:h-dvh lg:grid-cols-[17rem_minmax(0,1fr)_23rem] lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur-sm lg:static lg:col-span-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <img src="/favicon.svg" alt="" className="size-9 shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-2xl leading-none text-balance">Манеж</p>
              <p className="text-xs tracking-wide text-muted uppercase">средства управления</p>
            </div>
          </div>
          <div
            className="ml-auto flex rounded-full border border-line bg-surface p-1"
            role="group"
            aria-label="Повод"
          >
            <ReinButton active={rein === "left"} onClick={() => setRein("left")}>
              Налево
            </ReinButton>
            <ReinButton active={rein === "right"} onClick={() => setRein("right")}>
              Направо
            </ReinButton>
          </div>
        </div>
        <p className="mt-2 text-sm text-pretty text-muted">{orientation(movement, rein)}</p>
        <div className="mt-3 flex items-center gap-2 lg:hidden">
          <StepButton label="Предыдущий элемент" onClick={() => step(-1)}>
            <ChevronLeft className="size-5" />
          </StepButton>
          <p className="min-w-0 flex-1 text-center font-display text-xl text-balance">{movement.name}</p>
          <StepButton label="Следующий элемент" onClick={() => step(1)}>
            <ChevronRight className="size-5" />
          </StepButton>
        </div>
      </header>

      <nav className="hidden border-r border-line lg:block lg:overflow-y-auto" aria-label="Элементы">
        <div className="p-3">
          <Search value={query} onChange={setQuery} />
          <MovementList items={filtered} activeId={movement.id} onPick={choose} />
        </div>
      </nav>

      <main className="min-w-0 px-4 py-4 lg:overflow-y-auto lg:px-6">
        <div className="min-w-0 lg:hidden">
          <Search value={query} onChange={setQuery} />
          <ChipRow items={filtered} activeId={movement.id} onPick={choose} />
        </div>
        <HorsePlate movement={movement} view={view} focus={focus} onFocus={setFocus} />
        <Legend />
      </main>

      <aside className="border-line px-4 pb-10 lg:overflow-y-auto lg:border-l lg:px-5 lg:py-5" id="lesson">
        <Lesson
          movement={movement}
          view={view}
          focus={focus}
          onFocus={setFocus}
          onPick={choose}
        />
      </aside>
    </div>
  );
}

function ReinButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        "h-11 min-w-24 rounded-full px-4 text-sm font-medium transition-transform duration-150 active:scale-[0.96] " +
        (active ? "bg-green text-surface" : "text-ink")
      }
    >
      {children}
    </button>
  );
}

function StepButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink transition-transform duration-150 active:scale-[0.96]"
    >
      {children}
    </button>
  );
}

function Search({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Найти: траверс, пиаффе, галоп"
      aria-label="Найти элемент"
      className="h-11 w-full rounded-full border border-line bg-surface px-4 text-sm text-ink outline-none placeholder:text-muted"
      autoComplete="off"
    />
  );
}

function MovementList({
  items,
  activeId,
  onPick,
}: {
  items: Movement[];
  activeId: string;
  onPick: (id: string) => void;
}) {
  if (items.length === 0) {
    return <p className="px-2 py-6 text-sm text-muted">Такого элемента нет. Попробуйте «траверс» или «галоп».</p>;
  }
  const groups = GROUPS.map((group) => ({
    ...group,
    items: items.filter((item) => item.group === group.id),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="mt-3 space-y-4">
      {groups.map((group) => (
        <section key={group.id}>
          <h2 className="px-2 text-xs tracking-widest text-muted uppercase">{group.title}</h2>
          <ul className="mt-1">
            {group.items.map((item) => (
              <li key={item.id}>
                <MovementButton item={item} active={item.id === activeId} onPick={onPick} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function MovementButton({
  item,
  active,
  onPick,
}: {
  item: Movement;
  active: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(item.id)}
      aria-current={active ? "true" : undefined}
      className={
        "mt-1 flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left transition-transform duration-150 active:scale-[0.96] " +
        (active ? "bg-green text-surface" : "hover:bg-surface")
      }
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium">{item.name}</span>
        <span className={"block text-xs " + (active ? "text-surface/80" : "text-muted")}>{item.aka}</span>
      </span>
      <span
        className={
          "shrink-0 rounded-full border px-2 py-0.5 text-xs " +
          (active ? "border-surface/40 text-surface" : "border-line text-muted")
        }
      >
        {item.level}
      </span>
    </button>
  );
}

function ChipRow({
  items,
  activeId,
  onPick,
}: {
  items: Movement[];
  activeId: string;
  onPick: (id: string) => void;
}) {
  if (items.length === 0) {
    return <p className="py-3 text-sm text-muted">Ничего не нашлось.</p>;
  }
  return (
    <div className="mt-3 flex w-full min-w-0 gap-2 overflow-x-auto pb-3">
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onPick(item.id)}
            aria-pressed={active}
            className={
              "h-11 shrink-0 rounded-full border px-3 text-sm transition-transform duration-150 active:scale-[0.96] " +
              (active
                ? "border-green bg-green text-surface"
                : "border-line bg-surface text-ink")
            }
          >
            {item.name}
          </button>
        );
      })}
    </div>
  );
}

function Legend() {
  const items: { voice: keyof typeof VOICE_LABEL; text: string }[] = [
    { voice: "ask", text: "просит — главная команда" },
    { voice: "hold", text: "держит — не пускает" },
    { voice: "yield", text: "отдаёт — позволяет" },
    { voice: "support", text: "тихо — на месте, не мешает" },
  ];
  const dot: Record<string, string> = {
    ask: "bg-brass-hot",
    hold: "bg-green",
    yield: "bg-brass",
    support: "bg-line",
  };
  return (
    <ul className="mx-auto mt-4 flex max-w-sm flex-wrap justify-center gap-x-3 gap-y-1">
      {items.map((item) => (
        <li key={item.voice} className="flex items-center gap-2 text-xs text-muted">
          <span className={"size-2.5 shrink-0 rounded-full " + dot[item.voice]} />
          {item.text}
        </li>
      ))}
    </ul>
  );
}

function Lesson({
  movement,
  view,
  focus,
  onFocus,
  onPick,
}: {
  movement: Movement;
  view: Resolved;
  focus: Focus;
  onFocus: (next: Focus) => void;
  onPick: (id: string) => void;
}) {
  return (
    <article className="space-y-4">
      <div className="hidden lg:block">
        <p className="text-xs tracking-widest text-muted uppercase">{groupTitle(movement.group)}</p>
        <h1 className="mt-1 font-display text-4xl leading-tight text-balance">{movement.name}</h1>
        <p className="mt-1 text-sm text-muted">{movement.aka}</p>
      </div>
      <p className="text-sm text-pretty text-ink">{movement.horse}</p>
      {movement.bendNote ? (
        <p className="rounded-2xl bg-brass-soft px-3 py-2 text-sm text-pretty text-ink">{movement.bendNote}</p>
      ) : null}

      <AidCard
        id="aid-rein"
        kicker="Рука"
        active={focus === "rein"}
        onClick={() => onFocus(focus === "rein" ? null : "rein")}
      >
        <ReinBody view={view} />
      </AidCard>
      <AidCard
        id="aid-leg"
        kicker="Шенкель"
        active={focus === "leg"}
        onClick={() => onFocus(focus === "leg" ? null : "leg")}
      >
        <LegBody view={view} />
      </AidCard>
      <AidCard
        id="aid-seat"
        kicker="Корпус"
        active={focus === "seat"}
        onClick={() => onFocus(focus === "seat" ? null : "seat")}
      >
        <SeatBody movement={movement} view={view} />
      </AidCard>

      <section>
        <h2 className="text-xs tracking-widest text-muted uppercase">Порядок</h2>
        <ol className="mt-2 space-y-2">
          {movement.steps.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm text-pretty">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brass-soft text-xs font-medium text-brass">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl bg-green-soft px-3 py-3">
        <h2 className="text-xs tracking-widest text-green uppercase">Как понять, что вышло</h2>
        <p className="mt-1 text-sm text-pretty text-ink">{movement.feel}</p>
      </section>
      <section className="rounded-2xl bg-brass-soft px-3 py-3">
        <h2 className="text-xs tracking-widest text-brass uppercase">Частая ошибка</h2>
        <p className="mt-1 text-sm text-pretty text-ink">{movement.fault}</p>
      </section>

      {movement.confuse && movement.confuse.length > 0 ? (
        <section>
          <h2 className="text-xs tracking-widest text-muted uppercase">Не путать</h2>
          <ul className="mt-2 space-y-2">
            {movement.confuse.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onPick(item.id)}
                  className="w-full rounded-2xl border border-line bg-surface px-3 py-3 text-left text-sm text-pretty transition-transform duration-150 active:scale-[0.96]"
                >
                  <span className="font-medium text-green">{getMovement(item.id).name}. </span>
                  {item.text}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="text-xs text-pretty text-muted">
        Учебная схема классической выездки. Лошадь читает согласованность корпуса, шенкеля и руки, а не силу.
        Если элемент разваливается — вернитесь к полуодержке или спросите тренера.
      </p>
    </article>
  );
}

function groupTitle(id: Movement["group"]): string {
  return GROUPS.find((group) => group.id === id)?.title ?? "";
}

function AidCard({
  id,
  kicker,
  active,
  onClick,
  children,
}: {
  id: string;
  kicker: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      id={id}
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        "w-full rounded-2xl border bg-surface px-3 py-3 text-left transition-transform duration-150 active:scale-[0.96] " +
        (active ? "border-green" : "border-line")
      }
    >
      <span className="text-xs tracking-widest text-green uppercase">{kicker}</span>
      <span className="mt-2 block">{children}</span>
    </button>
  );
}

function ReinBody({ view }: { view: Resolved }) {
  const same =
    view.rein.left.title === view.rein.right.title &&
    view.rein.left.text === view.rein.right.text &&
    view.rein.left.voice === view.rein.right.voice;
  if (same) {
    return (
      <AidCopy
        title={`Обе руки · ${VOICE_LABEL[view.rein.left.voice]}`}
        subtitle={view.rein.left.title}
        text={view.rein.left.text}
      />
    );
  }
  const order = sideOrder(view.bendSide);
  return (
    <div className="space-y-3">
      {order.map((side) => {
        const item = view.rein[side];
        const role = roleName(side, view.bendSide);
        return (
          <AidCopy
            key={side}
            title={`${sideName(side)} повод${role ? ` · ${role}` : ""} · ${VOICE_LABEL[item.voice]}`}
            subtitle={item.title}
            text={item.text}
          />
        );
      })}
    </div>
  );
}

function LegBody({ view }: { view: Resolved }) {
  const left = view.leg.left;
  const right = view.leg.right;
  const same =
    left.title === right.title &&
    left.text === right.text &&
    left.voice === right.voice &&
    left.at === right.at;
  if (same) {
    return (
      <AidCopy
        title={`Оба шенкеля · ${legPlace(left.at)} · ${VOICE_LABEL[left.voice]}`}
        subtitle={left.title}
        text={left.text}
      />
    );
  }
  return (
    <div className="space-y-3">
      {sideOrder(view.bendSide).map((side) => {
        const item = view.leg[side];
        const role = roleName(side, view.bendSide, true);
        return (
          <AidCopy
            key={side}
            title={`${sideName(side, true)} · ${legPlace(item.at)}${role ? ` · ${role}` : ""} · ${VOICE_LABEL[item.voice]}`}
            subtitle={item.title}
            text={item.text}
          />
        );
      })}
    </div>
  );
}

function SeatBody({ movement, view }: { movement: Movement; view: Resolved }) {
  const where =
    view.seatSide === "center"
      ? "по центру"
      : view.seatSide === view.bendSide
        ? "на внутреннюю кость"
        : "на наружную кость";
  const depth =
    movement.seat.depth === "deep"
      ? "глубже"
      : movement.seat.depth === "light"
        ? "легче"
        : "сопровождает";
  return (
    <AidCopy
      title={`${where} · ${depth} · ${VOICE_LABEL[movement.seat.voice]}`}
      subtitle={movement.seat.title}
      text={movement.seat.text}
    />
  );
}

function AidCopy({ title, subtitle, text }: { title: string; subtitle: string; text: string }) {
  return (
    <span className="block">
      <span className="block text-sm font-medium text-ink">{title}</span>
      <span className="mt-0.5 block text-sm text-brass">{subtitle}</span>
      <span className="mt-1 block text-sm text-pretty text-ink">{text}</span>
    </span>
  );
}

function sideOrder(bendSide: Side | null): Side[] {
  if (!bendSide) return ["left", "right"];
  return [bendSide, otherSide(bendSide)];
}
