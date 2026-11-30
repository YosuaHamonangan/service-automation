import JSZip from "jszip";
import { AlkitabItem, ServiceData, SongItem } from "./service";
import { getSongData } from "./song";
import {
  ServiceMode,
  SONG_INFO,
  SongSource,
} from "@/constants";
import { loadSongDb } from "./db";
import { getAlkitabText } from "./alkitab";

export async function createAllOpenLpSongFile(
  source: SongSource,
  onUpdate?: (progress: number | null) => void,
) {
  onUpdate?.(0);
  const db = await loadSongDb(source);

  const zip = new JSZip();
  for (let i = 0; i < db.length; i++) {
    const { num } = db[i];
    const slideData = await getSongData(num, source);
    if (!slideData) continue;
    slideData.xml;
    await zip.file(
      `${source} ${num} (${SONG_INFO[source].author}).xml`,
      slideData.xml,
    );
    onUpdate?.((i + 1) / db.length);
  }

  return await zip.generateAsync({ type: "blob" });
}

export async function createOpenLpFile(
  serviceData: ServiceData | undefined,
  useBackground: boolean,
) {
  if (!serviceData) return null;

  const serviceJSON: unknown[] = [...createEmptyService()];
  const theme = (item: { background?: string }) =>
    useBackground ? (item.background ?? null) : null;

    for (const item of serviceData.items) {
    switch (item.type) {
      case "song":
        serviceJSON.push(await createSongItem(item, useBackground));
        break;
      case "text":
        serviceJSON.push(
          createCustomItem(
            item.key,
            item.title,
            item.reference === undefined
              ? item.title
              : `${item.title} : ${item.reference}`,
            theme(item),
          ),
        );
        break;
      case "warta":
        serviceJSON.push(
          createCustomItem("warta", item.title, item.title, theme(item)),
        );
        break;
      case "alkitab":
        serviceJSON.push(
          createCustomItem(
            item.key,
            item.title,
            `${item.title} : ${item.reference}`,
            theme(item),
          ),
        );
        serviceJSON.push(
          await createBibleItem(serviceData.mode, item, theme(item)),
        );
        break;
      case "responsoria":
        // only used in the PPT
        break;
    }
  }

  const zip = new JSZip();
  zip.file("service_data.osj", JSON.stringify(serviceJSON));
  return await zip.generateAsync({ type: "blob" });
}

async function createSongItem(song: SongItem, useBackground: boolean) {
  const { source, songNum, verses, standVerse, background } = song;
  if (!songNum) return createEmptySong();

  const songData = await getSongData(songNum, source);
  if (!songData) return createEmptySong();

  const titleSlide = songData.verseSlides[0];

  const spSlideIdx = songData.verseSlides.length - 2;
  const standSlide = songData.verseSlides[spSlideIdx];
  const musicSlide = songData.verseSlides[spSlideIdx + 1];

  const slides = [];
  const verseOrder = [];
  if (verses === "all") {
    songData.verseSlides.forEach((slide, i) => {
      if (i >= spSlideIdx) return;

      slides.push(slide);
      verseOrder.push(slide.verseTag);

      if (i && i % 2 === 0) {
        slides.push(musicSlide);
        verseOrder.push(musicSlide.verseTag);
      }
    });
  } else {
    slides.push(titleSlide);
    verseOrder.push(titleSlide.verseTag);

    verses.forEach((val) => {
      if (standVerse && standVerse === val) {
        slides.push(standSlide);
        verseOrder.push(standSlide.verseTag);
      }

      const slide = songData.verseSlides[val];
      slides.push(slide);
      verseOrder.push(slide.verseTag);
    });
  }
  slides.push(...songData.verseSlides);
  verseOrder.push(...songData.verseOrder);

  const songJSONstr = JSON.stringify(createEmptySong())
    .replace(/\$title/g, songData.titleNum)
    .replace(/\$author/g, songData.author);

  const songJSON = JSON.parse(songJSONstr);

  songJSON.serviceitem.header.xml_version = songData.xml.replace(
    songData.verseOrder.join(" "),
    verseOrder.join(" "),
  );

  const slidesData: any[] = [];
  slides.forEach(({ slides, verseTag }) => {
    slides.forEach((txt) => {
      slidesData.push({
        title: txt.split("</br>")[0],
        raw_slide: txt,
        verseTag: verseTag,
      });
    });
  });
  songJSON.serviceitem.data = slidesData;

  if (useBackground && background) {
    songJSON.serviceitem.header.theme = background;
  }

  return songJSON;
}

