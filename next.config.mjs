/** @type {import('next').NextConfig} */
const nextConfig = {
  // antd ships ESM-only sub-packages that the pages router must transpile for SSR.
  transpilePackages: [
    "antd",
    "@ant-design/icons",
    "@ant-design/icons-svg",
    "@ant-design/cssinjs",
    "@ant-design/cssinjs-utils",
    "rc-util",
    "rc-pagination",
    "rc-picker",
    "rc-notification",
    "rc-tooltip",
    "rc-tree",
    "rc-table",
    "rc-input",
    "rc-upload",
  ],
  // Import .md files as raw strings (used for the extraction prompt).
  webpack(config) {
    config.module.rules.push({ test: /\.md$/, type: "asset/source" });
    return config;
  },
};

export default nextConfig;
