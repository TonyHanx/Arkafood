import { SHOW_TABLE, tableOf } from './texts';

type Props = {
  caption: string;
  columns: readonly string[];
  /** The first cell of each row is its header. */
  rows: readonly (readonly string[])[];
};

/** The same data as the chart above it, for whoever cannot read it there. */
export function TablaDatos({ caption, columns, rows }: Props) {
  return (
    <details className="mt-1">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium text-ink-soft underline underline-offset-4 hover:no-underline">
        {SHOW_TABLE}
      </summary>
      {/* It scrolls on its own, so the keyboard needs to reach it. */}
      <div
        role="region"
        aria-label={tableOf(caption)}
        tabIndex={0}
        className="max-h-72 overflow-y-auto border-y border-line"
      >
        <table className="w-[calc(100%-0.75rem)] text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className="sticky top-0 bg-bg py-2 pl-3 text-right font-medium text-ink-soft first:pl-0 first:text-left"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([header, ...cells]) => (
              <tr key={header} className="border-t border-line">
                <th scope="row" className="py-2 text-left font-normal">
                  {header}
                </th>
                {cells.map((cell, index) => (
                  <td key={columns[index + 1]} className="py-2 pl-3 text-right whitespace-nowrap">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
