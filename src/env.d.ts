declare module "virtual:suoni" {
  export const SOUNDS: import("./sound").Sound[];
  /** Il suono della prima pressione dopo ogni apertura, se scelto in suoni.yaml. */
  export const FIRST_ID: string | undefined;
}
