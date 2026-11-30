import {
  ALKITAB_INFO,
  SERVICE_INFO,
  ServiceMode,
  SongSource,
} from "@/constants";
import { downloadBlob } from "@/utils/blob";
import { createOpenLpFile } from "@/utils/openLp";
import { ParsedPdfData } from "@/utils/pdf";
import {
  AlkitabInfo,
  ServiceData,
  ServiceItem,
  SongItem,
  TextItem,
  WartaItem,
  AlkitabItem,
} from "@/utils/service";
import { THEME_OPTIONS } from "@/constants";
import { createServicePPT } from "@/utils/ppt";
import JSZip from "jszip";
import { Fragment, HTMLAttributes, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Col,
  Flex,
  Input,
  Modal,
  Radio,
  Row,
  Select,
  Typography,
} from "antd";
import { PictureOutlined, StopOutlined } from "@ant-design/icons";

async function createServiceFile(
  pdfData: ParsedPdfData,
  useBackground: boolean,
  mode: ServiceMode,
) {
  if (!pdfData.serviceData[mode]) {
    return;
  }

  const blobOpenLp = await createOpenLpFile(
    pdfData.serviceData[mode],
    useBackground,
  );
  const blobPpt = await createServicePPT(pdfData, mode);

  const zip = new JSZip();
  if (blobOpenLp) zip.file("service.osz", blobOpenLp);
  if (blobPpt) zip.file("slide.pptx", blobPpt);

  const blob = await zip.generateAsync({ type: "blob" });
  downloadBlob(blob, "service.zip");
}

const ROW_GUTTER = 8;

// Shared column grid (sums to 24) so song, text and bible rows line up:
// order | source / label | number / text / book | verses / chapter | stand verse / bible verses
const COL = { order: 2, first: 4, second: 8, third: 5, fourth: 5 };

function ModeSelector(props: {
  value: ServiceMode;
  onChange: (value: ServiceMode) => void;
  data: ParsedPdfData;
}) {
  return (
    <Radio.Group
      optionType="button"
      buttonStyle="solid"
      value={props.value}
      onChange={(evt) => props.onChange(evt.target.value as ServiceMode)}
      options={Object.values(ServiceMode)
        .filter((mode) => props.data.serviceData[mode])
        .map((mode) => ({ value: mode, label: SERVICE_INFO[mode].label }))}
    />
  );
}

function OrderCell(props: { order?: number }) {
  return (
    <Col span={COL.order}>
      <Typography.Text strong>{props.order}</Typography.Text>
    </Col>
  );
}

function SongInput(props: {
  order: number;
  item: SongItem;
  onChange: (item: SongItem) => void;
}) {
  const song = props.item;

  function handleChange(val: Partial<SongItem>) {
    props.onChange({ ...song, ...val });
  }

  return (
    <Row gutter={ROW_GUTTER} align="middle">
      <OrderCell order={props.order} />
      <Col span={COL.first}>
        <Select
          style={{ width: "100%" }}
          value={song.source}
          onChange={(value) => handleChange({ source: value })}
          options={Object.entries(SongSource).map(([key, val]) => ({
            value: val,
            label: key,
          }))}
        />
      </Col>
      <Col span={COL.second}>
        <Input
          placeholder="Nomor lagu"
          value={song.songNum}
          onChange={(evt) => {
            handleChange({ songNum: evt.target.value.trim() });
          }}
        />
      </Col>
      <Col span={COL.third}>
        <Input
          placeholder="Ayat"
          value={
            Array.isArray(song.verses) ? song.verses.join(",") : song.verses
          }
          onChange={(evt) => {
            let verses: number[] | "all";
            if (evt.target.value === "") {
              verses = "all";
            } else {
              verses = evt.target.value
                .split(",")
                .map((val) => +val)
                .filter((val) => !isNaN(val));
              if (!verses.length) verses.push(1);
            }
            handleChange({ verses });
          }}
        />
      </Col>
      <Col span={COL.fourth}>
        <Input
          placeholder="Ayat berdiri"
          value={song.standVerse ?? ""}
          onChange={(evt) => {
            const val = +evt.target.value.trim();
            if (!val) {
              return handleChange({ standVerse: undefined });
            }

            if (isNaN(val)) return;
            handleChange({ standVerse: val });
          }}
        />
      </Col>
    </Row>
  );
}

