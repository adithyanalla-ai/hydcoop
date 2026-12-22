/** Every supplied illustration, by name. Components take a name, never a path. */
const dir = "/images/hydcoop";
const icon = (n: string) => `${dir}/icon-${n}.webp`;

export const HERO = { src: `${dir}/hero-illustration.webp`, width: 1448, height: 1086, background: "#FEF7EC" };
export const ART = {
  society: icon("society"), membership: icon("membership"), loans: icon("loans"), savings: icon("savings"), shareCapital: icon("share-capital"),
  nominees: icon("nominees"), welfare: icon("welfare"), scholarships: icon("scholarships"), retirement: icon("retirement"), deductions: icon("deductions"),
  statements: icon("statements"), surety: icon("surety"), grievances: icon("grievances"), transparency: icon("transparency"), notices: icon("notices"),
  helpdesk: icon("helpdesk"), login: icon("login"), digital: icon("digital-services"), board: icon("board"), documents: icon("documents"),
} as const;
export type ArtName = keyof typeof ART;
