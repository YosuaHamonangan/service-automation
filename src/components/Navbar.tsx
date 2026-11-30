import { Flex, Layout, Menu, Typography, theme } from "antd";
import Link from "next/link";
import { useRouter } from "next/router";

export function Navbar() {
  const router = useRouter();
  const { token } = theme.useToken();

  return (
    <Layout.Header style={{ display: "flex", alignItems: "center", gap: 24 }}>
      <Link href="/">
        <Flex align="center" gap={12}>
          <img src="/images/logo-hkbp.png" style={{ height: 32 }} alt="Logo" />
          <Typography.Title
            level={4}
            style={{
              margin: 0,
              whiteSpace: "nowrap",
              color: token.colorTextLightSolid,
            }}
          >
            Multimedia PonKel
          </Typography.Title>
        </Flex>
      </Link>
      <Menu
        theme="dark"
        mode="horizontal"
        selectedKeys={[router.pathname]}
        style={{ flex: 1, minWidth: 0, justifyContent: "flex-end" }}
        items={[
          { key: "/", label: <Link href="/">File kebaktian</Link> },
          { key: "/songdb", label: <Link href="/songdb">DB Lagu OpenLp</Link> },
        ]}
      />
    </Layout.Header>
  );
}
