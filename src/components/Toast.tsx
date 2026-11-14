export function Toast({ message }: { message: string }) {
  return (
    <div
      className="flex items-center w-100 p-4 text-body bg-neutral-primary-soft text-red-600 dark:text-red-500 rounded-base shadow-xs border border-default"
      role="alert"
    >
      <div className="ms-3 text-sm font-normal">{message}</div>
    </div>
  );
}
