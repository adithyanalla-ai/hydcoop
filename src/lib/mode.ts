/** Public Launch Mode: an informational site with no records and no sign-in. It is the default for any Vercel deployment
    that has no database of its own, so fictional data can never be published by omission. LAUNCH_MODE=public forces it;
    LAUNCH_MODE=off brings the demonstration back on a Preview, never on Production. */
const env = process.env;
const explicit = env.APP_ENVIRONMENT || env.APP_MODE;
const database = !!(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const usable = database && explicit !== "demo";
export const LAUNCH_MODE =
  env.LAUNCH_MODE === "public" ||
  (env.VERCEL_ENV === "production" && !usable) ||
  (env.VERCEL_ENV === "preview" && !database && env.LAUNCH_MODE !== "off");
