import { LAUNCH_MODE } from "./mode";
/** The official presentation: unfinished placeholders and demonstration sign-in details are not shown there. */
export const isLaunchPresentation = () => LAUNCH_MODE || process.env.VERCEL_ENV === "production";
