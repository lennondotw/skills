import type { Component } from "solid-js";
import { LatencyExplorer } from "./latency-explorer";
import { LineChart } from "./line-chart";
import { TabsExample } from "./tabs-example";

/**
 * Components that hydrate. Each name is available in content.mdx.
 * Props must be JSON, because they travel in the HTML; islands take no children.
 */
export const islands: Record<string, Component<any>> = { LatencyExplorer, LineChart, TabsExample };
