import {
  DEFAULT_PDF_PARSE_SETTINGS,
  ModePdfRegex,
  PdfParseSettings,
  SERVICE_INFO,
  ServiceMode,
} from "@/constants";
import { ParsedPdfData, parsePdfData } from "@/utils/pdf";
import { InboxOutlined } from "@ant-design/icons";
import {
  Button,
  Collapse,
  Form,
  Input,
  Switch,
  Tabs,
  Typography,
  Upload,
} from "antd";
import Link from "next/link";
import { useState } from "react";

interface Props {
  onChange: (result: ParsedPdfData) => void;
}

type TextField = { key: keyof PdfParseSettings; label: string };

const REGEX_FIELDS: TextField[] = [
  { key: "songFormat", label: "Song regex" },
  { key: "alkitabFormat", label: "Bible reference regex" },
];

const OTHER_FIELDS: TextField[] = [
  { key: "topBound", label: "Service table top text" },
  { key: "botBound", label: "Service table bottom text" },
  { key: "votumText", label: "Votum text" },
  { key: "wartaText", label: "Warta page text" },
  { key: "batakText", label: "Batak detection text" },
];

const MODE_FIELDS: { key: keyof ModePdfRegex; label: string }[] = [
  { key: "patikFormat", label: "Patik regex" },
  { key: "epistelFormat", label: "Epistel regex" },
  { key: "jamitaFormat", label: "Khotbah regex" },
  { key: "standFormat", label: "Stand verse regex" },
];

export function PdfInput(props: Props) {
  const [settings, setSettings] = useState<PdfParseSettings>(
    DEFAULT_PDF_PARSE_SETTINGS,
  );

  const handleChange = async (file: File) => {
    const parsedData = await parsePdfData(file, settings);
    console.log(parsedData);
    props.onChange(parsedData);
  };

  const setMode = (mode: ServiceMode, key: keyof ModePdfRegex, value: string) =>
    setSettings((s) => ({
      ...s,
      modes: { ...s.modes, [mode]: { ...s.modes[mode], [key]: value } },
    }));

  const renderTextFields = (fields: TextField[]) =>
    fields.map(({ key, label }) => (
      <Form.Item key={key} label={label}>
        <Input
          value={settings[key] as string}
          onChange={(e) =>
            setSettings((s) => ({ ...s, [key]: e.target.value }))
          }
        />
      </Form.Item>
    ));

  return (
    <>
      <Upload.Dragger
        accept="application/pdf"
        showUploadList={false}
        beforeUpload={(file) => {
          handleChange(file);
          // Handle the file locally; don't let antd upload it anywhere.
          return false;
        }}
        style={{ height: 320 }}
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined />
        </p>
        <p className="ant-upload-text">
          <strong>Click to upload</strong> or drag and drop
        </p>
        <p className="ant-upload-hint">Input PDF Warta Jemaat</p>
      </Upload.Dragger>

      <Typography.Paragraph
        type="secondary"
        style={{ marginTop: 12, textAlign: "center" }}
      >
        Tidak ada Warta Jemaat? Buat dari <Link href="/json">Buku Acara</Link>
      </Typography.Paragraph>

      <Collapse
        style={{ marginTop: 16 }}
        defaultActiveKey={[]}
        items={[
          {
            key: "advanced",
            label: "Advanced settings",
            children: (
              <Form layout="vertical" size="small">
                <Tabs
                  items={[
                    {
                      key: "regex",
                      label: "Regex",
                      children: renderTextFields(REGEX_FIELDS),
                    },
                    ...Object.values(ServiceMode).map((mode) => ({
                      key: mode,
                      label: SERVICE_INFO[mode].label,
                      children: MODE_FIELDS.map(({ key, label }) => (
                        <Form.Item key={key} label={label}>
                          <Input
                            value={settings.modes[mode][key]}
                            onChange={(e) => setMode(mode, key, e.target.value)}
                          />
                        </Form.Item>
                      )),
                    })),
                    {
                      key: "others",
                      label: "Others",
                      children: (
                        <>
                          <Form.Item
                            label="Generate warta"
                            extra="Jika aktif, halaman warta dibuat sebagai gambar (preview dan slide PPT)."
                          >
                            <Switch
                              checked={settings.generateWarta}
                              onChange={(generateWarta) =>
                                setSettings((s) => ({ ...s, generateWarta }))
                              }
                            />
                          </Form.Item>
                          {renderTextFields(OTHER_FIELDS)}
                        </>
                      ),
                    },
                  ]}
                />
                <Button onClick={() => setSettings(DEFAULT_PDF_PARSE_SETTINGS)}>
                  Reset to default
                </Button>
              </Form>
            ),
          },
        ]}
      />
    </>
  );
}
