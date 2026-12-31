import data from "./projects.json";

export type Frame = {
  title: string;
  caption: string;
  image: string;
  alt: string;
  video?: string; // Optional MP4 filename. The image doubles as its poster.
  crop?: { x: number; y: number; zoom: number; fit: boolean };
};

type Project = {
  service: string;
  slug: string;
  title: string;
  frames: Frame[];
};

export const catalog: Project[] = data;
