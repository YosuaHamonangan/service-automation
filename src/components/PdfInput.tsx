import { ParsedPdfData, parsePdfData } from "@/utils/pdf";
import { InboxOutlined } from "@ant-design/icons";
import { Upload } from "antd";

interface Props {
  onChange: (result: ParsedPdfData) => void;
}

export function PdfInput(props: Props) {
  const handleChange = async (file: File) => {
    const parsedData = await parsePdfData(file);
    props.onChange(parsedData);
  };

  return (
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
  );
}
