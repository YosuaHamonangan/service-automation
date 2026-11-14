import JSZip from "jszip";
import { ServiceData } from "./pdf";
import { getSongData } from "./song";
import {
  SERVICE_INFO,
  SONG_INFO,
  SongSource,
  THEME_OPTIONS,
} from "@/constants";
import { loadSongDb } from "./db";
import { getAlkitabText } from "./alkitab";
import { GenerateConfig } from "@/types";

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
  config: GenerateConfig,
) {
  if (!serviceData) return null;

  const serviceJSON = [
    ...createEmptyService(),
    await createSongItem(serviceData, config, 0),
    createCustomItem(serviceData, "votum"),
    await createSongItem(serviceData, config, 1),
    createCustomItem(serviceData, "patik", "patik"),
    await createSongItem(serviceData, config, 2),
    createCustomItem(serviceData, "dosa"),
    await createSongItem(serviceData, config, 3),
    createCustomItem(serviceData, "epistel", "epistel"),
    await createBibleItem(serviceData, "epistel"),
    await createSongItem(serviceData, config, 4),
    createCustomItem(serviceData, "iman"),
    createCustomItem(serviceData, "warta"),
    await createSongItem(serviceData, config, 5),
    createCustomItem(serviceData, "jamita", "jamita"),
    await createBibleItem(serviceData, "jamita"),
    await createSongItem(serviceData, config, 6),
    createCustomItem(serviceData, "doa"),
  ];

  const zip = new JSZip();
  zip.file("service_data.osj", JSON.stringify(serviceJSON));
  return await zip.generateAsync({ type: "blob" });
}

async function createSongItem(
  serviceData: ServiceData,
  config: GenerateConfig,
  idx: number,
) {
  if (!serviceData.songs[idx]) return createEmptySong();
  const { source, songNum, verses, standVerse } = serviceData.songs[idx];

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

  if (config.enableTheme) {
    if (!config.remainingTheme?.length) {
      config.remainingTheme = [...THEME_OPTIONS];
    }

    const i = Math.floor(Math.random() * config.remainingTheme.length);
    songJSON.serviceitem.header.theme = config.remainingTheme.splice(i, 1)[0];
    console.log(songJSON.serviceitem.header.theme);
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
  serviceData: ServiceData,
  staticKey: keyof (typeof SERVICE_INFO)["INDO"]["static"],
  dataKey?: Exclude<keyof ServiceData, "songs">,
) {
  const customJSON = createEmptyCustom();

  const mode = serviceData.mode;
  const title = SERVICE_INFO[mode].static[staticKey];
  const text = dataKey ? `${title} : ${serviceData[dataKey]}` : title;

  customJSON.serviceitem.header.title = title;
  customJSON.serviceitem.header.footer = [title];
  customJSON.serviceitem.data.push({
    title: text,
    raw_slide: text,
    verseTag: staticKey,
  });

  return customJSON;
}

function createEmptyCustom() {
  return {
    serviceitem: {
      header: {
        name: "custom",
        plugin: "custom",
        theme: null,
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
  serviceData: ServiceData,
  type: "epistel" | "jamita",
) {
  const bibleJSON = createEmptyBible();

  const title = serviceData[type];
  bibleJSON.serviceitem.header.title = title;
  bibleJSON.serviceitem.header.footer = [title];
  bibleJSON.serviceitem.header.data.bibles.push({
    version: "Alkitab",
    copyright: "-",
    permissions: "",
  });

  const mode = serviceData.mode;
  const dataKey = type === "epistel" ? "epistelInfo" : "jamitaInfo";
  const texts = await getAlkitabText(mode, serviceData[dataKey]).catch(() => {
    throw new Error(
      `Gagal mengambil teks Alkitab untuk ${type}: \nBuku ${serviceData[dataKey].book}, Pasal ${serviceData[dataKey].chapter}, Ayat ${serviceData[dataKey].verses}`,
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
        theme: null,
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
