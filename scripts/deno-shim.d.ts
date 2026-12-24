// The few Deno APIs the Edge Functions use, so `npm run typecheck:functions`
// can check them with the app's TypeScript (Deno is not installed here).
declare namespace Deno {
  function serve(handler: (req: Request) => Response | Promise<Response>): unknown;
  const env: { get(name: string): string | undefined };
}

// SheetJS (npm:xlsx, not installed here); only what
// export-report uses.
declare module 'npm:xlsx@0.18.5' {
  type Cell = string | number | boolean | null;
  interface WorkSheet {
    [key: string]: unknown;
  }
  interface WorkBook {
    SheetNames: string[];
  }
  export const utils: {
    aoa_to_sheet(rows: Cell[][]): WorkSheet;
    book_new(): WorkBook;
    book_append_sheet(book: WorkBook, sheet: WorkSheet, name: string): void;
  };
  export function write(book: WorkBook, options: { type: 'array'; bookType: 'xlsx' }): unknown;
}
