import { Check, Car as CarIcon, X } from "lucide-react";
import { CAR_CATALOG, getCarById } from "../game/constants";
import type { CarLivery, StripeStyle, WingStyle } from "../game/types";
import { CarPreview } from "./CarPreview";

interface GarageModalProps {
  carId: string;
  onSelectCar: (carId: string) => void;
  onClose: () => void;
}

const STRIPE_LABEL: Record<StripeStyle, string> = {
  twin: "Twin stripes",
  center: "Centre stripe",
  offset: "Offset pinstripes",
  none: "Clean body",
};

const WING_LABEL: Record<WingStyle, string> = {
  gt: "GT rear wing",
  swan: "Swan-neck wing",
  ducktail: "Low ducktail",
};

function aeroChips(livery: CarLivery): string[] {
  return [STRIPE_LABEL[livery.stripeStyle], WING_LABEL[livery.wingStyle]];
}

export function GarageModal({ carId, onSelectCar, onClose }: GarageModalProps) {
  const activeCar = getCarById(carId);
  const selectedIndex = CAR_CATALOG.findIndex((car) => car.id === activeCar.id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Car garage"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 px-3 py-4 backdrop-blur-md sm:px-6"
    >
      <div className="animate-modal-rise flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/20 bg-neutral-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/5">
              <CarIcon className="h-4 w-4 text-white" />
            </span>
            <div>
              <p className="font-display text-sm font-bold italic tracking-[0.14em] text-white uppercase">
                GARAGE
              </p>
              <p className="font-mono-race text-[9px] tracking-wide text-neutral-400">
                {CAR_CATALOG.length} CARS · SAVED ON THIS DEVICE
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close garage"
            className="tap-icon-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:border-white hover:bg-white hover:text-black active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {/* Hero: the car currently selected */}
          <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-black/60 px-3 py-3">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-16 -right-12 h-40 w-40 rounded-full opacity-25 blur-3xl"
              style={{ backgroundColor: activeCar.livery.glow }}
            />
            <div className="relative flex items-center gap-3">
              <div className="h-16 w-32 shrink-0 sm:h-20 sm:w-40">
                <CarPreview livery={activeCar.livery} idSuffix="garage-hero" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/70"
                    style={{ backgroundColor: activeCar.livery.body }}
                  />
                  <span className="font-display truncate text-base font-bold tracking-wider text-white uppercase sm:text-lg">
                    {activeCar.name}
                  </span>
                </div>
                <p className="font-mono-race mt-0.5 truncate text-[9.5px] text-neutral-400">
                  {activeCar.tagline}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <span className="font-display rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 text-[8.5px] font-bold tracking-[0.14em] text-white/70 uppercase">
                    {selectedIndex + 1}/{CAR_CATALOG.length} IN USE
                  </span>
                  {aeroChips(activeCar.livery).map((chip) => (
                    <span
                      key={chip}
                      className="font-display rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[8.5px] font-bold tracking-[0.12em] text-white/55 uppercase"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Grid */}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CAR_CATALOG.map((car) => {
              const selected = car.id === activeCar.id;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectCar(car.id)}
                  aria-pressed={selected}
                  aria-label={`Drive the ${car.name}`}
                  className={`group relative flex cursor-pointer flex-col items-center gap-1 overflow-hidden rounded-2xl border p-1.5 pt-2 transition active:scale-[0.98] ${
                    selected
                      ? "border-white bg-white/12 shadow-[0_0_0_1px_rgba(255,255,255,0.6)_inset]"
                      : "border-white/12 bg-white/4 hover:border-white/40 hover:bg-white/8"
                  }`}
                >
                  <span className="h-9 w-full sm:h-11">
                    <CarPreview livery={car.livery} idSuffix={`garage-${car.id}`} />
                  </span>
                  <span
                    className={`font-display w-full truncate text-center text-[9px] font-bold tracking-[0.1em] uppercase sm:text-[10px] ${
                      selected ? "text-white" : "text-neutral-300 group-hover:text-white"
                    }`}
                  >
                    {car.name}
                  </span>
                  <span className="font-mono-race w-full truncate text-center text-[8px] text-white/35">
                    {WING_LABEL[car.livery.wingStyle]}
                  </span>
                  {selected && (
                    <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-black">
                      <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <p className="font-mono-race mt-2.5 text-center text-[9px] leading-snug text-white/30">
            Pick a car to race in it instantly. Your choice carries into online rooms.
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-1.5 border-t border-white/10 px-4 py-3">
          <span className="font-mono-race min-w-0 flex-1 truncate text-[9px] tracking-wide text-white/40">
            <span className="text-white/70">{activeCar.name}</span> · {activeCar.tagline}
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
