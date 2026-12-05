import { ServiceMode } from "@/constants";
import { ParsedPdfData } from "./pdf";
import PptxGenJS from "pptxgenjs";
import { getAlkitabText } from "./alkitab";

const isSquareLayout = false;

export async function createServicePPT(
  pdfData: ParsedPdfData,
  mode: ServiceMode,
) {
  const serviceData = pdfData.serviceData[mode];
  if (!serviceData) {
    return;
  }

  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: "HKBP", width: 13.333, height: 7.5 });
  pptx.layout = isSquareLayout ? "LAYOUT_4x3" : "HKBP";

  if (pdfData.serviceTableImage) {
    addImageSlide(pptx, pdfData.serviceTableImage);
  }

  for (let index = 0; index < serviceData.items.length; index++) {
    const item = serviceData.items[index];
    const addSeparator = () => {
      if (index > 0) {
        pptx.addSlide(); // empty separator slide between items
      }
    };

    switch (item.type) {
      case "alkitab": {
        addSeparator();

        const contents = await getAlkitabText(serviceData.mode, item.info);
        contents.forEach((content) => {
          addTextSlide(pptx, item.reference, content);
        });
        break;
      }
      case "warta":
        if (!pdfData.wartaImages?.length) {
          break;
        }

        addSeparator();

        pdfData.wartaImages.forEach((image) => {
          addImageSlide(pptx, image);
        });
        break;
      case "responsoria":
        addSeparator();

        item.text.forEach((text) => {
          addTextSlide(pptx, item.title, text);
        });
        break;
    }
  }

  return (await pptx.write({ outputType: "blob" })) as Blob;
}

function addTextSlide(pptx: PptxGenJS, title: string, content: string) {
  const slide = pptx.addSlide();

  slide.addImage({
    path: "images/logo-hkbp.png",
    x: 0,
    y: 0.17,
    w: 2.05,
    h: 1.54,
  });
  slide.addText(title, {
    x: 1.85,
    y: 0.5,
    w: isSquareLayout ? 7.36 : 10.69,
    h: 0.71,
    bold: true,
    fontSize: isSquareLayout ? 36 : 45,
    fontFace: "Arial",
  });

  slide.addText(content, {
    x: 0.68,
    y: 1.84,
    w: isSquareLayout ? 8.64 : 11.97,
    h: 1.84,
    fontSize: isSquareLayout ? 36 : 55,
    fontFace: "Arial",
    valign: "top",
    autoFit: true,
  });
}

function addImageSlide(pptx: PptxGenJS, canvas: HTMLCanvasElement) {
  const slide = pptx.addSlide();

  slide.addImage({
    data: canvas.toDataURL(),
    x: "5%",
    y: "2%",
    w: canvas.width,
    h: canvas.height,
    sizing: {
      type: "contain",
      w: "90%",
      h: "96%",
    },
  });
}
