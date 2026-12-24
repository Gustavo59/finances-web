import { lazy } from "react";

// The chart library (G2) weighs more than everything else together, so it
// only loads where a chart is on screen, after the page itself. Render these
// inside a <Suspense>.
export const Line = lazy(() => import("@ant-design/plots").then(({ Line }) => ({ default: Line })));
export const Pie = lazy(() => import("@ant-design/plots").then(({ Pie }) => ({ default: Pie })));
