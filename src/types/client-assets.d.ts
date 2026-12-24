// `@client/<file>` is resolved by metro.config.js to the current client's
// assets folder (clients/<CLIENT>/assets/<file>).
declare module '@client/*' {
  const source: number;
  export default source;
}