function createEmptyService() {
  return [
    {
      openlp_core: {
        "lite-service": false,
        "service-theme": null,
        "openlp-servicefile-version": 3,
      },
    },
  ];
}

function createEmptySong() {
  return {
    serviceitem: {
      header: {
        name: "songs",
        plugin: "songs",
        theme: null,
        title: "$title",
        footer: ["$title", "Written by: $author"],
        type: 1,
        audit: ["$title", ["$author"], "", ""],
        notes: "",
        from_plugin: false,
        capabilities: [2, 1, 5, 8, 9, 13, 22],
        search: "",
        data: {
          title: "$title@",
          alternate_title: "",
          authors: "$author",
          ccli_number: "",
          copyright: "",
        },
        xml_version: "$xml",
        auto_play_slides_once: false,
        auto_play_slides_loop: false,
        timed_slide_interval: 0,
        start_time: 0,
        end_time: 0,
        media_length: 0,
        background_audio: [],
        theme_overwritten: false,
        will_auto_start: false,
        processor: null,
        metadata: [],
        sha256_file_hash: null,
        stored_filename: null,
      },
      data: [],
    },
  };
}

function createCustomItem(
  key: string,
  title: string,
  text: string,
  theme: string | null = null,
) {
  const customJSON = createEmptyCustom();
  customJSON.serviceitem.header.theme = theme;

  customJSON.serviceitem.header.title = title;
  customJSON.serviceitem.header.footer = [title];
  customJSON.serviceitem.data.push({
    title: text,
    raw_slide: text,
    verseTag: key,
  });

  return customJSON;
}

function createEmptyCustom() {
  return {
    serviceitem: {
      header: {
        name: "custom",
        plugin: "custom",
        theme: null as string | null,
        title: "$title",
        footer: [] as string[],
        type: 1,
        audit: "",
        notes: "",
        from_plugin: false,
        capabilities: [2, 1, 5, 13, 8, 14],
        search: "",
        data: "",
        xml_version: null,
        auto_play_slides_once: false,
        auto_play_slides_loop: false,
        timed_slide_interval: 0,
        start_time: 0,
        end_time: 0,
        media_length: 0,
        background_audio: [],
        theme_overwritten: false,
        will_auto_start: false,
        processor: null,
        metadata: [],
        sha256_file_hash: null,
        stored_filename: null,
      },
      data: [] as any[],
    },
  };
}

async function createBibleItem(
  mode: ServiceMode,
  item: AlkitabItem,
  theme: string | null = null,
) {
  const bibleJSON = createEmptyBible();
  bibleJSON.serviceitem.header.theme = theme;

  const title = item.reference;
  bibleJSON.serviceitem.header.title = title;
  bibleJSON.serviceitem.header.footer = [title];
  bibleJSON.serviceitem.header.data.bibles.push({
    version: "Alkitab",
    copyright: "-",
    permissions: "",
  });

  const { info } = item;
  const texts = await getAlkitabText(mode, info).catch(() => {
    throw new Error(
      `Gagal mengambil teks Alkitab untuk ${item.key}: \nBuku ${info.book}, Pasal ${info.chapter}, Ayat ${info.verses}`,
    );
  });
  texts.forEach((text, i) => {
    const slideHeader = `<div style="font-size:1.1em;padding-bottom:0.5em">${title}</div>`;
    bibleJSON.serviceitem.data.push({
      title: text.slice(0, 30),
      raw_slide: `${slideHeader}${text}`,
      verseTag: `${i}`,
    });
  });

  return bibleJSON;
}

function createEmptyBible() {
  return {
    serviceitem: {
      header: {
        name: "bibles",
        plugin: "bibles",
        theme: null as string | null,
        title: "",
        footer: [] as string[],
        type: 1,
        audit: "",
        notes: "",
        from_plugin: false,
        capabilities: [14, 1, 5, 17],
        search: "",
        data: {
          bibles: [] as any[],
        },
        xml_version: null,
        auto_play_slides_once: false,
        auto_play_slides_loop: false,
        timed_slide_interval: 0,
        start_time: 0,
        end_time: 0,
        media_length: 0,
        background_audio: [],
        theme_overwritten: false,
        will_auto_start: false,
        processor: null,
        metadata: [],
        sha256_file_hash: null,
        stored_filename: null,
      },
      data: [] as any[],
    },
  };
}
