// @module: chartsense.main
// @purpose: Composition root registering the offline PWA worker and mounting ChartSense.
// @depends-on: chartsense.core.pwaRegister, chartsense.core.storage, chartsense.features.ui.appUi
// @exports: none

import "./styles/main.css";
import { registerOfflineSw } from "./core/pwaRegister";
import { loadStoredState } from "./core/storage";
import { mountChartSense } from "./features/ui/appUi";

const root = document.getElementById("app");
if (!root) {
  throw new Error("Missing #app container.");
}

registerOfflineSw();
mountChartSense(root, loadStoredState());
