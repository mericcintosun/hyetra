// Shorthand declarations for the two server-only packages that lib/adapter-real.ts
// loads with a dynamic import and reads through its own narrow interfaces. They keep
// the build green whether or not the installed package ships its own types.
// Remove them once the SDK version is pinned and lib/adapter-real.ts uses its types.
declare module "@pm-amm/sdk";
declare module "@anchor-lang/core";