/** Row below an item: button showing its background; opens the picker modal on click. */
function BackgroundRow(props: {
  value?: string;
  onChange: (background: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Row gutter={ROW_GUTTER}>
      <Col offset={COL.order} span={24 - COL.order}>
        <Button
          size="small"
          icon={<PictureOutlined />}
          onClick={() => setOpen(true)}
        >
          {props.value ?? "Tanpa background"}
        </Button>
        <BackgroundPicker
          open={open}
          value={props.value}
          onSelect={(background) => {
            props.onChange(background);
            setOpen(false);
          }}
          onCancel={() => setOpen(false)}
        />
      </Col>
    </Row>
  );
}

/** Modal listing the available backgrounds. Shows ids only for now; swap the button content for an image later. */
function BackgroundPicker(props: {
  open: boolean;
  value?: string;
  onSelect: (background: string | undefined) => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      title="Pilih background"
      open={props.open}
      footer={null}
      onCancel={props.onCancel}
    >
      <Flex wrap gap={8}>
        <Button
          icon={<StopOutlined />}
          type={props.value === undefined ? "primary" : "default"}
          onClick={() => props.onSelect(undefined)}
        >
          Tanpa background
        </Button>
        {THEME_OPTIONS.map((id) => (
          <Button
            key={id}
            type={id === props.value ? "primary" : "default"}
            onClick={() => props.onSelect(id)}
          >
            {id}
          </Button>
        ))}
      </Flex>
    </Modal>
  );
}

/** Text row: editable when the item has a reference, label only otherwise. */
function TextInput(props: {
  order: number;
  title: string;
  reference?: string;
  onChange?: (reference: string) => void;
}) {
  const editable = props.reference !== undefined && props.onChange;
  return (
    <Row gutter={ROW_GUTTER} align="middle">
      <OrderCell order={props.order} />
      <Col span={editable ? COL.first : 24 - COL.order}>
        <Typography.Text ellipsis>
          {props.title}
          {editable ? " :" : ""}
        </Typography.Text>
      </Col>
      {editable && (
        <Col span={COL.second}>
          <Input
            value={props.reference}
            onChange={(evt) => props.onChange?.(evt.target.value)}
          />
        </Col>
      )}
    </Row>
  );
}

function ResponsoriaPreview(props: { title: string; text: string[] }) {
  return (
    <Flex vertical gap={4}>
      <Typography.Text type="secondary">{props.title}</Typography.Text>
      <Input.TextArea
        readOnly
        autoSize
        value={props.text.join("\n")}
        style={{ width: "100%" }}
      />
    </Flex>
  );
}

function BibleInput(props: {
  mode: ServiceMode;
  info: AlkitabInfo;
  onChange: (info: AlkitabInfo) => void;
}) {
  const [errors, setErrors] = useState<Partial<AlkitabInfo>>({});

  const info = props.info;

  function handleChange(val: Partial<AlkitabInfo>) {
    props.onChange({ ...info, ...val });
  }

  const alkitabBooks = ALKITAB_INFO[props.mode];
  return (
    <>
      <Row gutter={ROW_GUTTER} align="middle">
        <Col span={COL.second} offset={COL.order + COL.first}>
          <Select
            style={{ width: "100%" }}
            showSearch
            placeholder="Kitab"
            status={!info.book ? "error" : undefined}
            value={info.book || undefined}
            onChange={(value) => {
              handleChange({ book: value });
            }}
            options={alkitabBooks.map((str) => ({ value: str, label: str }))}
          />
        </Col>
        <Col span={COL.third}>
          <Input
            type="number"
            placeholder="Pasal"
            value={info.chapter}
            onChange={(evt) => {
              handleChange({ chapter: evt.target.value });
            }}
          />
        </Col>
        <Col span={COL.fourth}>
          <NumberListInput
            value={info.verses}
            errorMsg={errors.verses}
            onChange={([error, verses]) => {
              setErrors({
                ...errors,
                verses: error
                  ? 'Format ayat harus angka dipisah koma CTH "1,2,3"'
                  : undefined,
              });
              handleChange({ verses });
            }}
          />
        </Col>
      </Row>
      {errors.verses && (
        <Row gutter={ROW_GUTTER}>
          <Col offset={COL.order + COL.first}>
            <Typography.Text type="danger">
              Error : {errors.verses}
            </Typography.Text>
          </Col>
        </Row>
      )}
    </>
  );
}

function NumberListInput(props: {
  value: string;
  errorMsg?: String;
  onChange: (result: [boolean, string]) => void;
}) {
  return (
    <Input
      placeholder="Ayat"
      status={props.errorMsg ? "error" : undefined}
      value={props.value}
      onChange={(evt) => {
        const list = evt.target.value.split(",");
        const error = list.some((val) => !val || isNaN(+val));

        props.onChange([error, evt.target.value]);
      }}
    />
  );
}

function CanvasView(
  props: { canvas: HTMLCanvasElement } & HTMLAttributes<HTMLDivElement>,
) {
  const { canvas, ...rest } = props;
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!container.current) return;
    container.current.innerHTML = "";
    container.current.append(canvas);
  }, [container, canvas]);

  return <div ref={container} {...rest} />;
}

