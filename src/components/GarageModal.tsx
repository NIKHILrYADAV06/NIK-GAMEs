import { Check, Coins, Lock, X } from "lucide-react";
import { CAR_CATALOG, GLOW_PRESETS, PAINT_PRESETS, RIM_PRESETS, getCarById, getCarMeta } from "../game/constants";
import { applyCustomization } from "../game/storage";
import type { CarCustomization, StripeStyle, WingStyle } from "../game/types";
import { cn } from "../utils/cn";
import { CarPreview } from "./CarPreview";

interface GarageModalProps {
  carId: string;
  coins: number;
  ownedCars: string[];
  customization: CarCustomization;
  onSelectCar: (carId: string) => void;
  onBuyCar: (carId: string) => void;
  onCustomizationChange: (custom: CarCustomization) => void;
  onClose: () => void;
}

const STRIPE_LABEL: Record<StripeStyle, string> = {
  twin: "Twin",
  center: "Centre",
  offset: "Offset",
  none: "Clean",
};
const WING_LABEL: Record<WingStyle, string> = {
  gt: "GT Wing",
  swan: "Swan Neck",
  ducktail: "Ducktail",
};

function StatBar({ label, value, tone }: { label: string; value: number; tone: string }) {
  const pct = Math.max(4, Math.min(100, value));
  return (
    <div className="flex items-center gap-2">
      <span className="font-display w-8 text-[8.5px] font-bold tracking-[0.14em] text-white/45 uppercase">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: tone }} />
      </div>
      <span className="font-mono-race w-7 text-right text-[9px] text-white/60">{Math.round(value)}</span>
    </div>
  );
}

function SwatchRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="font-display text-[9px] font-bold tracking-[0.22em] text-white/40 uppercase">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export function GarageModal({
  carId, coins, ownedCars, customization, onSelectCar, onBuyCar, onCustomizationChange, onClose,
}: GarageModalProps) {
  const activeCar = getCarById(carId);
  const meta = getCarMeta(activeCar.id);
  const owned = ownedCars.includes(activeCar.id);
  const effective = applyCustomization(activeCar.livery, customization);
  const speedStat = Math.round(((meta.topSpeedMps - 40) / 10) * 100);
  const set = (patch: Partial<CarCustomization>) => onCustomizationChange({ ...customization, ...patch });

  const swatchBtn = (active: boolean, hex: string, title: string, onClick: () => void) => (
    <button
      key={hex + title}
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={cn(
        "h-9 w-9 cursor-pointer rounded-full border-2 transition active:scale-90",
        active ? "border-white shadow-[0_0_0_2px_rgba(255,255,255,0.35)]" : "border-white/25 hover:border-white/70"
      )}
      style={{ backgroundColor: hex }}
    />
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Car garage and paint shop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-3 py-4 backdrop-blur-md sm:px-6"
    >
      <div className="animate-modal-rise flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/20 bg-neutral-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div>
            <p className="font-display text-sm font-bold italic tracking-[0.14em] text-white uppercase">Garage & Paint Shop</p>
            <p className="font-mono-race text-[9px] tracking-wide text-neutral-400">EARN COINS IN RACES · CUSTOMIZE ANY CAR YOU OWN</p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1.5 text-[11px] font-bold text-amber-100">
              <Coins className="h-3.5 w-3.5" /> {coins.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close garage"
              className="tap-icon-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:border-white hover:bg-white hover:text-black active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {/* Hero: selected car with live customization + stats */}
          <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-black/60 px-3 py-3">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-16 -right-12 h-40 w-40 rounded-full opacity-25 blur-3xl"
              style={{ backgroundColor: effective.glow }}
            />
            <div className="relative flex items-center gap-3">
              <div className="h-16 w-32 shrink-0 sm:h-20 sm:w-40">
                <CarPreview livery={effective} idSuffix="garage-hero" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display truncate text-base font-bold tracking-wider text-white uppercase sm:text-lg">{activeCar.name}</p>
                <p className="font-mono-race truncate text-[9px] text-neutral-400">
                  {meta.classLabel} · {activeCar.tagline}
                </p>
                <div className="mt-2 space-y-1">
                  <StatBar label="SPD" value={speedStat} tone="#F87171" />
                  <StatBar label="HND" value={meta.handling} tone="#38BDF8" />
                  <StatBar label="NTR" value={meta.nitro} tone="#C084FC" />
                </div>
              </div>
            </div>
            {!owned && (
              <button
                type="button"
                onClick={() => onBuyCar(activeCar.id)}
                disabled={coins < meta.price}
                className="font-display relative mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-300 py-2.5 text-xs font-bold tracking-[0.16em] text-black uppercase transition hover:bg-amber-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40"
              >
                <Coins className="h-4 w-4" />
                {coins >= meta.price ? `Buy for ${meta.price.toLocaleString()} coins` : `Need ${meta.price.toLocaleString()} coins — race to earn more`}
              </button>
            )}
          </div>

          {/* Car grid */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {CAR_CATALOG.map((car) => {
              const selected = car.id === activeCar.id;
              const carOwned = ownedCars.includes(car.id);
              const carMeta = getCarMeta(car.id);
              const affordable = coins >= carMeta.price;
              const previewLivery = selected ? effective : car.livery;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => (carOwned ? onSelectCar(car.id) : affordable ? onBuyCar(car.id) : undefined)}
                  aria-pressed={selected}
                  aria-label={carOwned ? `Drive the ${car.name}` : `Buy ${car.name} for ${carMeta.price} coins`}
                  className={cn(
                    "group relative flex cursor-pointer flex-col items-center gap-1 overflow-hidden rounded-2xl border p-1.5 pt-2 transition active:scale-[0.98]",
                    selected
                      ? "border-white bg-white/12 shadow-[0_0_0_1px_rgba(255,255,255,0.6)_inset]"
                      : carOwned
                        ? "border-white/12 bg-white/[0.04] hover:border-white/40 hover:bg-white/8"
                        : "border-white/10 bg-black/40 hover:border-amber-200/50"
                  )}
                >
                  <span className={cn("h-9 w-full sm:h-11", !carOwned && "opacity-55 saturate-50")}>
                    <CarPreview livery={previewLivery} idSuffix={`garage-${car.id}`} />
                  </span>
                  <span className={cn("font-display w-full truncate text-center text-[9px] font-bold tracking-[0.1em] uppercase sm:text-[10px]", selected ? "text-white" : "text-neutral-300 group-hover:text-white")}>
                    {car.name}
                  </span>
                  {carOwned ? (
                    <span className="font-mono-race w-full truncate text-center text-[8px] text-white/35">{carMeta.classLabel.split("·")[1]?.trim() ?? ""}</span>
                  ) : (
                    <span className="font-mono-race flex w-full items-center justify-center gap-1 text-[8px] text-amber-200/90">
                      <Lock className="h-2.5 w-2.5" /> {carMeta.price.toLocaleString()}
                    </span>
                  )}
                  {selected && (
                    <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-black">
                      <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Paint shop */}
          <div className={cn("mt-4 space-y-3.5 rounded-2xl border border-white/12 bg-white/[0.03] p-3", !owned && "pointer-events-none opacity-40")}>
            <p className="font-display text-[10px] font-bold tracking-[0.24em] text-white/70 uppercase">
              Paint shop — {activeCar.name}
            </p>
            <SwatchRow label="Body colour">
              {PAINT_PRESETS.map((p) => swatchBtn(customization.paint === p.hex, p.hex, p.label, () => set({ paint: p.hex })))}
              <button
                type="button"
                onClick={() => set({ paint: null })}
                aria-pressed={customization.paint === null}
                className={cn(
                  "font-display h-9 cursor-pointer rounded-full border px-2.5 text-[8px] font-bold tracking-widest uppercase transition active:scale-95",
                  customization.paint === null ? "border-white bg-white text-black" : "border-white/25 text-white/60 hover:border-white/60"
                )}
              >
                Stock
              </button>
            </SwatchRow>

            <div className="grid grid-cols-2 gap-3">
              <SwatchRow label="Stripes">
                {(Object.keys(STRIPE_LABEL) as StripeStyle[]).map((s) => {
                  const active = (customization.stripeStyle ?? activeCar.livery.stripeStyle) === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => set({ stripeStyle: s })}
                      aria-pressed={active}
                      className={cn(
                        "font-display cursor-pointer rounded-lg border px-2 py-1.5 text-[9px] font-bold tracking-widest uppercase transition active:scale-95",
                        active ? "border-white bg-white text-black" : "border-white/20 text-white/60 hover:border-white/50 hover:text-white"
                      )}
                    >
                      {STRIPE_LABEL[s]}
                    </button>
                  );
                })}
              </SwatchRow>
              <SwatchRow label="Rear wing">
                {(Object.keys(WING_LABEL) as WingStyle[]).map((w) => {
                  const active = (customization.wingStyle ?? activeCar.livery.wingStyle) === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => set({ wingStyle: w })}
                      aria-pressed={active}
                      className={cn(
                        "font-display cursor-pointer rounded-lg border px-2 py-1.5 text-[9px] font-bold tracking-widest uppercase transition active:scale-95",
                        active ? "border-white bg-white text-black" : "border-white/20 text-white/60 hover:border-white/50 hover:text-white"
                      )}
                    >
                      {WING_LABEL[w]}
                    </button>
                  );
                })}
              </SwatchRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <SwatchRow label="Rims (Drive GP)">
                {RIM_PRESETS.map((r) => swatchBtn(customization.rim === r.hex, r.hex, r.label, () => set({ rim: r.hex })))}
              </SwatchRow>
              <SwatchRow label="Underglow">
                {GLOW_PRESETS.map((g) => swatchBtn(customization.glow === g.hex, g.hex, g.label, () => set({ glow: g.hex })))}
              </SwatchRow>
            </div>
            <p className="text-[9px] leading-snug text-white/35">
              Paint, stripes, wing and underglow apply in both Typing GP and Drive GP. Rims style your Drive GP wheels.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-1.5 border-t border-white/10 px-4 py-3">
          <span className="font-mono-race min-w-0 flex-1 truncate text-[9px] tracking-wide text-white/40">
            <span className="text-white/70">{activeCar.name}</span> · {owned ? "READY TO RACE" : "LOCKED — EARN COINS TO BUY"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="font-display cursor-pointer rounded-xl bg-white px-4 py-2.5 text-xs font-bold italic tracking-[0.16em] text-black uppercase transition hover:bg-neutral-100 active:translate-y-px"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
