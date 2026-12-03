export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  return <span className={`font-serif font-semibold leading-tight text-brand ${size === "lg" ? "text-[26px]" : "text-2xl"}`}>Oluso</span>;
}
