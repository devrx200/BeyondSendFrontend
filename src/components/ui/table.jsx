import { clsx } from "clsx";
export function Table({
  responsive,
  hover,
  striped,
  bordered,
  borderless,
  size,
  dark,
  className,
  ...props
}) {
  const table = (
    <table
      className={clsx(
        "table tw:w-full tw:caption-bottom tw:text-sm",
        hover && "table-hover",
        striped && "table-striped",
        bordered && "table-bordered",
        borderless && "table-borderless",
        size && "table-" + size,
        dark && "table-dark",
        className,
      )}
      {...props}
    />
  );
  return responsive ? (
    <div className="table-responsive tw:relative tw:w-full tw:overflow-x-auto">
      {table}
    </div>
  ) : (
    table
  );
}
