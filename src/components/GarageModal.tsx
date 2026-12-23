import { Check, ChevronRight, Gauge, Palette, Shield, X } from "lucide-react";
import type { CSSProperties } from "react";
import { CAR_CATALOG, getCarById } from "../game/constants";
import type { CarLivery, StripeStyle, WingStyle } from "../game/types";
import { CarPreview } from "./CarPreview";

interface GarageModalProps {
  carId: string;
  onSelectCar: (carId: string) => void;
  onClose: () => void;
}

const STRIPE_LABEL: Record<StripeStyle, string> = {
  twin: "Twin racing stripes",
  center: "Centre racing stripe",
  offset: "Offset pinstripes",
  none: "Uninterrupted bodywork",
};

const WING_LABEL: Record<WingStyle, string> = {
  gt: "GT aero wing",
  swan: "Swan-neck aero",
  ducktail: "Low ducktail",
};

function aeroChips(livery: CarLivery): string[] {
  return [STRIPE_LABEL[livery.stripeStyle], WING_LABEL[livery.wingStyle]];
}

export function GarageModal({ carId, onSelectCar, onClose }: GarageModalProps) {
  const activeCar = getCarById(carId);
  const selectedIndex = Math.max(0, CAR_CATALOG.findIndex((car) => car.id === activeCar.id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Car garage"
      className="garage-backdrop fixed inset-0 z-40 flex items-center justify-center overflow-y-auto px-3 py-4 sm:px-6"
    >
      <div className="garage-shell animate-modal-rise relative flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border border-white/12 shadow-[0_32px_120px_rgba(0,0,0,0.8)]">
        <div className="garage-grain pointer-events-none absolute inset-0" aria-hidden="true" />

        <header className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="garage-mark flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15">
              <Gauge className="h-[18px] w-[18px] text-white" strokeWidth={1.7} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-display text-base font-bold italic tracking-[0.16em] text-white uppercase sm:text-lg">
                  The Garage
                </p>
                <span className="font-mono-race hidden rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[8px] tracking-[0.18em] text-white/45 sm:inline-flex">
                  PIT LANE / 01
                </span>
              </div>
              <p className="font-mono-race mt-0.5 text-[9px] tracking-[0.12em] text-white/40 uppercase sm:text-[10px]">
                Six builds · one starting grid
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close garage"
            className="tap-icon-sm flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.03] text-white/65 transition hover:border-white/35 hover:bg-white/10 hover:text-white active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
          <div className="grid gap-3 lg:grid-cols-[1.08fr_0.92fr] lg:gap-5">
            <section
              className="garage-hero relative flex min-h-[280px] flex-col justify-between overflow-hidden rounded-[22px] border border-white/10 p-4 sm:min-h-[360px] sm:p-6"
              style={{ "--car-glow": activeCar.livery.glow } as CSSProperties}
              aria-label={`${activeCar.name} selected car details`}
            >
              <div className="garage-sweep pointer-events-none absolute inset-0" aria-hidden="true" />
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono-race text-[9px] tracking-[0.22em] text-white/45 uppercase">
                    Current build <span className="text-white/25">/</span> {String(selectedIndex + 1).padStart(2, "0")}
                  </p>
                  <h2 className="font-display mt-2 text-3xl leading-none font-bold italic tracking-[0.06em] text-white uppercase sm:text-4xl">
                    {activeCar.name}
                  </h2>
                  <p className="font-mono-race mt-2 max-w-[27ch] text-[10px] leading-relaxed text-white/55 sm:text-xs">
                    {activeCar.tagline}
                  </p>
                </div>
                <div className="garage-live flex shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-black/25 px-2.5 py-1.5">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.9)]" />
                  <span className="font-mono-race text-[8px] tracking-[0.14em] text-white/70 uppercase">Race ready</span>
                </div>
              </div>

              <div className="garage-car-stage relative mx-auto my-1 flex h-[132px] w-full max-w-[560px] items-center justify-center sm:h-[178px]">
                <div className="garage-orbit pointer-events-none absolute h-[82%] w-[88%] rounded-[50%] border border-white/[0.09]" aria-hidden="true" />
                <div className="garage-orbit garage-orbit-inner pointer-events-none absolute h-[65%] w-[70%] rounded-[50%] border border-dashed border-white/[0.08]" aria-hidden="true" />
                <div className="garage-spotlight pointer-events-none absolute h-[72%] w-[84%] rounded-full blur-2xl" aria-hidden="true" />
                <div className="relative z-10 h-full w-full drop-shadow-[0_24px_22px_rgba(0,0,0,0.55)]">
                  <CarPreview livery={activeCar.livery} idSuffix="garage-hero" />
                </div>
              </div>

              <div className="relative z-10 flex flex-wrap items-end justify-between gap-3 border-t border-white/10 pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {aeroChips(activeCar.livery).map((chip, index) => (
                    <span key={chip} className="garage-spec-chip inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2 py-1.5">
                      {index === 0 ? <Palette className="h-3 w-3" /> : <Shield className="h-3 w-3" />}
                      <span className="font-mono-race text-[8px] tracking-wide sm:text-[9px]">{chip}</span>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5" aria-label="Paint palette">
                  {[activeCar.livery.body, activeCar.livery.stripe, activeCar.livery.accent].map((color, index) => (
                    <span
                      key={`${color}-${index}`}
                      title={["Body paint", "Stripe", "Aero accent"][index]}
                      className="h-4 w-4 rounded-full border border-white/35 shadow-[0_1px_8px_rgba(0,0,0,0.45)]"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </section>

            <section className="flex min-h-0 flex-col" aria-label="Choose a car">
              <div className="mb-2 flex items-end justify-between px-1">
                <div>
                  <p className="font-display text-[11px] font-bold tracking-[0.18em] text-white/75 uppercase">Select your machine</p>
                  <p className="font-mono-race mt-1 text-[9px] text-white/35">All liveries carry into online rooms</p>
                </div>
                <span className="font-mono-race text-[9px] tabular-nums text-white/35">{String(CAR_CATALOG.length).padStart(2, "0")} BUILDS</span>
              </div>

              <div className="garage-car-list grid grid-cols-2 gap-2 sm:gap-2.5">
                {CAR_CATALOG.map((car, index) => {
                  const selected = car.id === activeCar.id;
                  return (
                    <button
                      key={car.id}
                      type="button"
                      onClick={() => onSelectCar(car.id)}
                      aria-pressed={selected}
                      aria-label={`Select ${car.name}, ${car.tagline}`}
                      className={`garage-car-card group relative flex min-h-[112px] cursor-pointer flex-col overflow-hidden rounded-2xl border p-2 text-left transition duration-200 sm:min-h-[142px] sm:p-3 ${
                        selected
                          ? "garage-car-card-selected border-white/45 bg-white/[0.095]"
                          : "border-white/[0.09] bg-white/[0.025] hover:border-white/25 hover:bg-white/[0.06]"
                      }`}
                    >
                      <span className="absolute top-2 left-2 font-mono-race text-[8px] tracking-[0.14em] text-white/30">
                        BUILD {String(index + 1).padStart(2, "0")}
                      </span>
                      {selected && (
                        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-black shadow-[0_0_18px_rgba(255,255,255,0.28)]">
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                      )}
                      <span className="garage-card-glow pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100" style={{ "--car-glow": car.livery.glow } as CSSProperties} />
                      <span className="relative mt-3 h-[54px] w-full sm:mt-4 sm:h-[72px]">
                        <CarPreview livery={car.livery} idSuffix={`garage-${car.id}`} />
                      </span>
                      <span className="relative mt-auto flex w-full items-center justify-between gap-1">
                        <span className={`font-display truncate text-[9px] font-bold tracking-[0.12em] uppercase sm:text-[10px] ${selected ? "text-white" : "text-white/65 group-hover:text-white"}`}>
                          {car.name}
                        </span>
                        <span className="h-2 w-2 shrink-0 rounded-full border border-white/50" style={{ backgroundColor: car.livery.body }} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        <footer className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-t border-white/10 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono-race truncate text-[9px] tracking-[0.08em] text-white/40">
              <span className="text-white/75">{activeCar.name}</span> <span className="text-white/20">/</span> {activeCar.tagline}
            </p>
            <p className="font-mono-race mt-1 hidden text-[8px] tracking-[0.12em] text-white/25 uppercase sm:block">Selection saves to your driver profile</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="font-display inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-[11px] font-bold italic tracking-[0.16em] text-black uppercase shadow-[0_8px_24px_rgba(255,255,255,0.12)] transition hover:bg-neutral-200 active:translate-y-px"
          >
            Back to grid <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </footer>
      </div>
    </div>
  );
}