function renderItems(
  serviceData: ServiceData,
  showBackground: boolean,
  onChange: (data: ServiceData) => void,
) {
  function updateItem(idx: number, item: ServiceItem) {
    const items = [...serviceData.items];
    items[idx] = item;
    onChange({ ...serviceData, items });
  }

  const background = (
    idx: number,
    item: SongItem | TextItem | WartaItem | AlkitabItem,
  ) =>
    showBackground && (
      <BackgroundRow
        value={item.background}
        onChange={(bg) => updateItem(idx, { ...item, background: bg })}
      />
    );

  let order = 0;
  return serviceData.items.map((item, idx) => {
    // responsoria is only used for the PPT: read-only full width preview
    if (item.type === "responsoria") {
      return (
        <ResponsoriaPreview key={idx} title={item.title} text={item.text} />
      );
    }
    order++;

    return (
      <Flex key={idx} vertical gap={4}>
        {renderItem(item, idx, order)}
        {background(idx, item)}
      </Flex>
    );
  });

  function renderItem(
    item: SongItem | TextItem | WartaItem | AlkitabItem,
    idx: number,
    order: number,
  ) {
    switch (item.type) {
      case "song":
        return (
          <SongInput
            order={order}
            item={item}
            onChange={(val) => updateItem(idx, val)}
          />
        );
      case "text":
        return (
          <TextInput
            order={order}
            title={item.title}
            reference={item.reference}
            onChange={(reference) => updateItem(idx, { ...item, reference })}
          />
        );
      case "warta":
        return <TextInput order={order} title={item.title} />;
      case "alkitab":
        return (
          <>
            <TextInput
              order={order}
              title={item.title}
              reference={item.reference}
              onChange={(reference) => updateItem(idx, { ...item, reference })}
            />
            <BibleInput
              mode={serviceData.mode}
              info={item.info}
              onChange={(info) => updateItem(idx, { ...item, info })}
            />
          </>
        );
    }
  }
}

export function ServiceForm(props: {
  data: ParsedPdfData;
  onChange: (data: ParsedPdfData) => void;
  onReset: () => void;
}) {
  const [mode, setMode] = useState<ServiceMode>(
    Object.keys(props.data.serviceData)[0] as ServiceMode,
  );

  const [useBackground, setUseBackground] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const serviceData = props.data.serviceData[mode];

  function handleChange(val: ServiceData) {
    props.onChange({
      ...props.data,
      serviceData: {
        ...props.data.serviceData,
        [mode]: val,
      },
    });
  }

  const images = [
    ...(props.data.serviceTableImage ? [props.data.serviceTableImage] : []),
    ...props.data.wartaImages,
  ];

  return (
    <form
      style={{ maxWidth: 896, margin: "0 auto" }}
      onSubmit={async (evt) => {
        evt.preventDefault();

        setGenerating(true);
        await createServiceFile(props.data, useBackground, mode)
          .catch((err) => {
            setError(err.message);
          })
          .finally(() => setGenerating(false));
      }}
    >
      <Flex vertical gap={16}>
        {error && <Alert type="error" showIcon message={error} />}
        <ModeSelector value={mode} onChange={setMode} data={props.data} />
        {serviceData && (
          <>
            <Checkbox
              checked={useBackground}
              onChange={(evt) => setUseBackground(evt.target.checked)}
            >
              Menggunakan background gambar
            </Checkbox>
            <Flex vertical gap={8}>
              {renderItems(serviceData, useBackground, handleChange)}
            </Flex>
            <Flex justify="flex-end" gap={16}>
              <Button style={{ width: 112 }} onClick={props.onReset}>
                Reset
              </Button>
              <Button
                style={{ width: 112 }}
                type="primary"
                htmlType="submit"
                loading={generating}
              >
                Generate
              </Button>
            </Flex>

            <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
              {images.map((image, i) => {
                image.style.width = "100%";
                image.style.height = "auto";
                image.style.borderRadius = "8px";
                return (
                  <Col key={i} xs={12} md={8}>
                    <CanvasView canvas={image} />
                  </Col>
                );
              })}
            </Row>
          </>
        )}
      </Flex>
    </form>
  );
}
