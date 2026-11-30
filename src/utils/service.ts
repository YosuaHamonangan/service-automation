import { ServiceMode, SongSource } from "@/constants";

export interface SongVerseData {
  source: SongSource;
  songNum: string;
  verses: number[] | "all";
  standVerse?: number;
}

export interface ResponsoriaTextData {
  title: string;
  text: string[];
}

export interface AlkitabInfo {
  book: string;
  chapter: string;
  verses: string; // e.g. 1,2,3,5
}

/** A song sung in the service. */
export interface SongItem extends SongVerseData {
  type: "song";
}

/** A Bible reading: custom title slide ("title : reference") + bible slides. */
export interface AlkitabItem {
  type: "alkitab";
  key: string; // slide tag in OpenLP, e.g. "epistel"
  title: string; // e.g. "Epistel"
  reference: string; // human readable reference, e.g. "Roma 8:1-5"
  info: AlkitabInfo;
}

/** A custom text slide. Shows "title : reference" when reference is set, otherwise just title. */
export interface TextItem {
  type: "text";
  key: string; // slide tag in OpenLP, e.g. "votum"
  title: string;
  reference?: string;
}

/** Placeholder for the announcements; the warta images are inserted here in the PPT. */
export interface WartaItem {
  type: "warta";
  title: string;
}

/** Dialog text (votum, prayers, ...) only rendered as PPT slides. */
export interface ResponsoriaItem extends ResponsoriaTextData {
  type: "responsoria";
}

export type ServiceItem =
  | SongItem
  | AlkitabItem
  | TextItem
  | WartaItem
  | ResponsoriaItem;

/** Ordered list of everything in the service. */
export interface ServiceData {
  mode: ServiceMode;
  items: ServiceItem[];
}
