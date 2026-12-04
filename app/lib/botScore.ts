/**
 * How likely a visit was made by an automated browser. A rough guess from a few signals, not a measurement:
 * it only labels the Discord visitor alert and never blocks or hides anything.
 */
export type VisitSignals = {
  automated: boolean;        // the browser reports it is being driven by software
  headless: boolean;         // headless / automation tool named in the user agent
  noLanguage: boolean;       // no preferred language at all
  oddScreen: boolean;        // no screen size, or the default window of a headless browser
  interacted: boolean;       // real mouse, touch, scroll or key input
  seconds: number;           // how long the page was open when the alert was sent
  referrer: string;          // host the visitor came from, "" when direct
};

const SEARCH = /(^|\.)(google|bing|duckduckgo|yandex|yahoo|ecosia|startpage|brave|qwant|seznam)\./i;

export function botLikelihood(s: VisitSignals): { range: string; reasons: string[] } {
  let score = 35;
  const reasons: string[] = [];
  const add = (n: number, why: string) => { score += n; reasons.push(why); };

  if (s.automated) add(55, "browser says it is automated");
  if (s.headless) add(50, "headless / automation tool");
  if (s.noLanguage) add(25, "no language set");
  if (s.oddScreen) add(15, "unusual screen size");
  if (s.interacted) add(-25, "used mouse, touch or keys");
  else if (s.seconds < 3) add(15, "left at once without input");
  else add(20, "no input at all");
  if (!s.referrer) add(5, "no referrer");
  else if (SEARCH.test(s.referrer)) add(-15, "came from a search engine");

  const mid = Math.min(95, Math.max(5, score));
  return { range: `${Math.max(0, mid - 10)}–${Math.min(100, mid + 10)}%`, reasons };
}
