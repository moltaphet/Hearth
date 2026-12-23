// Hash routes, so the app works on any static host with no rewrites.
//   #/               home: communities and the latest ruling
//   #/h/1            one community: its rulebook, rulings and members
//   #/report/3       one report and its ruling
//   #/new            found a community

import { useEffect, useState } from "react";

export type Route = { page: "home" } | { page: "hearth"; id: number } | { page: "report"; id: number } | { page: "new" };

function parse(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/";
  const h = path.match(/^\/h\/(\d+)$/);
  if (h) return { page: "hearth", id: Number(h[1]) };
  const r = path.match(/^\/report\/(\d+)$/);
  if (r) return { page: "report", id: Number(r[1]) };
  if (path === "/new") return { page: "new" };
  return { page: "home" };
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));
  useEffect(() => {
    const on = () => { setRoute(parse(window.location.hash)); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

export const href = {
  home: "#/",
  hearth: (id: number) => `#/h/${id}`,
  report: (id: number) => `#/report/${id}`,
  found: "#/new",
};
