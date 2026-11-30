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
};

export default nextConfig;
