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
  ServiceItem,
  SongItem,
  TextItem,
  WartaItem,
  AlkitabItem,
} from "@/utils/service";
import { THEME_OPTIONS } from "@/constants";
import { createServicePPT } from "@/utils/ppt";
import JSZip from "jszip";
import { HTMLAttributes, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Col,
  Dropdown,
  Flex,
  Form,
  Input,
  Modal,
  Radio,
  Row,
  Select,
  Typography,
} from "antd";
import {
  DeleteOutlined,
  HolderOutlined,
  PictureOutlined,
  PlusOutlined,
  StopOutlined,
} from "@ant-design/icons";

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

/** Form.Item without the default bottom margin; the row gap handles spacing. */
const ITEM_STYLE = { margin: 0 };

type FormValues = { items: ServiceItem[]; useBackground: boolean };
type ItemName = (string | number)[];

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
      <Typography.Text strong style={{ lineHeight: "32px" }}>
        {props.order}
      </Typography.Text>
    </Col>
  );
}

/** Verses are stored as number[] | "all"; edited as tags the user types (Enter / comma to add). */
function VersesInput(props: {
  value?: number[] | "all";
  onChange?: (value: number[] | "all") => void;
  placeholder?: string;
}) {
  const { value, onChange, placeholder } = props;
  return (
    <Select
      mode="tags"
      style={{ width: "100%" }}
      placeholder={placeholder}
      tokenSeparators={[",", " "]}
      options={[{ value: "all", label: "all" }]}
      notFoundContent={null}
      value={value === "all" ? ["all"] : (value ?? [])}
      onChange={(vals: (string | number)[]) => {
        const strs = vals.map((v) => String(v).trim().toLowerCase());
        if (strs.includes("all")) return onChange?.("all");
        const nums = strs.filter((v) => v !== "" && !isNaN(+v)).map(Number);
        onChange?.(nums.filter((n, i) => nums.indexOf(n) === i));
      }}
    />
  );
}

function SongInput(props: { order: number; name: ItemName }) {
  const { name } = props;
  return (
    <Row gutter={ROW_GUTTER} align="top">
      <OrderCell order={props.order} />
      <Col span={COL.first}>
        <Form.Item
          style={ITEM_STYLE}
          name={[...name, "source"]}
          rules={[{ required: true, message: "Wajib diisi" }]}
        >
          <Select
            style={{ width: "100%" }}
            placeholder="Sumber"
            options={Object.entries(SongSource).map(([key, val]) => ({
              value: val,
              label: key,
            }))}
          />
        </Form.Item>
      </Col>
      <Col span={COL.second}>
        <Form.Item
          style={ITEM_STYLE}
          name={[...name, "songNum"]}
          normalize={(value: string) => value.trim()}
          rules={[{ required: true, whitespace: true, message: "Wajib diisi" }]}
        >
          <Input placeholder="Nomor lagu" />
        </Form.Item>
      </Col>
      <Col span={COL.third}>
        <Form.Item
          style={ITEM_STYLE}
          name={[...name, "verses"]}
          rules={[
            {
              validator: (_, value: number[] | "all" | undefined) =>
                value === "all" || (Array.isArray(value) && value.length)
                  ? Promise.resolve()
                  : Promise.reject(new Error("Wajib diisi")),
            },
          ]}
        >
          <VersesInput placeholder="Ayat" />
        </Form.Item>
      </Col>
      <Col span={COL.fourth}>
        <Form.Item
          style={ITEM_STYLE}
          name={[...name, "standVerse"]}
          getValueProps={(value?: number) => ({ value: value ?? "" })}
          normalize={(value: string) => {
            const val = +value.trim();
            return val && !isNaN(val) ? val : undefined;
          }}
        >
          <Input placeholder="Ayat berdiri" />
        </Form.Item>
      </Col>
    </Row>
  );
}

