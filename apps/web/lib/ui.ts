const button =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-4 text-[15px] font-semibold no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const buttonPrimary = `${button} bg-brand text-white! hover:bg-brand-dark`;
export const buttonLarge = `${buttonPrimary} h-[52px]! px-7! text-base!`;
export const buttonOutline = `${button} border-[1.5px] border-brand bg-transparent text-brand! hover:bg-brand/5`;
export const buttonGhost = `${button} font-medium text-ink! hover:bg-ink/5`;

export const underlineInput =
  "w-full border-0 border-b-[1.5px] border-field bg-transparent py-2 text-lg text-ink outline-none transition-colors placeholder:text-faint focus:border-brand";

export const panel = "rounded-[12px] border border-line bg-surface";
export const label = "text-[15px] font-medium";
export const eyebrow = "text-[13px] font-medium uppercase tracking-[0.08em] text-soft";
export const sectionLabel = "text-xs font-semibold uppercase tracking-[0.08em] text-soft";
export const pageTitle = "m-0 font-serif text-[40px] leading-[1.1] font-medium";
