/**
 * The Studio where articles for the site's "Нийтлэл" section are written.
 * Standalone: it is deployed to Sanity's hosting, never served by the web
 * app, which only reads published articles (src/lib/articles.ts).
 */
import { visionTool } from "@sanity/vision";
import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { schemaTypes } from "./schemaTypes";

export default defineConfig({
  name: "default",
  title: "Tenderly",
  projectId: "d4v3088e",
  dataset: "production",
  plugins: [structureTool(), visionTool()],
  schema: { types: schemaTypes },
});