/** Button showing the chosen background; opens the picker modal on click. Works as a Form.Item control. */
function BackgroundButton(props: {
  value?: string;
  onChange?: (background: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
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
          props.onChange?.(background);
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

function BackgroundRow(props: { name: ItemName }) {
  return (
    <Row gutter={ROW_GUTTER}>
      <Col offset={COL.order} span={24 - COL.order}>
        <Form.Item style={ITEM_STYLE} name={[...props.name, "background"]}>
          <BackgroundButton />
        </Form.Item>
      </Col>
    </Row>
  );
}

/** Modal listing the available backgrounds with thumbnails from public/images/thumbnails. */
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
            style={{ height: "auto", padding: 4 }}
          >
            <Flex vertical align="center" gap={4}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/images/thumbnails/${id}.jpg`}
                alt={id}
                width={160}
                style={{ borderRadius: 4, display: "block" }}
              />
              <span>{id}</span>
            </Flex>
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
  name: ItemName;
  editable?: boolean;
}) {
  const { editable } = props;
  return (
    <Row gutter={ROW_GUTTER} align="top">
      <OrderCell order={props.order} />
      <Col span={editable ? COL.first : 24 - COL.order}>
        <Typography.Text ellipsis style={{ lineHeight: "32px" }}>
          {props.title}
          {editable ? " :" : ""}
        </Typography.Text>
      </Col>
      {editable && (
        <Col span={COL.second}>
          <Form.Item style={ITEM_STYLE} name={[...props.name, "reference"]}>
            <Input />
          </Form.Item>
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

function BibleInput(props: { mode: ServiceMode; name: ItemName }) {
  const infoName = [...props.name, "info"];
  const alkitabBooks = ALKITAB_INFO[props.mode];
  return (
    <Row gutter={ROW_GUTTER} align="top">
      <Col span={COL.second} offset={COL.order + COL.first}>
        <Form.Item
          style={ITEM_STYLE}
          name={[...infoName, "book"]}
          rules={[{ required: true, message: "Wajib diisi" }]}
        >
          <Select
            style={{ width: "100%" }}
            showSearch
            placeholder="Kitab"
            options={alkitabBooks.map((str) => ({ value: str, label: str }))}
          />
        </Form.Item>
      </Col>
      <Col span={COL.third}>
        <Form.Item style={ITEM_STYLE} name={[...infoName, "chapter"]}>
          <Input type="number" placeholder="Pasal" />
        </Form.Item>
      </Col>
      <Col span={COL.fourth}>
        <Form.Item
          style={ITEM_STYLE}
          name={[...infoName, "verses"]}
          rules={[
            {
              validator: (_, value: string | undefined) =>
                !value || value.split(",").some((v) => !v || isNaN(+v))
                  ? Promise.reject(
                      new Error(
                        'Format ayat harus angka dipisah koma CTH "1,2,3"',
                      ),
                    )
                  : Promise.resolve(),
            },
          ]}
        >
          <Input placeholder="Ayat" />
        </Form.Item>
      </Col>
    </Row>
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

/** Blank items for the "add row" menu. Text / bible keys are only OpenLP slide tags, so they just need to be unique. */
const NEW_ITEMS: { label: string; create: () => ServiceItem }[] = [
  {
    label: "Lagu",
    create: () => ({
      type: "song",
      source: undefined as unknown as SongSource,
      songNum: "",
      verses: [],
    }),
  },
  // {
  //   label: "Teks",
  //   create: () => ({
  //     type: "text",
  //     key: `text-${Date.now()}`,
  //     title: "Teks",
  //     reference: "",
  //   }),
  // },
  {
    label: "Alkitab",
    create: () => ({
      type: "alkitab",
      key: `alkitab-${Date.now()}`,
      title: "Bacaan Alkitab",
      reference: "",
      info: { book: "", chapter: "", verses: "" },
    }),
  },
];

/** Renders every item of the service; field values live in the surrounding Form.List. */
function ServiceItems(props: {
  mode: ServiceMode;
  fallbackItems: ServiceItem[];
  showBackground: boolean;
}) {
  const { mode, showBackground } = props;
  const form = Form.useFormInstance();
  // read the live list (not the parent's props) so add / move / remove render right away
  const items: ServiceItem[] =
    Form.useWatch("items", { form, preserve: true }) ?? props.fallbackItems;

  // HTML5 drag & drop: a row is only draggable while its handle is pressed,
  // so selecting text inside the inputs keeps working
  const [armed, setArmed] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  return (
    <Form.List name="items">
      {(fields, { add, remove, move }) => {
        let order = 0;
        function endDrag() {
          setArmed(null);
          setDragFrom(null);
          setDragOver(null);
        }

        return (
          <Flex vertical gap={8}>
            {fields.map((field) => {
              // type / title / key never change while editing, so read them from the list
              const item = items[field.name];
              if (!item) return null;

              // responsoria is only used for the PPT: read-only full width preview
              if (item.type === "responsoria") {
                return (
                  <ResponsoriaPreview
                    key={field.key}
                    title={item.title}
                    text={item.text}
                  />
                );
              }
              order++;

              const index = field.name;
              return (
                <Flex
                  key={field.key}
                  gap={8}
                  align="flex-start"
                  draggable={armed === index}
                  onDragStart={() => setDragFrom(index)}
                  onDragOver={(evt) => {
                    if (dragFrom === null) return;
                    evt.preventDefault();
                    setDragOver(index);
                  }}
                  onDrop={(evt) => {
                    evt.preventDefault();
                    if (dragFrom !== null && dragFrom !== index) {
                      move(dragFrom, index);
                    }
                    endDrag();
                  }}
                  onDragEnd={endDrag}
                  style={{
                    opacity: dragFrom === index ? 0.4 : 1,
                    borderTop:
                      dragOver === index &&
                      dragFrom !== null &&
                      dragFrom !== index
                        ? "2px solid #1677ff"
                        : "2px solid transparent",
                  }}
                >
                  <Button
                    type="text"
                    icon={<HolderOutlined />}
                    style={{ cursor: "grab" }}
                    onMouseDown={() => setArmed(index)}
                    onMouseUp={() => setArmed(null)}
                  />
                  <Flex vertical gap={4} style={{ flex: 1, minWidth: 0 }}>
                    {renderItem(item, index, order)}
                    {showBackground && <BackgroundRow name={[index]} />}
                  </Flex>
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => remove(index)}
                  />
                </Flex>
              );
            })}
            <Dropdown
              trigger={["click"]}
              menu={{
                items: NEW_ITEMS.map(({ label }, i) => ({
                  key: i,
                  label,
                })),
                onClick: ({ key }) => add(NEW_ITEMS[+key].create()),
              }}
            >
              <Button type="dashed" icon={<PlusOutlined />} block>
                Tambah baris
              </Button>
            </Dropdown>
          </Flex>
        );
      }}
    </Form.List>
  );

  function renderItem(
    item: SongItem | TextItem | WartaItem | AlkitabItem,
    index: number,
    order: number,
  ) {
    const name = [index];
    switch (item.type) {
      case "song":
        return <SongInput order={order} name={name} />;
      case "text":
        return (
          <TextInput
            order={order}
            title={item.title}
            name={name}
            editable={item.reference !== undefined}
          />
        );
      case "warta":
        return <TextInput order={order} title={item.title} name={name} />;
      case "alkitab":
        return (
          <>
            <TextInput
              order={order}
              title={item.title}
              name={name}
              editable={item.reference !== undefined}
            />
            <BibleInput mode={mode} name={name} />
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

  const [form] = Form.useForm<FormValues>();
  const useBackground = Form.useWatch("useBackground", form) ?? true;

  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const serviceData = props.data.serviceData[mode];

  // the form store outlives the remount, so it would keep the previous mode's
  // items instead of the new initialValues; reset them on mode change
  useEffect(() => {
    form.resetFields(["items"]);
  }, [mode, form]);

  // keep the parent data (used by the PPT / OpenLP generation) in sync with the form
  function handleValuesChange() {
    const { items } = form.getFieldsValue(true) as FormValues;
    if (!serviceData) return;
    props.onChange({
      ...props.data,
      serviceData: {
        ...props.data.serviceData,
        [mode]: { ...serviceData, items },
      },
    });
  }

  const images = [
    ...(props.data.serviceTableImage ? [props.data.serviceTableImage] : []),
    ...props.data.wartaImages,
  ];

  return (
    <Form<FormValues>
      // remount per mode so the form picks up that mode's items
      key={mode}
      form={form}
      layout="vertical"
      style={{ maxWidth: 896, margin: "0 auto" }}
      initialValues={{ items: serviceData?.items ?? [], useBackground: true }}
      onValuesChange={handleValuesChange}
      onFinishFailed={() =>
        setError("Periksa kembali isian yang belum lengkap atau tidak valid")
      }
      onFinish={async () => {
        setError(null);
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
            <Form.Item
              style={ITEM_STYLE}
              name="useBackground"
              valuePropName="checked"
            >
              <Checkbox>Menggunakan background gambar</Checkbox>
            </Form.Item>
            <ServiceItems
              mode={serviceData.mode}
              fallbackItems={serviceData.items}
              showBackground={useBackground}
            />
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
    </Form>
  );
}
