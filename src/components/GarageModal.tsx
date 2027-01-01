import { useEffect } from "react";
import { Check, Coins, Lock, X } from "lucide-react";
import { CAR_CATALOG, GLOW_PRESETS, PAINT_PRESETS, RIM_PRESETS, getCarById, getCarMeta } from "../drive/cars";
import { applyCustomization } from "../drive/storage";
import type { CarCustomization, StripeStyle, WingStyle } from "../drive/types";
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
  twin: "TWIN",
  center: "MID",
  offset: "SIDE",
  none: "NONE",
};
const WING_LABEL: Record<WingStyle, string> = {
  gt: "GT",
  swan: "SWAN",
  ducktail: "DUCK",
};

function StatBar({ label, value, tone }: { label: string; value: number; tone: string }) {
  const pct = Math.max(8, Math.min(100, value));
  return (
    <div className="flex items-center gap-2">
      <span className="font-data w-8 text-[11px] font-bold text-[#a89fc4] uppercase">{label}</span>
      <div className="inset-panel h-3 flex-1 overflow-hidden p-0.5">
        <div className="progress-fill h-full transition-all duration-200" style={{ width: `${pct}%`, color: tone }} />
      </div>
      <span className="font-data w-7 text-right text-[11px] font-bold text-[#f8f4e6]">{Math.round(value)}</span>
    </div>
  );
}

function SwatchRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-data text-[11px] font-bold tracking-[0.12em] text-[#a89fc4] uppercase">{label}</p>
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const swatchBtn = (active: boolean, hex: string, title: string, onClick: () => void) => (
    <button
      key={hex + title}
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={cn(
        "h-8 w-8 cursor-pointer border-2 shadow-[2px_2px_0_#040308] active:translate-x-[1px] active:translate-y-[1px]",
        active ? "border-[#fef08a] ring-2 ring-[#fbbf24]" : "border-[#3a3258] hover:border-[#f8f4e6]"
      )}
      style={{ backgroundColor: hex }}
    />
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Car garage and paint shop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0914]/84 px-3 py-4 sm:px-6"
      onClick={onClose}
    >
      <div
        className="panel animate-modal-rise flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="checkered-flag h-2.5 w-full shrink-0 border-b-2 border-[#f8f4e6]" />
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#3a3258] bg-[#1b162d] px-4 py-3">
          <div>
            <p className="font-display text-xs font-bold text-[#fef08a] uppercase sm:text-sm">PIT GARAGE</p>
            <p className="font-data mt-0.5 text-[10px] text-[#a89fc4]">WIN RACES * BUY CARS * PAINT</p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-data flex items-center gap-1.5 border-2 border-[#fbbf24] bg-[#2a1f0b] px-2.5 py-1 text-[12px] font-bold text-[#fef08a]">
              <Coins className="h-3.5 w-3.5 text-[#fbbf24]" /> {coins.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close garage"
              className="tap-icon-sm btn flex h-8 w-8 cursor-pointer items-center justify-center"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {/* Showcase */}
          <div className="inset-panel relative overflow-hidden p-3">
            <div className="relative flex items-center gap-3">
              <div className="h-16 w-32 shrink-0 sm:h-20 sm:w-40">
                <CarPreview livery={effective} idSuffix="garage-hero" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display truncate text-xs font-bold text-[#fef08a] uppercase sm:text-sm">{activeCar.name}</p>
                <p className="font-data truncate text-[10px] text-[#a89fc4] uppercase">
                  {meta.classLabel}
                </p>
                <div className="mt-2 space-y-1.5">
                  <StatBar label="SPD" value={speedStat} tone="#ef4444" />
                  <StatBar label="HND" value={meta.handling} tone="#38bdf8" />
                  <StatBar label="NTR" value={meta.nitro} tone="#fbbf24" />
                </div>
              </div>
            </div>
            {!owned && (
              <button
                type="button"
                onClick={() => onBuyCar(activeCar.id)}
                disabled={coins < meta.price}
                className="btn-gold font-display relative mt-3 flex w-full cursor-pointer items-center justify-center gap-2 py-2.5 text-[12px] font-bold uppercase disabled:cursor-not-allowed disabled:border-[#3a3258] disabled:bg-[#1d1831] disabled:text-[#6c6487] disabled:shadow-none"
              >
                <Coins className="h-4 w-4" />
                {coins >= meta.price ? `BUY ${meta.price.toLocaleString()} COINS` : `NEED ${meta.price.toLocaleString()}`}
              </button>
            )}
          </div>

          {/* Car Grid */}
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
                    "group relative flex cursor-pointer flex-col items-center gap-1 border-2 p-1.5 pt-2 shadow-[2px_2px_0_#040308]",
                    selected
                      ? "border-[#fef08a] bg-[#2c244a]"
                      : carOwned
                        ? "border-[#3a3258] bg-[#141122] hover:border-[#f8f4e6]"
                        : "border-[#3a3258] bg-[#0b0914] hover:border-[#fbbf24]"
                  )}
                >
                  <span className={cn("h-9 w-full sm:h-11", !carOwned && "opacity-50")}>
                    <CarPreview livery={previewLivery} idSuffix={`garage-${car.id}`} />
                  </span>
                  <span className={cn("font-data w-full truncate text-center text-[11px] font-bold uppercase", selected ? "text-[#fef08a]" : "text-[#f8f4e6]")}>
                    {car.name}
                  </span>
                  {carOwned ? (
                    <span className="font-data w-full truncate text-center text-[9px] text-[#a89fc4]">{carMeta.classLabel.split("·")[1]?.trim() ?? ""}</span>
                  ) : (
                    <span className="font-data flex w-full items-center justify-center gap-1 text-[10px] text-[#fbbf24]">
                      <Lock className="h-2.5 w-2.5" /> {carMeta.price.toLocaleString()}
                    </span>
                  )}
                  {selected && (
                    <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center border border-[#0b0914] bg-[#fbbf24] text-[#0b0914]">
                      <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Paint Shop */}
          <div className={cn("panel-dim mt-4 space-y-3 p-3", !owned && "pointer-events-none opacity-40")}>
            <p className="font-data text-[12px] font-bold tracking-[0.14em] text-[#fef08a] uppercase">
              PAINT SHOP * {activeCar.name}
            </p>
            <SwatchRow label="BODY PAINT">
              {PAINT_PRESETS.map((p) => swatchBtn(customization.paint === p.hex, p.hex, p.label, () => set({ paint: p.hex })))}
              <button
                type="button"
                onClick={() => set({ paint: null })}
                aria-pressed={customization.paint === null}
                className={cn(
                  "font-data h-8 cursor-pointer border-2 px-2.5 text-[11px] font-bold uppercase",
                  customization.paint === null ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]" : "border-[#3a3258] bg-[#141122] text-[#a89fc4] hover:border-[#f8f4e6]"
                )}
              >
                STOCK
              </button>
            </SwatchRow>

            <div className="grid grid-cols-2 gap-3">
              <SwatchRow label="STRIPES">
                {(Object.keys(STRIPE_LABEL) as StripeStyle[]).map((s) => {
                  const active = (customization.stripeStyle ?? activeCar.livery.stripeStyle) === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => set({ stripeStyle: s })}
                      aria-pressed={active}
                      className={cn(
                        "font-data cursor-pointer border-2 px-2 py-1 text-[11px] font-bold uppercase",
                        active ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]" : "border-[#3a3258] bg-[#141122] text-[#a89fc4] hover:border-[#f8f4e6]"
                      )}
                    >
                      {STRIPE_LABEL[s]}
                    </button>
                  );
                })}
              </SwatchRow>
              <SwatchRow label="WING">
                {(Object.keys(WING_LABEL) as WingStyle[]).map((w) => {
                  const active = (customization.wingStyle ?? activeCar.livery.wingStyle) === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => set({ wingStyle: w })}
                      aria-pressed={active}
                      className={cn(
                        "font-data cursor-pointer border-2 px-2 py-1 text-[11px] font-bold uppercase",
                        active ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]" : "border-[#3a3258] bg-[#141122] text-[#a89fc4] hover:border-[#f8f4e6]"
                      )}
                    >
                      {WING_LABEL[w]}
                    </button>
                  );
                })}
              </SwatchRow>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <SwatchRow label="RIMS (DRIVE)">
                {RIM_PRESETS.map((r) => swatchBtn(customization.rim === r.hex, r.hex, r.label, () => set({ rim: r.hex })))}
              </SwatchRow>
              <SwatchRow label="UNDERGLOW">
                {GLOW_PRESETS.map((g) => swatchBtn(customization.glow === g.hex, g.hex, g.label, () => set({ glow: g.hex })))}
              </SwatchRow>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 border-t-2 border-[#3a3258] bg-[#1b162d] px-4 py-3">
          <span className="font-data min-w-0 flex-1 truncate text-[11px] text-[#a89fc4]">
            <span className="text-[#fef08a]">{activeCar.name}</span> * {owned ? "READY" : "LOCKED"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="btn-gold font-display cursor-pointer px-4 py-2 text-[12px] font-bold uppercase"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
