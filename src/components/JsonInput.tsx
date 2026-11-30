import { ServiceMode } from "@/constants";
import { EXTRACT_PROMPT } from "@/constants/prompt";
import { ParsedPdfData } from "@/utils/pdf";
import { ServiceData } from "@/utils/service";
import { CopyOutlined, ExportOutlined, QuestionOutlined } from "@ant-design/icons";
import { App, Button, Flex, Input, Typography } from "antd";
import Link from "next/link";
import { useState } from "react";

export function JsonInput(props: { onChange: (data: ParsedPdfData) => void }) {
  const [json, setJson] = useState<string>("");
  const { message } = App.useApp();

  return (
    <Flex vertical gap={32} style={{ padding: 16 }}>
      <Flex align="center" gap={8}>
        <Typography.Text>Tutorial</Typography.Text>
        <Button
          shape="circle"
          icon={<QuestionOutlined />}
          href="/images/tutorial-json.png"
          target="_blank"
          rel="noopener noreferrer"
        />
      </Flex>

      <Flex vertical gap={8} align="flex-start">
        <Typography.Text strong>Click untuk copy prompt</Typography.Text>
        <Button
          icon={<CopyOutlined />}
          onClick={() => {
            navigator.clipboard.writeText(EXTRACT_PROMPT);
          }}
        >
          Copy Prompt
        </Button>
      </Flex>

      <Flex vertical gap={8} align="flex-start">
        <Typography.Text strong>
          Paste prompt ke gemini dan upload file kebaktian
        </Typography.Text>
        <Button
          icon={<ExportOutlined />}
          href="https://gemini.google.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Buka Gemini
        </Button>
      </Flex>

      <Flex vertical gap={8}>
        <Typography.Text strong>Copy JSON dari gemini Kebawah</Typography.Text>
        <Input.TextArea
          rows={4}
          placeholder="Hasil dari gemini"
          value={json}
          onChange={(e) => setJson(e.target.value)}
        />
      </Flex>

      <div>
        <Button
          type="primary"
          onClick={() => {
            try {
              const data: ServiceData = JSON.parse(json);
              if (!Array.isArray(data.items)) {
                throw new Error("items must be an array");
              }

              const parsedData: ParsedPdfData = {
                serviceData: {
                  [ServiceMode.INDO]: { ...data, mode: ServiceMode.INDO },
                  [ServiceMode.BATAK]: { ...data, mode: ServiceMode.BATAK },
                },
                serviceTableImage: undefined,
                wartaImages: [],
              };
              console.log(parsedData);
              props.onChange(parsedData);
            } catch (error) {
              console.error(error);
              message.error("Invalid JSON");
            }
          }}
        >
          Submit
        </Button>
      </div>

      <Typography.Paragraph type="secondary" style={{ textAlign: "center" }}>
        Sudah punya file Warta Jemaat?{" "}
        <Link href="/">Upload file Warta Jemaat</Link>
      </Typography.Paragraph>
    </Flex>
  );
}
