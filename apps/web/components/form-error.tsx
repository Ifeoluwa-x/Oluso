export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="m-0 rounded-[10px] border border-crit-bg bg-[#fff5f6] px-3.5 py-2.5 text-sm font-medium text-crit">
      {message}
    </p>
  );
}
