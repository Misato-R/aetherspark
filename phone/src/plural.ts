/** English count with the right noun form: nOf(1, 'minute') = "1 minute", nOf(3, 'minute') = "3 minutes". */
const ODD: Record<string, string> = { yes: 'yeses', stretch: 'stretches', memory: 'memories' };
export const nOf = (n: number, one: string) => `${n} ${n === 1 ? one : ODD[one] ?? `${one}s`}`;
