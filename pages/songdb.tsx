import { SongSource } from "@/constants";
import { downloadBlob } from "@/utils/blob";
import { createAllOpenLpSongFile } from "@/utils/openLp";
import { DownloadOutlined } from "@ant-design/icons";
import { Button, Flex, Typography } from "antd";
import { useState } from "react";

function DownloadButton(props: { source: SongSource; text: string }) {
  const [progress, setProgress] = useState<number | null>(null);
  async function createAndDownload() {
    if (progress !== null) return;

    try {
      const blob = await createAllOpenLpSongFile(
        props.source,
        (newProgress) => {
          setProgress(newProgress);
        }
      );
      downloadBlob(blob, `result-${props.source}.zip`);
    } finally {
      setProgress(null);
    }
  }

  return (
    <Button
      icon={<DownloadOutlined />}
      loading={progress !== null}
      onClick={createAndDownload}
    >
      {props.text}
      {progress !== null && ` - ${Math.round(progress * 100)}%`}
    </Button>
  );
}

export default function Page() {
  return (
    <Flex vertical align="center" gap={16}>
      <Typography.Text>Pilih database lagu yang ingin di download</Typography.Text>
      <Flex wrap justify="center" gap={16}>
        <DownloadButton source={SongSource.BN} text="Buku Nyanyian HKBP" />
        <DownloadButton source={SongSource.BE} text="Buku Ende" />
        <DownloadButton source={SongSource.KJ} text="Kidung Jemaat" />
        <DownloadButton
          source={SongSource.PKJ}
          text="Pelengkap Kidung Jemaat"
        />
        <DownloadButton source={SongSource.NKB} text="Nyanyian Kidung Baru" />
      </Flex>
    </Flex>
  );
}
