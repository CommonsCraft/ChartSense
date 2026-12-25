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
  extraYCols?: readonly number[];
  thresholdValue?: number;
  thresholdLabel?: string;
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
    id: "branch-circulation",
    name: "Branch Circulation Comparison (Grouped Bar)",
    chartType: "bar",
    title: "Oakridge Circulation by Format (2026)",
    altSummary:
      "Grouped bar chart comparing print books, audio and large-print items, and community lending kits from January to June.",
    xUnit: "Month",
    yUnit: "Items",
    extraYCols: [2, 3],
    csv: [
      "Month,Print Books,Audio & Large Print,Community Kits",
      "Jan,980,410,145",
      "Feb,1040,460,168",
      "Mar,1190,520,192",
      "Apr,1280,585,224",
      "May,1395,640,265",
      "Jun,1580,730,310"
    ].join("\n")
  },
  {
    id: "town-solar",
    name: "Town Center Rooftop Solar Output (Multi-Line)",
    chartType: "line",
    title: "Civic Hall Solar Array Generation vs Target",
    altSummary:
      "Multi-line chart comparing monthly solar generation against target output, rising from winter lows to a June peak.",
    xUnit: "Month",
    yUnit: "kWh",
    extraYCols: [2],
    thresholdValue: 4000,
    thresholdLabel: "Civic Solar Goal",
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
  },
  {
    id: "transit-ontime",
    name: "Bus Route On-Time Performance (Multi-Line + Target)",
    chartType: "line",
    title: "Quarterly Bus Route On-Time Performance",
    altSummary:
      "Multi-line chart tracking on-time percentages for three bus routes from 2025 Q1 to 2026 Q2 against a 90 percent reliability target.",
    xUnit: "Quarter",
    yUnit: "%",
    extraYCols: [2, 3],
    thresholdValue: 90,
    thresholdLabel: "Reliability Standard",
    csv: [
      "Quarter,Route 12 Crosstown,Route 24 Riverfront,Route 40 Express",
      "2025 Q1,82.4,78.1,88.5",
      "2025 Q2,84.0,80.6,89.8",
      "2025 Q3,86.5,83.2,91.0",
      "2025 Q4,87.2,84.9,90.4",
      "2026 Q1,89.6,86.8,92.3",
      "2026 Q2,91.8,88.4,93.7"
    ].join("\n")
  },
  {
    id: "water-quality",
    name: "Municipal Tap Water Lead Sampling (Bar + Action Level)",
    chartType: "bar",
    title: "Municipal Tap Water 90th-Percentile Lead Sampling",
    altSummary:
      "Bar chart showing tap water lead sampling results across six city districts, all well below the 15 ppb federal action level.",
    xUnit: "District",
    yUnit: "ppb",
    thresholdValue: 15,
    thresholdLabel: "EPA Action Level",
    csv: [
      "District,Lead ppb",
      "North Ward,2.1",
      "Riverbend,3.8",
      "Eastside,4.2",
      "Midtown,6.4",
      "South Park,2.9",
      "West Hill,5.1"
    ].join("\n")
  },
  {
    id: "food-pantry",
    name: "Neighborhood Food Pantry Households Served (Grouped Bar)",
    chartType: "bar",
    title: "Second-Half Food Pantry Distribution by Program",
    altSummary:
      "Grouped bar chart comparing households served each month across produce boxes, shelf-stable kits, and senior home deliveries from July to December.",
    xUnit: "Month",
    yUnit: "Households",
    extraYCols: [2, 3],
    csv: [
      "Month,Produce Boxes,Shelf-Stable Kits,Senior Deliveries",
      "Jul,340,290,115",
      "Aug,365,305,122",
      "Sep,390,320,128",
      "Oct,430,355,140",
      "Nov,510,425,162",
      "Dec,545,460,174"
    ].join("\n")
  },
  {
    id: "curb-ramps",
    name: "Intersection Curb Ramp Compliance vs Foot Traffic (Scatter)",
    chartType: "scatter",
    title: "Curb Ramp Compliance vs Daily Foot Traffic",
    altSummary:
      "Scatter plot comparing ADA curb ramp compliance percentages against daily pedestrian traffic across eight corridors with an 85 percent priority goal.",
    xUnit: "Daily Pedestrians (100s)",
    yUnit: "Compliant %",
    thresholdValue: 85,
    thresholdLabel: "ADA Priority Goal",
    csv: [
      "Pedestrians100s,CompliantPct,Corridor",
      "12,72,Oak St",
      "18,76,Linden Ave",
      "25,81,Station Rd",
      "34,84,Pine Blvd",
      "42,88,Market Sq",
      "51,92,Library Walk",
      "63,95,Civic Center",
      "74,97,Main St Core"
    ].join("\n")
  }
];

export function getSampleById(id: string): SampleDataset {
  return SAMPLE_DATASETS.find((s) => s.id === id) ?? SAMPLE_DATASETS[0]!;
}
