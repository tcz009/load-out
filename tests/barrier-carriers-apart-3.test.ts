// Part 3 of 3 of the barrier carriers' whole jobs, in a file of its own so the parts run side by side.
(globalThis as {carriersPart?:number}).carriersPart=2;
await import('./barrier-carriers-apart.test');
export {};
