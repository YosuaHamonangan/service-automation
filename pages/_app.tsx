import type { AppProps } from "next/app";
import { App as AntApp, ConfigProvider, Layout, theme } from "antd";
import "antd/dist/reset.css";
import { Navbar } from "@/components/Navbar";

function PageContainer({ children }: { children: React.ReactNode }) {
  const { token } = theme.useToken();
  return (
    <Layout.Content
      style={{ width: "100%", maxWidth: 1280, margin: "0 auto", padding: 24 }}
    >
      <div
        style={{
          background: token.colorBgContainer,
          borderRadius: token.borderRadiusLG,
          padding: 24,
        }}
      >
        {children}
      </div>
    </Layout.Content>
  );
}

export default function App({ Component, pageProps }: AppProps) {
  return (
    <ConfigProvider>
      <AntApp>
        <Layout style={{ minHeight: "100vh" }}>
          <Navbar />
          <PageContainer>
            <Component {...pageProps} />
          </PageContainer>
        </Layout>
      </AntApp>
    </ConfigProvider>
  );
}
