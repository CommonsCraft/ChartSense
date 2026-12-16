// @module: chartsense.core.samples
// @purpose: Built-in civic and public-good CSV datasets demonstrating Bar, Line, and Scatter accessibility workflows.
// @depends-on: chartsense.core.types
// @exports: SampleDataset, SAMPLE_DATASETS, getSampleById

import type { ChartType } from "./types";

export interface SampleDataset {
  id: string;
  name: string;
  chartType: ChartType;
  title: string;
  altSummary: string;
  xUnit: string;
  yUnit: string;
  csv: string;
}

export const SAMPLE_DATASETS: readonly SampleDataset[] = [
  {
    id: "library-checkouts",
    name: "Community Library Checkouts (Bar)",
    chartType: "bar",
    title: "Oakridge Branch Print & Audio Checkouts (2026)",
    altSummary:
      "Monthly community library checkouts rising steadily from 1,420 in January to a summer peak of 2,480 in July.",
    xUnit: "Month",
    yUnit: "Checkouts",
    csv: [
      "Month,Checkouts,New Cards",
      "Jan,1420,95",
      "Feb,1510,104",
      "Mar,1690,118",
      "Apr,1840,126",
      "May,2010,139",
      "Jun,2290,162",
      "Jul,2480,174",
      "Aug,2310,151"
    ].join("\n")
  },
  {
    id: "town-solar",
    name: "Town Center Rooftop Solar Output (Line)",
    chartType: "line",
    title: "Civic Hall Solar Array Generation",
    altSummary:
      "Line chart of monthly solar output ramping from 1,850 kWh in winter to 5,420 kWh in June before tapering in autumn.",
    xUnit: "Month",
    yUnit: "kWh",
    csv: [
      "Month,Generated kWh,Target kWh",
      "Jan,1850,1800",
      "Feb,2410,2200",
      "Mar,3390,3100",
      "Apr,4180,3900",
      "May,4960,4600",
      "Jun,5420,5100",
      "Jul,5290,5000",
      "Aug,4740,4500",
      "Sep,3820,3600",
      "Oct,2860,2700"
    ].join("\n")
  },
  {
    id: "park-shade",
    name: "Street Tree Canopy vs Surface Temp (Scatter)",
    chartType: "scatter",
    title: "Neighborhood Tree Canopy vs Summer Pavement Temp",
    altSummary:
      "Scatter plot showing lower afternoon pavement temperatures as street tree canopy coverage rises across eight city blocks.",
    xUnit: "Canopy %",
    yUnit: "Deg F",
    csv: [
      "CanopyPct,PavementTempF,Block",
      "8,128,Market & 4th",
      "14,121,Cedar Ave",
      "21,115,Elm Plaza",
      "29,109,River St",
      "36,104,Maple Row",
      "45,98,Parkside N",
      "52,93,Willow Walk",
      "61,89,Botanic Trail"
    ].join("\n")
  }
];

export function getSampleById(id: string): SampleDataset {
  return SAMPLE_DATASETS.find((s) => s.id === id) ?? SAMPLE_DATASETS[0]!;
}
