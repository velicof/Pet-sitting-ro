export function run(cmd: string, args: string[], opt?: object): unknown;
export function readEnv(file: string): Record<string, string>;
export function localStack(): Record<string, string>;
export function isLocal(url: string): boolean;
