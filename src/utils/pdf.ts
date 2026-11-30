import {
  ALKITAB_INFO,
  DEFAULT_PDF_PARSE_SETTINGS,
  PdfParseSettings,
  SERVICE_INFO,
  ServiceMode,
  SongSource,
  THEME_OPTIONS,
} from "@/constants";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import "pdfjs-dist/legacy/build/pdf.worker";
import { RenderParameters, TextItem } from "pdfjs-dist/types/src/display/api";
import { closest } from "fastest-levenshtein";
import { PDFPageProxy } from "pdfjs-dist/types/web/interfaces";
import {
  AlkitabInfo,
  ServiceData,
  ServiceItem,
  SongVerseData,
} from "./service";

const IMAGE_PDF_SCALING = 2;

interface LineItems {
  text: string;
  items: TextItem[];
  page: number;
  isFirstHalf: boolean;
}

const POS_TOLERANCE = 0.3;

const normalize = (text: string) => text.trim().replaceAll(" ", "");

export type {
  AlkitabInfo,
  ServiceData,
  ServiceItem,
  SongVerseData,
} from "./service";

export type ServiceDataList = Partial<Record<ServiceMode, ServiceData>>;

export interface ParsedPdfData {
  serviceData: ServiceDataList;
  serviceTableImage: HTMLCanvasElement | undefined;
  wartaImages: HTMLCanvasElement[];
}

