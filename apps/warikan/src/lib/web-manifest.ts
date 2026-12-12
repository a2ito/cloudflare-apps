/** Web App Manifest のうち、このアプリが使う項目だけの型（Next.js の MetadataRoute.Manifest の代わり） */
export type WebManifest = {
  id?: string;
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: "standalone";
  orientation: "portrait";
  lang: string;
  background_color: string;
  theme_color: string;
  icons: {
    src: string;
    sizes: string;
    type: string;
    purpose: "any" | "maskable";
  }[];
};
