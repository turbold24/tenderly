import { defineCliConfig } from "sanity/cli";

export default defineCliConfig({
  api: { projectId: "d4v3088e", dataset: "production" },
  // The Studio's address: https://tenderly.sanity.studio
  studioHost: "tenderly",
  deployment: { appId: "miljaflk2fe50hd45x9m5qpn", autoUpdates: true },
});