interface CropData {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PdfInitialSummary {
  pdfData: LineItems[];
  serviceTableData: {
    topBound?: LineItems;
    botBound?: LineItems;
    page?: PDFPageProxy;
  };
  wartaPage?: PDFPageProxy;
}

export async function parsePdfData(
  pdfFile: File,
  settings: PdfParseSettings = DEFAULT_PDF_PARSE_SETTINGS,
): Promise<ParsedPdfData> {
  const topBoundFilter = normalize(settings.topBound);
  const botBoundFilter = normalize(settings.botBound);
  const wartaFilter = normalize(settings.wartaText);
  const pdfDocument = await getDocument(await pdfFile.arrayBuffer()).promise;

  const initialSummary: PdfInitialSummary = {
    pdfData: [],
    serviceTableData: {},
  };

  let curLineItems: LineItems = {
    text: "",
    items: [],
    page: 0,
    isFirstHalf: false,
  };
  for (let p = 1; p <= pdfDocument.numPages; p++) {
    const page = await pdfDocument.getPage(p);
    const textContent = await page.getTextContent();
    const pageWidth = page.getViewport().viewBox[2];

    textContent.items.forEach((item) => {
      if ("str" in item) {
        curLineItems.text += item.str;
        curLineItems.items.push(item);

        if (item.hasEOL) {
          const normText = curLineItems.text.trim().replaceAll(" ", "");
          if (normText.includes(topBoundFilter)) {
            initialSummary.serviceTableData.topBound = curLineItems;
            initialSummary.serviceTableData.page = page;
          } else if (normText.includes(botBoundFilter)) {
            initialSummary.serviceTableData.botBound = curLineItems;
          } else if (normText.includes(wartaFilter)) {
            initialSummary.wartaPage = page;
          }

          curLineItems.page = p;
          curLineItems.isFirstHalf = getX(curLineItems) < pageWidth / 2;
          initialSummary.pdfData.push(curLineItems);
          curLineItems = { text: "", items: [], page: 0, isFirstHalf: false };
        }
      }
    });
  }

  return {
    serviceData: parseServiceData(initialSummary, settings),
    serviceTableImage: await getServiceTableImage(initialSummary),
    wartaImages: settings.generateWarta
      ? await getWartaImages(initialSummary)
      : [],
  };
}

function parseServiceData(
  initialSummary: PdfInitialSummary,
  settings: PdfParseSettings,
): ServiceDataList {
  const votumFilter = normalize(settings.votumText);
  const { topBound, botBound } = initialSummary.serviceTableData;
  const pdfData = initialSummary.pdfData.filter((lineItems) => {
    const y = getY(lineItems);
    return (
      y < getY(topBound) &&
      y > getY(botBound) &&
      lineItems.page === topBound?.page &&
      lineItems.isFirstHalf === topBound.isFirstHalf
    );
  });

  const hasBatak = pdfData.some((lineItems) => {
    return lineItems.text
      .toLowerCase()
      .includes(settings.batakText.toLowerCase());
  });

  const votumItem: TextItem[] = [];
  pdfData
    .find((data) => {
      const normText = data.text.replaceAll(" ", "");
      return normText.includes(votumFilter);
    })
    ?.items.forEach((item) => {
      const normText = item.str.trim().replaceAll(" ", "");
      if (normText.includes(votumFilter)) votumItem.push(item);
    });

  const result: ServiceDataList = {};

  const modes: ServiceMode[] = [];
  if (votumItem.length > 1) {
    modes.push(ServiceMode.INDO);
    modes.push(ServiceMode.BATAK);
  } else if (votumItem.length === 1) {
    if (hasBatak) {
      modes.push(ServiceMode.BATAK);
    } else {
      modes.push(ServiceMode.INDO);
    }
  }

  modes.forEach((mode, index) => {
    const modeRegex = settings.modes[mode];
    let leftBound = 0;
    let rightBound = 0;
    switch (index) {
      case 0:
        leftBound = getX(votumItem[0]) - POS_TOLERANCE;

        if (votumItem.length === 1) {
          rightBound = Infinity;
        } else {
          rightBound = getX(votumItem[1]);
        }
        break;

      case 1:
        leftBound = getX(votumItem[1]) - POS_TOLERANCE;
        rightBound = Infinity;
        break;

      default:
        return;
    }

    const lines = pdfData
      .map((lineItems) => {
        const items = lineItems.items.filter((item) => {
          const x = getX(item);
          return x > leftBound && x < rightBound;
        });
        const text = items.reduce((val, { str }) => val + str, "");
        return { ...lineItems, items, text };
      })
      .map<string>(({ text }) => text);

    const songs: SongVerseData[] = [];
    lines.forEach((text) => {
      text = text.replace(/ /g, "");
      const result = text.match(new RegExp(settings.songFormat));

      if (!result) return;

      const source = result[1] as SongSource;
      const songNum = result[2];
      const verseText = result[3];
      let verses: number[] | "all" = [];
      if (verseText.includes("du")) {
        verses = "all";
      } else if (verseText.includes("-") || verseText.includes("–")) {
        const [start, end] = verseText.split(/[\-\–]/);
        for (let i = +start; i <= +end; i++) {
          verses.push(i);
        }
      } else if (verseText.includes("+")) {
        const list = verseText.split("+");
        // @ts-ignore
        list.forEach((txt) => verses.push(+txt));
      } else {
        verses.push(+verseText);
      }
      let standVerse = result[4]?.match(new RegExp(modeRegex.standFormat))?.[1];
      songs.push({
        source,
        songNum,
        verses,
        standVerse: standVerse ? +standVerse : undefined,
      });
    });

    const findMatch = (format: string) => {
      const regex = new RegExp(format);
      return lines.find((str) => regex.test(str))?.match(regex)?.[1] ?? "";
    };
    const patik = findMatch(modeRegex.patikFormat);
    const epistel = findMatch(modeRegex.epistelFormat);
    const jamita = findMatch(modeRegex.jamitaFormat);

    const titles = SERVICE_INFO[mode].static;
    // empty slot keeps the service layout when fewer songs were found
    const song = (idx: number): ServiceItem => ({
      type: "song",
      ...(songs[idx] ?? {
        source: SongSource.BE,
        songNum: "",
        verses: "all",
      }),
    });
    const text = (
      key: keyof typeof titles,
      reference?: string,
    ): ServiceItem => ({ type: "text", key, title: titles[key], reference });
    const alkitab = (
      key: "epistel" | "jamita",
      reference: string,
    ): ServiceItem => ({
      type: "alkitab",
      key,
      title: titles[key],
      reference,
      info: getAlkitabInfo(reference, mode, settings),
    });

    const items: ServiceItem[] = [
        song(0),
        text("votum"),
        song(1),
        text("patik", patik),
        song(2),
        text("dosa"),
        song(3),
        alkitab("epistel", epistel),
        song(4),
        text("iman"),
        { type: "warta", title: titles.warta },
        song(5),
        alkitab("jamita", jamita),
        song(6),
        text("doa"),
    ];

    // random backgrounds, no repeat until every option has been used
    let remainingBackgrounds: string[] = [];
    items.forEach((item) => {
      if (item.type === "responsoria") return;
      if (!remainingBackgrounds.length) {
        remainingBackgrounds = [...THEME_OPTIONS];
      }
      const i = Math.floor(Math.random() * remainingBackgrounds.length);
      item.background = remainingBackgrounds.splice(i, 1)[0];
    });

    result[mode] = { mode, items };
  });

  return result;
}

async function getServiceTableImage(
  initialSummary: PdfInitialSummary,
): Promise<HTMLCanvasElement | undefined> {
  const tablePage = initialSummary.serviceTableData.page;
  if (tablePage) {
    const pageCanvas = await drawPage(tablePage);
    const { width: pageWidth, height: pageHeight } = tablePage.getViewport({
      scale: 1,
    });
    const topLineHeight = getHeight(initialSummary.serviceTableData.topBound);

    const top =
      pageHeight -
      getY(initialSummary.serviceTableData.topBound) -
      topLineHeight;
    const bot =
      pageHeight -
      getY(initialSummary.serviceTableData.botBound) -
      topLineHeight;

    return await drawCroppedPage(pageCanvas, {
      x: pageWidth / 2,
      y: top,
      w: pageWidth / 2,
      h: bot - top,
    });
  }
}

async function getWartaImages(
  initialSummary: PdfInitialSummary,
): Promise<HTMLCanvasElement[]> {
  const { wartaPage } = initialSummary;
  if (!wartaPage) return [];
  const pdfData = initialSummary.pdfData.filter((lineItems) => {
    return lineItems.page === wartaPage.pageNumber;
  });

  const { width: pageWidth, height: pageHeight } = wartaPage.getViewport({
    scale: 1,
  });
  const tolerance = pageWidth / 200; // around 1 char
  const pageMidY = pageHeight / 2;

  let firstHalfMinX = Infinity;
  let secondHalfMinX = Infinity;
  pdfData.forEach((lineItems) => {
    const x = getX(lineItems);
    if (lineItems.isFirstHalf && x < firstHalfMinX) {
      firstHalfMinX = x;
    } else if (!lineItems.isFirstHalf && x < secondHalfMinX) {
      secondHalfMinX = x;
    }
  });
  firstHalfMinX += tolerance;
  secondHalfMinX += tolerance;

  const subHeaders = pdfData.filter((lineItems) => {
    const x = getX(lineItems);
    return (
      (lineItems.isFirstHalf && x < firstHalfMinX) ||
      (!lineItems.isFirstHalf && x < secondHalfMinX)
    );
  });

  let firstHalfMidY = 0;
  let secondHalfMidY = 0;
  subHeaders.forEach((lineItems) => {
    const height = getHeight(lineItems);
    const y = pageHeight - getY(lineItems) - height;
    if (
      lineItems.isFirstHalf &&
      Math.abs(y - pageMidY) < Math.abs(firstHalfMidY - pageMidY)
    ) {
      firstHalfMidY = y;
    } else if (
      !lineItems.isFirstHalf &&
      Math.abs(y - pageMidY) < Math.abs(secondHalfMidY - pageMidY)
    ) {
      secondHalfMidY = y;
    }
  });

  const pageCanvas = await drawPage(wartaPage);

  return await Promise.all([
    drawCroppedPage(pageCanvas, {
      x: 0,
      y: 0,
      w: pageWidth / 2,
      h: firstHalfMidY,
    }),
    drawCroppedPage(pageCanvas, {
      x: 0,
      y: firstHalfMidY,
      w: pageWidth / 2,
      h: pageHeight - firstHalfMidY,
    }),
    drawCroppedPage(pageCanvas, {
      x: pageWidth / 2,
      y: 0,
      w: pageWidth / 2,
      h: secondHalfMidY,
    }),
    drawCroppedPage(pageCanvas, {
      x: pageWidth / 2,
      y: secondHalfMidY,
      w: pageWidth / 2,
      h: pageHeight - secondHalfMidY,
    }),
  ]);
}

function getAlkitabInfo(
  text: string,
  mode: ServiceMode,
  settings: PdfParseSettings,
): AlkitabInfo {
  const textNoSpace = text.replaceAll(" ", "");
  const parts = textNoSpace.match(new RegExp(settings.alkitabFormat));
  if (!parts) return { book: "", chapter: "1", verses: "1" };

  const books = ALKITAB_INFO[mode];
  const booksWithoutSpace = books.map((book) => book.replaceAll(" ", ""));
  const bookWithoutSpace = closest(parts[1], booksWithoutSpace);
  const index = booksWithoutSpace.indexOf(bookWithoutSpace);
  const book = books[index] ?? "";

  const chapter = parts[2];
  const verses = [];
  const [start, end] = parts[3].split(/[\-\–]/);
  for (let i = +start; i <= +end; i++) {
    verses.push(i);
  }

  return {
    book,
    chapter,
    verses: verses.join(","),
  };
}

async function drawPage(page: PDFPageProxy): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale: IMAGE_PDF_SCALING });
  const canvas = document.createElement("canvas");
  canvas.height = viewport.height;
  canvas.width = viewport.width;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const renderContext: RenderParameters = {
      canvasContext: ctx,
      viewport: viewport,
    };

    await page.render(renderContext).promise;
  }
  return canvas;
}

async function drawCroppedPage(
  pageCanvas: HTMLCanvasElement,
  crop: CropData,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.height = crop.h * IMAGE_PDF_SCALING;
  canvas.width = crop.w * IMAGE_PDF_SCALING;

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.drawImage(
      pageCanvas,
      crop.x * IMAGE_PDF_SCALING,
      crop.y * IMAGE_PDF_SCALING,
      crop.w * IMAGE_PDF_SCALING,
      crop.h * IMAGE_PDF_SCALING,
      0,
      0,
      crop.w * IMAGE_PDF_SCALING,
      crop.h * IMAGE_PDF_SCALING,
    );
    // document.body.appendChild(canvas);
  }
  return canvas;
}

function getX(item: LineItems | TextItem | undefined): number {
  if (!item) return 0;
  if ("items" in item) {
    item = item.items[0];
  }
  return item.transform[4] ?? 0;
}

function getY(item: LineItems | TextItem | undefined): number {
  if (!item) return 0;
  if ("items" in item) {
    item = item.items[0];
  }
  return item.transform[5] ?? 0;
}

function getHeight(item: LineItems | TextItem | undefined): number {
  if (!item) return 0;
  if ("items" in item) {
    item = item.items[0];
  }
  return item.height;
}
