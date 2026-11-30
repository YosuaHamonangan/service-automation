import {
  ALKITAB_INFO,
  SERVICE_INFO,
  ServiceMode,
  SongSource,
} from "@/constants";
import { downloadBlob } from "@/utils/blob";
import { createOpenLpFile } from "@/utils/openLp";
import {
  AlkitabInfo,
  ParsedPdfData,
  ServiceData,
  SongVerseData,
} from "@/utils/pdf";
import { createServicePPT } from "@/utils/ppt";
import JSZip from "jszip";
import { HTMLAttributes, useEffect, useRef, useState } from "react";
import { GenerateConfig } from "@/types";
import {
  Alert,
  Button,
  Checkbox,
  Col,
  Flex,
  Input,
  Radio,
  Row,
  Select,
  Typography,
} from "antd";

async function createServiceFile(
  pdfData: ParsedPdfData,
  _config: GenerateConfig,
  mode: ServiceMode,
) {
  if (!pdfData.serviceData[mode]) {
    return;
  }

  const config: GenerateConfig = {
    ..._config,
    remainingTheme: [],
  };

  const blobOpenLp = await createOpenLpFile(pdfData.serviceData[mode], config);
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
  data: ServiceData;
  idx: number;
  onChange: (data: ServiceData) => void;
}) {
  const song = props.data.songs[props.idx] ?? {};

  function handleChange(val: Partial<SongVerseData>) {
    const newData: ServiceData = {
      ...props.data,
      songs: [...props.data.songs],
    };
    newData.songs[props.idx] = { ...song, ...val };
    props.onChange(newData);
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

function TextInput(props: {
  order: number;
  data: ServiceData;
  idx: Exclude<
    keyof ServiceData,
    "songs" | "mode" | "epistelInfo" | "jamitaInfo" | "responsoriaText"
  >;
  onChange: (data: ServiceData) => void;
}) {
  return (
    <Row gutter={ROW_GUTTER} align="middle">
      <OrderCell order={props.order} />
      <Col span={COL.first}>
        <Typography.Text ellipsis>
          {SERVICE_INFO[props.data.mode].static[props.idx]} :
        </Typography.Text>
      </Col>
      <Col span={COL.second}>
        <Input
          value={props.data[props.idx]}
          onChange={(evt) => {
            const newData: ServiceData = {
              ...props.data,
              songs: [...props.data.songs],
            };
            newData[props.idx] = evt.target.value;
            props.onChange(newData);
          }}
        />
      </Col>
    </Row>
  );
}

function BibleInput(props: {
  data: ServiceData;
  idx: "epistelInfo" | "jamitaInfo";
  onChange: (data: ServiceData) => void;
}) {
  const [errors, setErrors] = useState<Partial<AlkitabInfo>>({});

  const info = props.data[props.idx];

  function handleChange(val: Partial<AlkitabInfo>) {
    const newData: ServiceData = {
      ...props.data,
    };
    newData[props.idx] = {
      ...info,
      ...val,
    };
    props.onChange(newData);
  }

  const alkitabBooks = ALKITAB_INFO[props.data.mode];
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

export function ServiceForm(props: {
  data: ParsedPdfData;
  onChange: (data: ParsedPdfData) => void;
  onReset: () => void;
}) {
  const [mode, setMode] = useState<ServiceMode>(
    Object.keys(props.data.serviceData)[0] as ServiceMode,
  );

  const [config, setConfig] = useState<GenerateConfig>({
    enableTheme: false,
  });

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
        await createServiceFile(props.data, config, mode)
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
              checked={config.enableTheme}
              onChange={(evt) => {
                console.log(evt.target.checked);
                setConfig({
                  ...config,
                  enableTheme: evt.target.checked,
                });
              }}
            >
              Menggunakan background gambar
            </Checkbox>
            <Flex vertical gap={8}>
              <SongInput
                order={1}
                data={serviceData}
                idx={0}
                onChange={handleChange}
              />
              {/* votum */}
              <SongInput
                order={3}
                data={serviceData}
                idx={1}
                onChange={handleChange}
              />
              <TextInput
                order={4}
                data={serviceData}
                idx="patik"
                onChange={handleChange}
              />
              <SongInput
                order={5}
                data={serviceData}
                idx={2}
                onChange={handleChange}
              />
              {/* pengakuan dosa*/}
              <SongInput
                order={7}
                data={serviceData}
                idx={3}
                onChange={handleChange}
              />
              <TextInput
                order={8}
                data={serviceData}
                idx="epistel"
                onChange={handleChange}
              />
              <BibleInput
                data={serviceData}
                idx="epistelInfo"
                onChange={handleChange}
              />
              <SongInput
                order={9}
                data={serviceData}
                idx={4}
                onChange={handleChange}
              />
              {/* pengakuan iman*/}
              {/* koor*/}
              {/* warta*/}
              {/* koor*/}
              <SongInput
                order={14}
                data={serviceData}
                idx={5}
                onChange={handleChange}
              />
              <TextInput
                order={15}
                data={serviceData}
                idx="jamita"
                onChange={handleChange}
              />
              <BibleInput
                data={serviceData}
                idx="jamitaInfo"
                onChange={handleChange}
              />
              <SongInput
                order={17}
                data={serviceData}
                idx={6}
                onChange={handleChange}
              />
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
